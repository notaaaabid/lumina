import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Colors, Typography, Shadows, Radius } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

export default function AppEntry() {
  const { isInitialized, session, role } = useAuth();

  useEffect(() => {
    if (!isInitialized) return;

    const timer = setTimeout(() => {
      if (!session) {
        router.replace('/(auth)/welcome');
      } else if (role === 'TEACHER') {
        router.replace('/(teacher)/dashboard');
      } else {
        router.replace('/(student)/home');
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [isInitialized, session, role]);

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
    textAlign: 'center',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  loadingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: 10,
  },
  footerWrap: {
    alignItems: 'center',
  },
  supportNote: {
    ...Typography.small,
    color: Colors.textMuted,
  },
});
