import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { HighlightText } from '../../components/common/HighlightText';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function WelcomeScreen() {
  const { settings } = useAccessibility();

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.dotsRow}>
          <View style={styles.dotActive} />
          <View style={styles.dotInactive} />
          <View style={styles.dotInactive} />
        </View>

        <Pressable
          onPress={() => router.push('/(auth)/login')}
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          style={styles.skipPill}
        >
          <Text style={styles.skipText}>Sign in</Text>
        </Pressable>
      </View>

      {/* Pastel Showcase Card (inspired by reference screen 1) */}
      <View style={styles.heroShowcase}>
        <View style={styles.decorCircleTop} />
        <View style={styles.decorCircleBottom} />

        {/* Top floating badge */}
        <View style={[styles.floatingPill, styles.topBadge]}>
          <Ionicons name="sparkles" size={13} color={Colors.ink} style={{ marginRight: 5 }} />
          <Text style={styles.floatingPillText}>Sensory-friendly</Text>
        </View>

        {/* Lumina Brand Logo */}
        <View style={styles.logoCard}>
          <Image
            source={require('../../../assets/images/luminatrans.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>

        {/* Bottom floating badges */}
        <View style={styles.bottomBadgesRow}>
          <View style={[styles.floatingPill, { backgroundColor: Colors.butter }]}>
            <Ionicons name="star" size={13} color={Colors.ink} style={{ marginRight: 5 }} />
            <Text style={styles.floatingPillText}>Self-paced</Text>
          </View>

          <View style={[styles.floatingPill, { backgroundColor: Colors.mint }]}>
            <Ionicons name="people" size={13} color={Colors.ink} style={{ marginRight: 5 }} />
            <Text style={styles.floatingPillText}>Real teachers</Text>
          </View>
        </View>
      </View>

      {/* Lower Copy & Primary Pill CTA */}
      <View style={styles.bottomSection}>
        <HighlightText
          prefix="Welcome to "
          highlight="Lumina"
          highlightColor={Colors.butter}
          fontSize={32}
          align="center"
          style={{ marginBottom: 12 }}
        />

        <Text
          style={[
            styles.description,
            { fontSize: Math.round(15 * settings.textScaleMultiplier) },
          ]}
        >
          Learn at your own pace with bite-sized visual lessons, AI support, and patient teachers.
        </Text>

        {/* Action Row matching reference CTA */}
        <Pressable
          onPress={() => router.push('/(auth)/onboarding')}
          accessibilityRole="button"
          accessibilityLabel="Get Started"
          style={({ pressed }) => [
            styles.primaryPillBtn,
            { opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Text style={styles.primaryPillText}>Get Started</Text>
          <View style={styles.arrowCircle}>
            <Ionicons name="arrow-forward" size={18} color={Colors.ink} />
          </View>
        </Pressable>

        <View style={styles.signInRow}>
          <Text style={styles.signInPrompt}>Already have an account? </Text>
          <Pressable
            onPress={() => router.push('/(auth)/login')}
            accessibilityRole="button"
            accessibilityLabel="Sign in to existing account"
          >
            <Text style={styles.signInLink}>Sign in</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dotActive: {
    width: 22,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
  },
  dotInactive: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: '#DDD9EC',
  },
  skipPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  heroShowcase: {
    flex: 1,
    maxHeight: 370,
    marginVertical: 14,
    backgroundColor: Colors.lavender,
    borderRadius: 30,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  decorCircleTop: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 150,
    height: 150,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  decorCircleBottom: {
    position: 'absolute',
    bottom: -50,
    left: -40,
    width: 180,
    height: 180,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  topBadge: {
    alignSelf: 'flex-end',
    backgroundColor: '#FFFFFF',
  },
  logoCard: {
    width: 196,
    height: 120,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  bottomBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  floatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.ink,
  },
  floatingPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.ink,
  },
  bottomSection: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  description: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 22,
  },
  primaryPillBtn: {
    width: '100%',
    height: 58,
    backgroundColor: Colors.ink,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 24,
    paddingRight: 8,
    marginBottom: 14,
    ...Shadows.medium,
  },
  primaryPillText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  arrowCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  signInPrompt: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  signInLink: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '800',
  },
});
