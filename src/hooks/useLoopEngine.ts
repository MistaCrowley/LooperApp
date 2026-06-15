import {useState, useCallback, useRef} from 'react';
import AudioEngine from '../native/AudioEngine';

export type LoopState = 'empty' | 'recording' | 'loaded' | 'playing';

export interface Loop {
  id: number;
  state: LoopState;
  filePath: string | null;
  volume: number;
  duration: number | null; // ms
  waveform: number[]; // normalized 0-1 amplitude samples
}

const makeLoop = (id: number): Loop => ({
  id,
  state: 'empty',
  filePath: null,
  volume: 1.0,
  duration: null,
  waveform: [],
});

export function useLoopEngine() {
  const [loops, setLoops] = useState<Loop[]>(
    Array.from({length: 8}, (_, i) => makeLoop(i)),
  );
  const [masterVolume, setMasterVolumeState] = useState(1.0);
  const [isAnyPlaying, setIsAnyPlaying] = useState(false);
  const recordingSlot = useRef<number | null>(null);

  const updateLoop = useCallback((id: number, patch: Partial<Loop>) => {
    setLoops(prev =>
      prev.map(l => (l.id === id ? {...l, ...patch} : l)),
    );
  }, []);

  // Single button press handler — cycles through states
  const handleLoopPress = useCallback(
    async (id: number) => {
      const loop = loops[id];

      if (loop.state === 'empty') {
        // Start recording
        if (recordingSlot.current !== null) {
          // Stop any existing recording first
          await AudioEngine.stopRecording(recordingSlot.current);
          updateLoop(recordingSlot.current, {state: 'loaded'});
        }
        recordingSlot.current = id;
        updateLoop(id, {state: 'recording'});
        await AudioEngine.startRecording(id);
      } else if (loop.state === 'recording') {
        // Stop recording, slot becomes loaded
        recordingSlot.current = null;
        const result = await AudioEngine.stopRecording(id);
        updateLoop(id, {
          state: 'loaded',
          filePath: result.filePath,
          duration: result.duration,
          waveform: result.waveform ?? [],
        });
      } else if (loop.state === 'loaded') {
        // Start playing
        await AudioEngine.playLoop(id, loop.filePath!, loop.volume);
        updateLoop(id, {state: 'playing'});
        setIsAnyPlaying(true);
      } else if (loop.state === 'playing') {
        // Stop playing
        await AudioEngine.stopLoop(id);
        updateLoop(id, {state: 'loaded'});
        setIsAnyPlaying(
          loops.some(l => l.id !== id && l.state === 'playing'),
        );
      }
    },
    [loops, updateLoop],
  );

  const handleLoopLongPress = useCallback(
    async (id: number) => {
      const loop = loops[id];
      if (loop.state === 'playing') {
        await AudioEngine.stopLoop(id);
      }
      updateLoop(id, makeLoop(id));
      if (loop.filePath) {
        AudioEngine.deleteLoop(id).catch(() => {});
      }
    },
    [loops, updateLoop],
  );

  const handleVolumeChange = useCallback(
    async (id: number, volume: number) => {
      updateLoop(id, {volume});
      await AudioEngine.setLoopVolume(id, volume);
    },
    [updateLoop],
  );

  const handleMasterVolume = useCallback(async (volume: number) => {
    setMasterVolumeState(volume);
    await AudioEngine.setMasterVolume(volume);
  }, []);

  const stopAll = useCallback(async () => {
    await AudioEngine.stopAll();
    setLoops(prev =>
      prev.map(l => (l.state === 'playing' ? {...l, state: 'loaded'} : l)),
    );
    setIsAnyPlaying(false);
  }, []);

  return {
    loops,
    masterVolume,
    isAnyPlaying,
    handleLoopPress,
    handleLoopLongPress,
    handleVolumeChange,
    handleMasterVolume,
    stopAll,
  };
}
