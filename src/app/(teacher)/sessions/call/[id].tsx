import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../../../../constants/theme';
import { Header } from '../../../../components/navigation/Header';
import { EmptyState } from '../../../../components/common/EmptyState';

export default function TeacherCallUnavailableScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
      <Header title="Session Room" showBack />
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <EmptyState
          title="Video calls are not enabled yet"
          message="Live video rooms are unavailable right now. You can manage sessions, write post-session feedback, or message students instead."
          actionTitle="Back to Sessions"
          onAction={() => router.replace('/(teacher)/sessions')}
        />
      </View>
    </SafeAreaView>
  );
}
