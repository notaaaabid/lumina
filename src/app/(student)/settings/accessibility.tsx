import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { useAccessibility } from '../../../context/AccessibilityContext';

export default function AccessibilitySettingsScreen() {
  const {
    settings,
    setTextSize,
    toggleSimpleInterface,
    toggleHighContrast,
    toggleReducedAnimation,
    toggleSoundEffects,
    updateSettings,
  } = useAccessibility();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Sensory & Display"
        subtitle="Designed for neurodiversity & calm learning"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Real-time Preview Box */}
        <View style={styles.previewBox}>
          <Text style={styles.previewTag}>REAL-TIME TEXT PREVIEW</Text>
          <Text
            style={[
              styles.previewHeadline,
              { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Learn at your own pace.
          </Text>
          <Text
            style={[
              styles.previewBody,
              { fontSize: Typography.body.fontSize * settings.textScaleMultiplier },
            ]}
          >
            This is how lesson questions and teacher notes will appear across the app.
          </Text>
        </View>

        {/* Text Size Scale Selection */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Reading Text Size</Text>
          <Text style={styles.cardDesc}>
            Adjust font dimensions for maximum readability without layout distortion.
          </Text>

          <View style={styles.sizeOptionsRow}>
            {(['STANDARD', 'LARGE', 'EXTRA_LARGE'] as const).map((size) => {
              const isSelected = settings.textSize === size;
              return (
                <Pressable
                  key={size}
                  onPress={() => setTextSize(size)}
                  style={[styles.sizeBtn, isSelected && styles.sizeBtnActive]}
                >
                  <Text
                    style={[
                      styles.sizeBtnText,
                      isSelected && { color: Colors.primaryDark, fontWeight: '800' },
                    ]}
                  >
                    {size === 'STANDARD' ? 'Standard' : size === 'LARGE' ? 'Large' : 'Extra Lg'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sensory Toggles */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sensory Toggles</Text>

          {/* Simple Interface Mode */}
          <Pressable onPress={toggleSimpleInterface} style={styles.row}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Simple Interface Mode</Text>
              <Text style={styles.rowDesc}>
                Reduces visual clutter, hides decorative badges, and expands spacing for focus.
              </Text>
            </View>
            <Ionicons
              name={settings.simpleInterface ? 'checkbox' : 'square-outline'}
              size={26}
              color={settings.simpleInterface ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* High Contrast */}
          <Pressable onPress={toggleHighContrast} style={styles.row}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>High Contrast Elements</Text>
              <Text style={styles.rowDesc}>
                Uses stark high-contrast borders and deep text tones.
              </Text>
            </View>
            <Ionicons
              name={settings.highContrast ? 'checkbox' : 'square-outline'}
              size={26}
              color={settings.highContrast ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* Reduced Animation */}
          <Pressable onPress={toggleReducedAnimation} style={styles.row}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Reduced Animation</Text>
              <Text style={styles.rowDesc}>
                Turns off pulsing rings and screen movement to reduce visual strain.
              </Text>
            </View>
            <Ionicons
              name={settings.reducedAnimation ? 'checkbox' : 'square-outline'}
              size={26}
              color={settings.reducedAnimation ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* Sound Effects */}
          <Pressable onPress={toggleSoundEffects} style={styles.row}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Sound Effects & Chimes</Text>
              <Text style={styles.rowDesc}>
                Plays gentle auditory chime when completing questions.
              </Text>
            </View>
            <Ionicons
              name={settings.soundEffects ? 'checkbox' : 'square-outline'}
              size={26}
              color={settings.soundEffects ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* Audio Instructions Autoplay */}
          <Pressable
            onPress={() =>
              updateSettings({
                audioInstructionsAutoplay: !settings.audioInstructionsAutoplay,
              })
            }
            style={[styles.row, { borderBottomWidth: 0 }]}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Auto-Read Questions Aloud</Text>
              <Text style={styles.rowDesc}>
                Automatically speaks question instructions when entering a lesson.
              </Text>
            </View>
            <Ionicons
              name={settings.audioInstructionsAutoplay ? 'checkbox' : 'square-outline'}
              size={26}
              color={settings.audioInstructionsAutoplay ? Colors.primary : Colors.textMuted}
            />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  previewBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 2,
    borderColor: Colors.primary,
    marginBottom: 16,
    ...Shadows.subtle,
  },
  previewTag: {
    ...Typography.small,
    color: Colors.primaryDark,
    fontWeight: '800',
    fontSize: 10,
    marginBottom: 8,
  },
  previewHeadline: {
    ...Typography.heading,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  previewBody: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  cardDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 14,
    lineHeight: 18,
  },
  sizeOptionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sizeBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  sizeBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  sizeBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  rowLabel: {
    ...Typography.body,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  rowDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
});
