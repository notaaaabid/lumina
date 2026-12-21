import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { HighlightText } from '../../components/common/HighlightText';
import { useAccessibility } from '../../context/AccessibilityContext';

const ONBOARDING_SLIDES = [
  {
    id: 1,
    prefix: 'Learn your ',
    highlight: 'own way',
    description:
      'Explore subjects with visual aids, audio prompts, and structured paths designed for calm, focused minds.',
    icon: 'shapes-outline' as const,
    bgColor: Colors.lavender,
    highlightColor: Colors.butter,
    badge: 'Sensory-Friendly Learning',
    pillColor: Colors.mint,
  },
  {
    id: 2,
    prefix: 'Learning ',
    highlight: 'adapts',
    suffix: ' to you',
    description:
      'Activities adjust gently to match your current rhythm. There are no sudden timers, harsh failures, or stress.',
    icon: 'sparkles-outline' as const,
    bgColor: Colors.orchid,
    highlightColor: Colors.lavender,
    badge: 'Gentle & Adaptive',
    pillColor: Colors.butter,
  },
  {
    id: 3,
    prefix: 'Help when you ',
    highlight: 'need it',
    description:
      'Ask the friendly Lumina AI companion for step-by-step examples, or book 1-on-1 sessions with patient teachers.',
    icon: 'heart-outline' as const,
    bgColor: Colors.butter,
    highlightColor: Colors.mint,
    badge: 'AI + Real Teachers',
    pillColor: Colors.lavender,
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

  const handleBack = () => {
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
    } else {
      router.back();
    }
  };

  const handleSkip = () => {
    router.push('/(auth)/signup');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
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
            style={styles.skipPill}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        ) : (
          <View style={{ width: 60 }} />
        )}
      </View>

      {/* Main Pastel Illustration Showcase */}
      <View style={[styles.illustrationCard, { backgroundColor: slide.bgColor }]}>
        <View style={styles.decorCircle} />

        <View style={[styles.badgePill, { backgroundColor: slide.pillColor }]}>
          <Text style={styles.badgeText}>{slide.badge}</Text>
        </View>

        <View style={styles.iconStage}>
          <Ionicons name={slide.icon} size={74} color={Colors.ink} />
        </View>

        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            {currentSlide + 1} of {ONBOARDING_SLIDES.length}
          </Text>
        </View>
      </View>

      {/* Copy & CTA */}
      <View style={styles.bottomContent}>
        <HighlightText
          prefix={slide.prefix}
          highlight={slide.highlight}
          suffix={slide.suffix}
          highlightColor={slide.highlightColor}
          fontSize={30}
          align="center"
          style={{ marginBottom: 12 }}
        />

        <Text
          style={[
            styles.description,
            { fontSize: Math.round(15 * settings.textScaleMultiplier) },
          ]}
        >
          {slide.description}
        </Text>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Previous step"
            style={styles.backCircleBtn}
          >
            <Ionicons name="chevron-back" size={22} color={Colors.ink} />
          </Pressable>

          <Pressable
            onPress={handleNext}
            accessibilityRole="button"
            accessibilityLabel={isLast ? 'Get Started' : 'Next'}
            style={({ pressed }) => [
              styles.nextPillBtn,
              { opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Text style={styles.nextPillText}>
              {isLast ? 'Get Started' : 'Continue'}
            </Text>
            <View style={styles.arrowCircle}>
              <Ionicons name="arrow-forward" size={18} color={Colors.ink} />
            </View>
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
  dot: {
    height: 6,
    borderRadius: Radius.full,
  },
  activeDot: {
    width: 24,
    backgroundColor: Colors.ink,
  },
  inactiveDot: {
    width: 6,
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
  illustrationCard: {
    flex: 1,
    maxHeight: 360,
    marginVertical: 14,
    borderRadius: 30,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  decorCircle: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.28)',
    top: '20%',
  },
  badgePill: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.ink,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.ink,
  },
  iconStage: {
    width: 132,
    height: 132,
    borderRadius: Radius.xxl,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.ink,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.ink,
  },
  bottomContent: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  description: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 22,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 12,
  },
  backCircleBtn: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextPillBtn: {
    flex: 1,
    height: 56,
    backgroundColor: Colors.ink,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 24,
    paddingRight: 7,
    ...Shadows.medium,
  },
  nextPillText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  arrowCircle: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
