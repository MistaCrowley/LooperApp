/**
 * AudioEngine.ts
 *
 * JS interface to the Kotlin native module (NativeAudioEngineModule).
 * Falls back to a mock implementation when running in environments
 * where the native module isn't available (e.g. Metro bundler only).
 *
 * Native module methods (all async, all return Promises):
 *   startRecording(slotId: number): Promise<void>
 *   stopRecording(slotId: number): Promise<{ filePath: string; duration: number; waveform: number[] }>
 *   playLoop(slotId: number, filePath: string, volume: number): Promise<void>
 *   stopLoop(slotId: number): Promise<void>
 *   stopAll(): Promise<void>
 *   setLoopVolume(slotId: number, volume: number): Promise<void>
 *   setMasterVolume(volume: number): Promise<void>
 *   deleteLoop(slotId: number): Promise<void>
 */

import {NativeModules} from 'react-native';

const {NativeAudioEngine} = NativeModules;

// --- Fallback mock for dev/test without native build ---
const mock = {
  startRecording: async (slotId: number) => {
    console.log('[AudioEngine mock] startRecording', slotId);
  },
  stopRecording: async (slotId: number) => {
    console.log('[AudioEngine mock] stopRecording', slotId);
    return {
      filePath: `/mock/loop_${slotId}.pcm`,
      duration: 2000,
      waveform: Array.from({length: 40}, () => Math.random() * 0.8 + 0.1),
    };
  },
  playLoop: async (slotId: number, filePath: string, volume: number) => {
    console.log('[AudioEngine mock] playLoop', slotId, filePath, volume);
  },
  stopLoop: async (slotId: number) => {
    console.log('[AudioEngine mock] stopLoop', slotId);
  },
  stopAll: async () => {
    console.log('[AudioEngine mock] stopAll');
  },
  setLoopVolume: async (slotId: number, volume: number) => {
    console.log('[AudioEngine mock] setLoopVolume', slotId, volume);
  },
  setMasterVolume: async (volume: number) => {
    console.log('[AudioEngine mock] setMasterVolume', volume);
  },
  deleteLoop: async (slotId: number) => {
    console.log('[AudioEngine mock] deleteLoop', slotId);
  },
};

const AudioEngine = NativeAudioEngine ?? mock;
export default AudioEngine;
