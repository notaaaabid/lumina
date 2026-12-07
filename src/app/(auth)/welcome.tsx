import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function WelcomeScreen() {
  const { settings } = useAccessibility();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.contentWrap}>
        {/* Lumina Brand Logo & Mascot illustration badge */}
        <View style={styles.logoCard}>
          <Image
            source={require('../../../assets/images/luminatrans.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>

        <Text
          style={[
            styles.headline,
            { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
          ]}
        >
          Learning made personal.
        </Text>

        <Text style={styles.description}>
          Learn at your own pace with personalized activities, AI-powered support, and helpful teachers.
        </Text>

        {/* Feature Pills */}
        <View style={styles.featureRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>🌿 Sensory-Friendly</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>✨ AI Companion</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>👩‍🏫 Real Teachers</Text>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <PrimaryButton
          title="GET STARTED"
          onPress={() => router.push('/(auth)/onboarding')}
          size="large"
          style={{ marginBottom: 12 }}
        />
        <SecondaryButton
          title="I ALREADY HAVE AN ACCOUNT"
          onPress={() => router.push('/(auth)/login')}
          size="large"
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
    paddingVertical: 20,
  },
  contentWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCard: {
    width: 200,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  headline: {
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
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: '#F0F9ED',
    borderWidth: 1.5,
    borderColor: '#D3F1C4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  pillText: {
    ...Typography.small,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  buttonContainer: {
    width: '100%',
    paddingBottom: 10,
  },
});
