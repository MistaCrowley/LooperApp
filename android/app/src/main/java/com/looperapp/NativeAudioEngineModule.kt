package com.looperapp

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import com.facebook.react.bridge.*
import kotlinx.coroutines.*
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * NativeAudioEngineModule
 *
 * Low-latency looper using Android AudioRecord (capture) and AudioTrack (playback).
 * Supports 8 independent loop slots with:
 *   - PCM 16-bit, 44100 Hz, mono recording per slot
 *   - Simultaneous playback of all loaded loops (mixed in software)
 *   - Per-slot and master volume control
 *   - Waveform data returned after recording
 *
 * Threading model:
 *   - Record thread: one at a time, runs on IO dispatcher
 *   - Mix/playback thread: single mix loop writing to AudioTrack
 *   - React bridge callbacks: dispatched on main thread via Promise
 */
class NativeAudioEngineModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val SAMPLE_RATE = 44100
        const val CHANNEL_IN = AudioFormat.CHANNEL_IN_MONO
        const val CHANNEL_OUT = AudioFormat.CHANNEL_OUT_MONO
        const val ENCODING = AudioFormat.ENCODING_PCM_16BIT
        const val WAVEFORM_BUCKETS = 40
        const val MAX_SLOTS = 8
    }

    override fun getName() = "NativeAudioEngine"

    // --- State ---

    data class LoopData(
        val samples: ShortArray,
        var playPosition: Int = 0,
        var volume: Float = 1.0f,
        var isPlaying: Boolean = false
    )

    private val slots = arrayOfNulls<LoopData>(MAX_SLOTS)
    private var masterVolume = 1.0f

    private var recordingSlot: Int = -1
    private var recordJob: Job? = null
    private var mixJob: Job? = null
    private var audioTrack: AudioTrack? = null

    private val scope = CoroutineScope(Dispatchers.Default + SupervisorJob())
    private val lock = Any()

    // --- React Methods ---

    @ReactMethod
    fun startRecording(slotId: Int, promise: Promise) {
        if (slotId < 0 || slotId >= MAX_SLOTS) {
            promise.reject("INVALID_SLOT", "Slot $slotId out of range")
            return
        }
        scope.launch {
            try {
                synchronized(lock) {
                    // Stop any existing recording
                    recordJob?.cancel()
                    recordingSlot = slotId
                }
                startRecordJob(slotId)
                promise.resolve(null)
            } catch (e: Exception) {
                promise.reject("RECORD_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun stopRecording(slotId: Int, promise: Promise) {
        scope.launch {
            try {
                val samples = stopRecordJob()
                if (samples == null) {
                    promise.reject("NO_RECORDING", "No active recording for slot $slotId")
                    return@launch
                }
                synchronized(lock) {
                    slots[slotId] = LoopData(samples = samples)
                }
                val filePath = savePcmFile(slotId, samples)
                val duration = (samples.size.toLong() * 1000L) / SAMPLE_RATE
                val waveform = buildWaveform(samples)

                val result = Arguments.createMap().apply {
                    putString("filePath", filePath)
                    putDouble("duration", duration.toDouble())
                    putArray("waveform", Arguments.fromList(waveform))
                }
                promise.resolve(result)
            } catch (e: Exception) {
                promise.reject("STOP_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun playLoop(slotId: Int, filePath: String, volume: Float, promise: Promise) {
        scope.launch {
            try {
                synchronized(lock) {
                    val loop = slots[slotId] ?: run {
                        // Load from file if not in memory
                        val s = loadPcmFile(filePath)
                        val ld = LoopData(samples = s, volume = volume)
                        slots[slotId] = ld
                        ld
                    }
                    loop.volume = volume
                    loop.isPlaying = true
                    loop.playPosition = 0
                }
                ensureMixLoopRunning()
                promise.resolve(null)
            } catch (e: Exception) {
                promise.reject("PLAY_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun stopLoop(slotId: Int, promise: Promise) {
        synchronized(lock) {
            slots[slotId]?.isPlaying = false
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun stopAll(promise: Promise) {
        synchronized(lock) {
            slots.forEach { it?.isPlaying = false }
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun setLoopVolume(slotId: Int, volume: Float, promise: Promise) {
        synchronized(lock) {
            slots[slotId]?.volume = volume
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun setMasterVolume(volume: Float, promise: Promise) {
        synchronized(lock) { masterVolume = volume }
        promise.resolve(null)
    }

    @ReactMethod
    fun deleteLoop(slotId: Int, promise: Promise) {
        synchronized(lock) {
            slots[slotId]?.isPlaying = false
            slots[slotId] = null
        }
        val file = pcmFile(slotId)
        if (file.exists()) file.delete()
        promise.resolve(null)
    }

    // --- Record Job ---

    private fun startRecordJob(slotId: Int) {
        val minBuf = AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL_IN, ENCODING)
        val bufSize = maxOf(minBuf, 4096)

        recordJob = scope.launch(Dispatchers.IO) {
            val recorder = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_IN,
                ENCODING,
                bufSize
            )
            val accumulated = mutableListOf<Short>()
            val chunk = ShortArray(bufSize / 2)

            recorder.startRecording()
            try {
                while (isActive) {
                    val read = recorder.read(chunk, 0, chunk.size)
                    if (read > 0) {
                        synchronized(lock) {
                            for (i in 0 until read) accumulated.add(chunk[i])
                        }
                    }
                }
            } finally {
                recorder.stop()
                recorder.release()
                synchronized(lock) {
                    // Store raw samples for stopRecordJob to retrieve
                    _pendingSamples = accumulated.toShortArray()
                }
            }
        }
    }

    @Volatile
    private var _pendingSamples: ShortArray? = null

    private suspend fun stopRecordJob(): ShortArray? {
        recordJob?.cancelAndJoin()
        recordJob = null
        return synchronized(lock) {
            val s = _pendingSamples
            _pendingSamples = null
            s
        }
    }

    // --- Mix Loop ---

    private fun ensureMixLoopRunning() {
        if (mixJob?.isActive == true) return
        val minBuf = AudioTrack.getMinBufferSize(SAMPLE_RATE, CHANNEL_OUT, ENCODING)
        val bufSize = maxOf(minBuf, 4096)

        audioTrack?.release()
        audioTrack = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setSampleRate(SAMPLE_RATE)
                    .setEncoding(ENCODING)
                    .setChannelMask(CHANNEL_OUT)
                    .build()
            )
            .setBufferSizeInBytes(bufSize)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        audioTrack!!.play()

        mixJob = scope.launch(Dispatchers.IO) {
            val mixBuf = ShortArray(bufSize / 2)
            try {
                while (isActive) {
                    val anyPlaying: Boolean
                    val mv: Float
                    synchronized(lock) {
                        anyPlaying = slots.any { it?.isPlaying == true }
                        mv = masterVolume
                    }

                    if (!anyPlaying) {
                        // Sleep and poll — avoids busy-spin
                        delay(16)
                        continue
                    }

                    // Mix all playing slots
                    for (i in mixBuf.indices) mixBuf[i] = 0
                    synchronized(lock) {
                        for (slot in slots) {
                            if (slot == null || !slot.isPlaying) continue
                            val vol = slot.volume * mv
                            val samples = slot.samples
                            for (i in mixBuf.indices) {
                                val s = samples[slot.playPosition].toInt()
                                val scaled = (s * vol).toInt()
                                val mixed = mixBuf[i].toInt() + scaled
                                // Soft clip to prevent overflow
                                mixBuf[i] = mixed.coerceIn(-32768, 32767).toShort()
                                slot.playPosition = (slot.playPosition + 1) % samples.size
                            }
                        }
                    }
                    audioTrack?.write(mixBuf, 0, mixBuf.size)
                }
            } finally {
                audioTrack?.pause()
                audioTrack?.flush()
            }
        }
    }

    // --- File I/O ---

    private fun pcmFile(slotId: Int): File =
        File(reactContext.filesDir, "loop_$slotId.pcm")

    private fun savePcmFile(slotId: Int, samples: ShortArray): String {
        val file = pcmFile(slotId)
        val buf = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
        samples.forEach { buf.putShort(it) }
        file.writeBytes(buf.array())
        return file.absolutePath
    }

    private fun loadPcmFile(path: String): ShortArray {
        val bytes = File(path).readBytes()
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        return ShortArray(bytes.size / 2) { buf.short }
    }

    // --- Waveform ---

    private fun buildWaveform(samples: ShortArray): List<Double> {
        if (samples.isEmpty()) return emptyList()
        val bucketSize = samples.size / WAVEFORM_BUCKETS
        return (0 until WAVEFORM_BUCKETS).map { b ->
            val start = b * bucketSize
            val end = minOf(start + bucketSize, samples.size)
            val rms = sqrt(
                samples.slice(start until end)
                    .sumOf { (it.toDouble() / 32768.0).let { v -> v * v } }
                    / (end - start)
            )
            rms.coerceIn(0.0, 1.0)
        }
    }

    // --- Cleanup ---

    override fun invalidate() {
        scope.cancel()
        audioTrack?.stop()
        audioTrack?.release()
        super.invalidate()
    }
}
