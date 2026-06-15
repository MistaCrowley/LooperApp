import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import {Loop, LoopState} from '../hooks/useLoopEngine';
import Waveform from './Waveform';
import VolumeSlider from './VolumeSlider';

interface LoopSlotProps {
  loop: Loop;
  onPress: (id: number) => void;
  onLongPress: (id: number) => void;
  onVolumeChange: (id: number, v: number) => void;
}

const STATE_COLORS: Record<LoopState, string> = {
  empty: '#2a2a3a',
  recording: '#ff3b5c',
  loaded: '#3a3a5a',
  playing: '#7c6aff',
};

const STATE_LABELS: Record<LoopState, string> = {
  empty: 'TAP TO\nRECORD',
  recording: 'RECORDING\nTAP TO STOP',
  loaded: 'TAP TO\nPLAY',
  playing: 'PLAYING\nTAP TO STOP',
};

function formatDuration(ms: number | null): string {
  if (!ms) return '';
  const s = (ms / 1000).toFixed(1);
  return `${s}s`;
}

export default function LoopSlot({
  loop,
  onPress,
  onLongPress,
  onVolumeChange,
}: LoopSlotProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (loop.state === 'recording') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      pulseAnim.stopAnimation();
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }

    if (loop.state === 'playing') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.3,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
        ]),
      ).start();
    } else {
      glowAnim.stopAnimation();
      Animated.timing(glowAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [loop.state, pulseAnim, glowAnim]);

  const color = STATE_COLORS[loop.state];
  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#7c6aff33', '#7c6affcc'],
  });

  const isActive = loop.state === 'playing' || loop.state === 'recording';
  const hasAudio = loop.state === 'loaded' || loop.state === 'playing';

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {transform: [{scale: pulseAnim}]},
      ]}>
      <Animated.View
        style={[
          styles.glowBorder,
          loop.state === 'playing' ? {borderColor} : {borderColor: '#ffffff0a'},
        ]}>
        <TouchableOpacity
          style={[styles.slot, {backgroundColor: color}]}
          onPress={() => onPress(loop.id)}
          onLongPress={() => onLongPress(loop.id)}
          delayLongPress={500}
          activeOpacity={0.8}>
          {/* Slot number */}
          <View style={styles.header}>
            <Text style={styles.slotNum}>{loop.id + 1}</Text>
            {loop.duration ? (
              <Text style={styles.duration}>{formatDuration(loop.duration)}</Text>
            ) : null}
          </View>

          {/* Waveform or status label */}
          {hasAudio ? (
            <View style={styles.waveformArea}>
              <Waveform
                samples={loop.waveform}
                color={loop.state === 'playing' ? '#b8b0ff' : '#8888aa'}
                height={32}
                isActive={loop.state === 'playing'}
              />
            </View>
          ) : (
            <Text style={styles.stateLabel}>{STATE_LABELS[loop.state]}</Text>
          )}
        </TouchableOpacity>

        {/* Volume slider — only shown when audio is loaded */}
        {hasAudio && (
          <View style={styles.volRow}>
            <Text style={styles.volLabel}>VOL</Text>
            <VolumeSlider
              value={loop.volume}
              onChange={v => onVolumeChange(loop.id, v)}
              color={loop.state === 'playing' ? '#7c6aff' : '#555577'}
              width={undefined as any}
              height={4}
            />
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    margin: 4,
  },
  glowBorder: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  slot: {
    minHeight: 90,
    borderRadius: 9,
    padding: 10,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotNum: {
    color: '#ffffff66',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  duration: {
    color: '#ffffff55',
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  stateLabel: {
    color: '#ffffff88',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginVertical: 8,
  },
  waveformArea: {
    marginTop: 6,
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00000033',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  volLabel: {
    color: '#ffffff44',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
    width: 24,
  },
});
