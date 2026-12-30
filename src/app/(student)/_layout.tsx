import React, { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { learningService } from '../../services/learning/learningService';

export default function StudentStackLayout() {
  const {
    isLoaded,
    isInitialized,
    isSignedIn,
    session,
    user,
    role,
    teacherProfile,
    accountDisabled,
  } = useAuth();

  useEffect(() => {
    if (!isLoaded || !isInitialized || !isSignedIn || !user?.id || role !== 'STUDENT') return;
    learningService.recordQualifyingAppOpen(user.id).catch(() => {});
  }, [isLoaded, isInitialized, isSignedIn, user?.id, role]);

  if (accountDisabled) {
    return <Redirect href="/(auth)/account-disabled" />;
  }

  if (!isLoaded || !isInitialized) {
    return null;
  }

  if (role === 'ADMIN') {
    return <Redirect href="/(auth)/login" />;
  }

  if (!isSignedIn || !session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (role === 'TEACHER') {
    return (
      <Redirect
        href={teacherProfile ? '/(teacher)/dashboard' : '/(teacher)/onboarding'}
      />
    );
  }

  return (
    <Stack
      initialRouteName="(tabs)"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="teachers" options={{ headerShown: false }} />
      <Stack.Screen name="teachers/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="assignments/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="sessions/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="sessions/call/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="lesson/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="assessment/index" options={{ headerShown: false }} />
      <Stack.Screen name="ai/assistant" options={{ headerShown: false }} />
      <Stack.Screen name="notifications/index" options={{ headerShown: false }} />
      <Stack.Screen name="messaging/index" options={{ headerShown: false }} />
      <Stack.Screen name="messaging/[teacherId]" options={{ headerShown: false }} />
      <Stack.Screen name="settings/account" options={{ headerShown: false }} />
      <Stack.Screen name="settings/accessibility" options={{ headerShown: false }} />
      <Stack.Screen name="teacher-application/index" options={{ headerShown: false }} />
      <Stack.Screen name="help/index" options={{ headerShown: false }} />
    </Stack>
  );
}
