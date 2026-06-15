import React, {useMemo} from 'react';
import {View, StyleSheet} from 'react-native';

interface WaveformProps {
  samples: number[]; // 0-1 normalized
  color: string;
  height?: number;
  isActive?: boolean;
}

export default function Waveform({
  samples,
  color,
  height = 36,
  isActive = false,
}: WaveformProps) {
  const bars = useMemo(() => {
    if (!samples.length) return [];
    // Downsample or upsample to 32 bars
    const count = 32;
    return Array.from({length: count}, (_, i) => {
      const idx = Math.floor((i / count) * samples.length);
      return samples[idx] ?? 0;
    });
  }, [samples]);

  if (!bars.length) {
    return (
      <View style={[styles.empty, {height}]}>
        {Array.from({length: 32}).map((_, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {height: 2, backgroundColor: color + '33'},
            ]}
          />
        ))}
      </View>
    );
  }

  return (
    <View style={[styles.container, {height}]}>
      {bars.map((amp, i) => {
        const barH = Math.max(2, amp * height);
        return (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: barH,
                backgroundColor: isActive ? color : color + '99',
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    overflow: 'hidden',
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  bar: {
    flex: 1,
    borderRadius: 1,
  },
});
