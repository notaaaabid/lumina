import React from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { Colors, Shadows, Radius } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

export default function AppEntry() {
  const {
    isLoaded,
    isInitialized,
    isSignedIn,
    session,
    role,
    studentProfile,
    teacherProfile,
    accountDisabled,
  } = useAuth();

  if (accountDisabled) {
    return <Redirect href="/(auth)/account-disabled" />;
  }

  if (isLoaded && isInitialized) {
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

    if (studentProfile?.onboardingAssessmentCompleted === false) {
      return <Redirect href="/(student)/assessment" />;
    }

    return <Redirect href="/(student)/home" />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.centerContent}>
        {/* Lumina Brand Logo */}
        <View style={styles.logoBadge}>
          <Image
            source={require('../../assets/images/luminatrans.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.brandTitle}>LUMINA</Text>
        <Text style={styles.tagline}>“Learn at your own pace.”</Text>

        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.loadingText}>Preparing your calm space...</Text>
        </View>
      </View>

      <View style={styles.footerWrap}>
        <Text style={styles.supportNote}>
          Sensory-safe • AI-Assisted • Teacher-Supported
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 50,
    paddingHorizontal: 24,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    width: 140,
    height: 140,
    borderRadius: Radius.xl,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderWidth: 2,
    borderColor: '#E5E5E5',
    ...Shadows.medium,
    marginBottom: 24,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: 2,
    marginBottom: 6,
  },
  tagline: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 32,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  footerWrap: {
    paddingBottom: 10,
  },
  supportNote: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
});
