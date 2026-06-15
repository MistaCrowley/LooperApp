import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  PermissionsAndroid,
  Alert,
} from 'react-native';
import {useLoopEngine} from '../hooks/useLoopEngine';
import LoopSlot from './LoopSlot';
import VolumeSlider from './VolumeSlider';

async function requestMicPermission(): Promise<boolean> {
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message: 'Looper needs access to your microphone to record loops.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export default function LooperScreen() {
  const {
    loops,
    masterVolume,
    isAnyPlaying,
    handleLoopPress,
    handleLoopLongPress,
    handleVolumeChange,
    handleMasterVolume,
    stopAll,
  } = useLoopEngine();

  const onSlotPress = async (id: number) => {
    const loop = loops[id];
    if (loop.state === 'empty') {
      const ok = await requestMicPermission();
      if (!ok) {
        Alert.alert(
          'Permission Required',
          'Microphone access is needed to record loops.',
        );
        return;
      }
    }
    handleLoopPress(id);
  };

  // Split loops into 2 rows of 4
  const topRow = loops.slice(0, 4);
  const bottomRow = loops.slice(4, 8);

  const playingCount = loops.filter(l => l.state === 'playing').length;
  const recordingSlot = loops.find(l => l.state === 'recording');

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      bounces={false}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.appName}>LOOPER</Text>
          <Text style={styles.subtitle}>8-track live looper</Text>
        </View>
        <View style={styles.statusPill}>
          {recordingSlot ? (
            <Text style={styles.statusRec}>● REC {recordingSlot.id + 1}</Text>
          ) : isAnyPlaying ? (
            <Text style={styles.statusPlay}>▶ {playingCount} PLAYING</Text>
          ) : (
            <Text style={styles.statusIdle}>STANDBY</Text>
          )}
        </View>
      </View>

      {/* Loop grid */}
      <View style={styles.grid}>
        <View style={styles.row}>
          {topRow.map(loop => (
            <LoopSlot
              key={loop.id}
              loop={loop}
              onPress={onSlotPress}
              onLongPress={handleLoopLongPress}
              onVolumeChange={handleVolumeChange}
            />
          ))}
        </View>
        <View style={styles.row}>
          {bottomRow.map(loop => (
            <LoopSlot
              key={loop.id}
              loop={loop}
              onPress={onSlotPress}
              onLongPress={handleLoopLongPress}
              onVolumeChange={handleVolumeChange}
            />
          ))}
        </View>
      </View>

      {/* Master controls */}
      <View style={styles.masterPanel}>
        <View style={styles.masterRow}>
          <Text style={styles.masterLabel}>MASTER VOL</Text>
          <VolumeSlider
            value={masterVolume}
            onChange={handleMasterVolume}
            color="#7c6aff"
            height={6}
          />
          <Text style={styles.masterVal}>
            {Math.round(masterVolume * 100)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.stopAllBtn, !isAnyPlaying && styles.stopAllDisabled]}
          onPress={stopAll}
          disabled={!isAnyPlaying}
          activeOpacity={0.7}>
          <Text style={styles.stopAllText}>■ STOP ALL</Text>
        </TouchableOpacity>
      </View>

      {/* Instructions */}
      <View style={styles.hints}>
        <Text style={styles.hintText}>
          Tap empty slot to record · Tap again to stop recording
        </Text>
        <Text style={styles.hintText}>
          Tap loaded slot to play · Long-press to clear
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  content: {
    padding: 12,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  appName: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 4,
  },
  subtitle: {
    color: '#ffffff44',
    fontSize: 10,
    letterSpacing: 1.5,
    marginTop: 2,
  },
  statusPill: {
    backgroundColor: '#1a1a2a',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#ffffff11',
  },
  statusRec: {
    color: '#ff3b5c',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statusPlay: {
    color: '#7c6aff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statusIdle: {
    color: '#ffffff33',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  grid: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
  },
  masterPanel: {
    backgroundColor: '#12121e',
    borderRadius: 12,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#ffffff08',
  },
  masterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  masterLabel: {
    color: '#ffffff55',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    width: 72,
  },
  masterVal: {
    color: '#7c6aff',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    width: 30,
    textAlign: 'right',
  },
  stopAllBtn: {
    backgroundColor: '#ff3b5c22',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ff3b5c55',
  },
  stopAllDisabled: {
    opacity: 0.3,
  },
  stopAllText: {
    color: '#ff3b5c',
    fontWeight: '700',
    letterSpacing: 2,
    fontSize: 12,
  },
  hints: {
    alignItems: 'center',
    gap: 4,
    paddingBottom: 16,
  },
  hintText: {
    color: '#ffffff22',
    fontSize: 10,
    letterSpacing: 0.5,
  },
});
