import React from 'react';
import { Redirect, Stack, useSegments } from 'expo-router';
import { useAuth } from '../../context/AuthContext';

export default function AuthLayout() {
  const { isLoaded, isInitialized, isSignedIn, session, role, studentProfile, teacherProfile } =
    useAuth();
  const segments = useSegments() as string[];

  if (!isLoaded || !isInitialized) {
    return null;
  }

  // Never redirect ADMIN out of (auth); AuthContext signs ADMIN out and shows message on login
  if (role !== 'ADMIN' && isSignedIn && session) {
    const isNewStudentFinishingSetup =
      segments.includes('student-setup') &&
      role === 'STUDENT' &&
      studentProfile?.onboardingAssessmentCompleted === false;

    if (!isNewStudentFinishingSetup) {
      if (role === 'TEACHER') {
        return (
          <Redirect
            href={teacherProfile ? '/(teacher)/dashboard' : '/(teacher)/onboarding'}
          />
        );
      }

      if (studentProfile?.onboardingAssessmentCompleted === false) {
        return <Redirect href="/(student)/assessment" />;
      }

      return <Redirect href="/(student)/home" />;
    }
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
