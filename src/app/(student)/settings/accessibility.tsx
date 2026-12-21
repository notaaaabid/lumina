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
    toggleSoundEffects,
    toggleHapticFeedback,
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

        {/* Text Size Scale & Reading Audio Selection */}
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
                      isSelected && { color: '#FFFFFF', fontWeight: '800' },
                    ]}
                  >
                    {size === 'STANDARD' ? 'Standard' : size === 'LARGE' ? 'Large' : 'Extra Lg'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() =>
              updateSettings({
                audioInstructionsAutoplay: !settings.audioInstructionsAutoplay,
              })
            }
            accessibilityRole="switch"
            accessibilityState={{ checked: settings.audioInstructionsAutoplay }}
            style={[styles.row, { borderBottomWidth: 0, marginTop: 14, paddingBottom: 2 }]}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Auto-Read Questions Aloud</Text>
              <Text style={styles.rowDesc}>
                Automatically speaks question instructions when entering a lesson.
              </Text>
            </View>
            <Ionicons
              name={settings.audioInstructionsAutoplay ? 'checkmark-circle' : 'ellipse-outline'}
              size={25}
              color={settings.audioInstructionsAutoplay ? Colors.ink : Colors.textMuted}
            />
          </Pressable>
        </View>

        {/* Sensory Toggles */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sensory Toggles</Text>

          {/* Sound Effects & Chimes */}
          <Pressable
            onPress={toggleSoundEffects}
            accessibilityRole="switch"
            accessibilityLabel="Sound Effects & Chimes"
            accessibilityState={{ checked: settings.soundEnabled }}
            style={styles.row}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Sound Effects & Chimes</Text>
              <Text style={styles.rowDesc}>
                Plays gentle sounds for correct answers, achievements and learning milestones.
              </Text>
            </View>
            <Ionicons
              name={settings.soundEnabled ? 'checkmark-circle' : 'ellipse-outline'}
              size={25}
              color={settings.soundEnabled ? Colors.ink : Colors.textMuted}
            />
          </Pressable>

          {/* Haptic Feedback */}
          <Pressable
            onPress={toggleHapticFeedback}
            accessibilityRole="switch"
            accessibilityLabel="Haptic Feedback"
            accessibilityState={{ checked: settings.hapticsEnabled }}
            style={[styles.row, { borderBottomWidth: 0 }]}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.rowLabel}>Haptic Feedback</Text>
              <Text style={styles.rowDesc}>
                Provides gentle vibrations for learning interactions and achievements.
              </Text>
            </View>
            <Ionicons
              name={settings.hapticsEnabled ? 'checkmark-circle' : 'ellipse-outline'}
              size={25}
              color={settings.hapticsEnabled ? Colors.ink : Colors.textMuted}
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
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  previewBox: {
    backgroundColor: Colors.lavenderLight,
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    marginBottom: 16,
    ...Shadows.card,
  },
  previewTag: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontWeight: '800',
    fontSize: 10,
    marginBottom: 8,
  },
  previewHeadline: {
    ...Typography.heading,
    color: Colors.ink,
    marginBottom: 6,
  },
  previewBody: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    borderRadius: Radius.full,
    paddingVertical: 12,
    alignItems: 'center',
  },
  sizeBtnActive: {
    borderColor: Colors.ink,
    backgroundColor: Colors.ink,
  },
  sizeBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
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
    color: Colors.ink,
  },
  rowDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
});
