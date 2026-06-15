# Looper — 8-Track Live Looper for Android

A fully open-source, F-Droid-compatible live looper app built with React Native CLI and a custom Kotlin native audio engine.

No Google services. No proprietary dependencies. All audio stays on-device.

---

## Features

- **8 independent loop slots** — record, play, stop, and clear individually
- **Live mic recording** — tap any empty slot to record from the microphone
- **Simultaneous playback** — all 8 loops mix and play at the same time
- **Per-loop volume** — slide to adjust each loop independently
- **Master volume** — global mix level control
- **Waveform display** — visual feedback of recorded audio per slot
- **Stop All** — mute the whole mix in one tap

## Slot States

| State | Appearance | Tap | Long-Press |
|---|---|---|---|
| Empty | Dark grey | Start recording | — |
| Recording | Red, pulsing | Stop recording | — |
| Loaded | Dark blue-purple | Start playing | Clear slot |
| Playing | Bright purple, glowing | Stop playing | Clear slot |

---

## Architecture

```
React Native (TypeScript) — UI layer
        │
        ▼
AudioEngine.ts — JS bridge interface
        │
        ▼ NativeModules.NativeAudioEngine
NativeAudioEngineModule.kt — Kotlin native module
        │
        ├── AudioRecord — mic capture (PCM 16-bit, 44100 Hz, mono)
        ├── AudioTrack — low-latency playback (stream mode)
        └── Software mixer — sums all active slots per frame
```

### Audio Engine Details

- **Sample rate:** 44100 Hz
- **Format:** PCM 16-bit signed, little-endian
- **Channels:** Mono
- **Mix:** Software per-sample sum with coerced clipping (-32768..32767)
- **Playback:** Streaming AudioTrack, mix loop runs on IO dispatcher
- **Storage:** Raw PCM saved to internal app storage (`filesDir`)
- **Waveform:** 40-bucket RMS amplitude computed post-recording

---

## Project Structure

```
LooperApp/
├── App.tsx                          # Root component
├── index.js                         # Entry point
├── src/
│   ├── components/
│   │   ├── LooperScreen.tsx         # Main screen, grid layout, master controls
│   │   ├── LoopSlot.tsx             # Individual slot button with animations
│   │   ├── Waveform.tsx             # Bar waveform display
│   │   └── VolumeSlider.tsx         # Touch-draggable volume control
│   ├── hooks/
│   │   └── useLoopEngine.ts         # Loop state machine + native bridge calls
│   └── native/
│       └── AudioEngine.ts           # JS interface to NativeAudioEngine module
└── android/
    └── app/src/main/
        ├── AndroidManifest.xml      # RECORD_AUDIO permission
        └── java/com/looperapp/
            ├── NativeAudioEngineModule.kt  # Core audio engine
            ├── AudioEnginePackage.kt       # RN package registration
            └── MainApplication.kt          # App entry, package list
```

---

## Setup & Build

### Prerequisites

- Node.js 18+
- JDK 17
- Android Studio (for SDK, emulator, build tools)
- Android SDK 34+

### Steps

```bash
# 1. Install JS dependencies
npm install

# 2. Open android/ in Android Studio to sync Gradle and download SDK

# 3. Connect a device or start emulator

# 4. Build and run
npx react-native run-android
```

### Release Build (for F-Droid)

```bash
cd android
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

For F-Droid submission, sign with a reproducible key and provide an `fdroiddata` metadata YAML pointing to this repo's build steps.

---

## Permissions

| Permission | Why |
|---|---|
| `RECORD_AUDIO` | Capture audio from the microphone for loop recording |

No other permissions needed. All data stays in internal app storage.

---

## F-Droid Compliance

- ✅ MIT licensed (see LICENSE)
- ✅ No Google Play Services
- ✅ No Firebase
- ✅ No proprietary SDKs or blobs
- ✅ Hermes engine (MIT licensed)
- ✅ Reproducible Gradle build
- ✅ All audio stored locally in `filesDir`

---

## Extending the App

### Add effects (reverb, delay)

In `NativeAudioEngineModule.kt`, intercept samples in the mix loop and apply DSP before writing to AudioTrack. Android's `AudioEffect` API (Reverb, Equalizer) can also be attached to the AudioTrack session.

### Lower latency

Replace AudioRecord/AudioTrack with **Oboe** via JNI for AAudio-backed, sub-10ms round-trip latency. Wire through JNI from Kotlin.

### Tempo sync / quantized loops

Add a BPM clock in the mix loop. On record-stop, trim or pad the PCM to the nearest bar boundary before saving.

### Export loops

Add a `exportMix(promise)` method in the Kotlin module that renders all playing loops to a WAV file using the PCM data already in memory.

---

## License

MIT — see LICENSE file.
