import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../../../../constants/theme';
import { Header } from '../../../../components/navigation/Header';
import { EmptyState } from '../../../../components/common/EmptyState';

export default function StudentCallUnavailableScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
      <Header title="Session Room" showBack />
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <EmptyState
          title="Video calls are not enabled yet"
          message="Live video rooms are unavailable right now. You can view your confirmed session details or message your teacher instead."
          actionTitle="Back to My Sessions"
          onAction={() => router.replace('/(student)/teachers?tab=sessions' as any)}
        />
      </View>
    </SafeAreaView>
  );
}
