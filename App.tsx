import React from 'react';
import {SafeAreaView, StatusBar, StyleSheet} from 'react-native';
import LooperScreen from './src/components/LooperScreen';

export default function App() {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a0f" />
      <LooperScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
});
