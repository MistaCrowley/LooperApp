import React, {useCallback} from 'react';
import {
  View,
  StyleSheet,
  PanResponder,
  GestureResponderEvent,
  PanResponderGestureState,
} from 'react-native';

interface VolumeSliderProps {
  value: number; // 0-1
  onChange: (v: number) => void;
  color?: string;
  width?: number;
  height?: number;
  vertical?: boolean;
}

export default function VolumeSlider({
  value,
  onChange,
  color = '#7c6aff',
  width = 100,
  height = 6,
  vertical = false,
}: VolumeSliderProps) {
  const trackLength = vertical ? height : width;

  const clamp = (v: number) => Math.min(1, Math.max(0, v));

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e: GestureResponderEvent) => {
      const loc = vertical ? e.nativeEvent.locationY : e.nativeEvent.locationX;
      onChange(clamp(vertical ? 1 - loc / trackLength : loc / trackLength));
    },
    onPanResponderMove: (
      _: GestureResponderEvent,
      gs: PanResponderGestureState,
    ) => {
      if (vertical) {
        onChange(clamp(value - gs.dy / trackLength));
      } else {
        onChange(clamp(value + gs.dx / trackLength));
      }
    },
  });

  const filled = value * trackLength;

  if (vertical) {
    return (
      <View
        style={[styles.trackV, {width: height, height: width}]}
        {...panResponder.panHandlers}>
        <View style={[styles.fillV, {height: filled, backgroundColor: color}]} />
        <View
          style={[
            styles.thumb,
            {
              bottom: filled - 6,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    );
  }

  return (
    <View
      style={[styles.trackH, {width, height}]}
      {...panResponder.panHandlers}>
      <View style={[styles.fillH, {width: filled, backgroundColor: color}]} />
      <View
        style={[
          styles.thumb,
          {
            left: filled - 6,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  trackH: {
    borderRadius: 3,
    backgroundColor: '#ffffff1a',
    justifyContent: 'center',
    overflow: 'visible',
  },
  trackV: {
    borderRadius: 3,
    backgroundColor: '#ffffff1a',
    alignItems: 'center',
    overflow: 'visible',
    justifyContent: 'flex-end',
  },
  fillH: {
    height: '100%',
    borderRadius: 3,
  },
  fillV: {
    width: '100%',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    elevation: 2,
  },
});
