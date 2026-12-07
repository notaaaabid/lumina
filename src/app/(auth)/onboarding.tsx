import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

const ONBOARDING_SLIDES = [
  {
    id: 1,
    title: 'Learn your way.',
    description:
      'Explore subjects with visual aids, audio prompts, and structured paths designed for calm, focused minds.',
    icon: 'shapes-outline' as const,
    color: Colors.blue,
    bgColor: Colors.blueLight,
    badge: 'Sensory-Friendly Learning',
  },
  {
    id: 2,
    title: 'Your learning adapts to you.',
    description:
      'Activities adjust gently to match your current rhythm. There are no sudden timers, harsh failures, or stress.',
    icon: 'sparkles-outline' as const,
    color: Colors.teal,
    bgColor: Colors.tealLight,
    badge: 'Gentle & Adaptive',
  },
  {
    id: 3,
    title: 'Get help when you need it.',
    description:
      'Ask the friendly Lumina AI companion for simplified examples, or schedule 1-on-1 video sessions with supportive teachers.',
    icon: 'heart-outline' as const,
    color: Colors.purple,
    bgColor: Colors.purpleLight,
    badge: 'AI + Real Teachers',
  },
];

export default function OnboardingScreen() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const { settings } = useAccessibility();

  const slide = ONBOARDING_SLIDES[currentSlide];
  const isLast = currentSlide === ONBOARDING_SLIDES.length - 1;

  const handleNext = () => {
    if (isLast) {
      router.push('/(auth)/signup');
    } else {
      setCurrentSlide((prev) => prev + 1);
    }
  };

  const handleSkip = () => {
    router.push('/(auth)/signup');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar with Skip */}
      <View style={styles.topBar}>
        {/* Step Indicator Dots */}
        <View style={styles.dotsRow}>
          {ONBOARDING_SLIDES.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === currentSlide ? styles.activeDot : styles.inactiveDot,
              ]}
            />
          ))}
        </View>

        {!isLast ? (
          <Pressable
            onPress={handleSkip}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {/* Main Slide Card */}
      <View style={styles.slideContent}>
        <View style={[styles.illustrationCard, { backgroundColor: slide.bgColor }]}>
          <Ionicons name={slide.icon} size={80} color={slide.color} />
        </View>

        <View style={[styles.badge, { backgroundColor: slide.color + '20' }]}>
          <Text style={[styles.badgeText, { color: slide.color }]}>{slide.badge}</Text>
        </View>

        <Text
          style={[
            styles.title,
            { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
          ]}
        >
          {slide.title}
        </Text>

        <Text style={styles.description}>{slide.description}</Text>
      </View>

      {/* Bottom Button */}
      <View style={styles.bottomBar}>
        <PrimaryButton
          title={isLast ? 'GET STARTED' : 'NEXT'}
          onPress={handleNext}
          size="large"
          variant={isLast ? 'primary' : 'blue'}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    height: 8,
    borderRadius: Radius.full,
    marginRight: 6,
  },
  activeDot: {
    width: 28,
    backgroundColor: Colors.primary,
  },
  inactiveDot: {
    width: 8,
    backgroundColor: '#E0E0E0',
  },
  skipBtn: {
    padding: 8,
  },
  skipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  slideContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  illustrationCard: {
    width: 160,
    height: 160,
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#E5E5E5',
    ...Shadows.subtle,
  },
  badge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginBottom: 16,
  },
  badgeText: {
    ...Typography.small,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  title: {
    ...Typography.display,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 14,
  },
  description: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 320,
  },
  bottomBar: {
    width: '100%',
    paddingBottom: 10,
  },
});
