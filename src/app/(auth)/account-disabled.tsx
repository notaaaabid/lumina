import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { ACCOUNT_DISABLED_MESSAGE } from '../../utils/clerkErrors';

export default function AccountDisabledScreen() {
  const { clearAccountDisabled } = useAuth();
  const { settings } = useAccessibility();

  const handleBackToWelcome = () => {
    clearAccountDisabled();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name="pause-circle-outline" size={38} color={Colors.ink} />
        </View>

        <Text
          style={[
            styles.title,
            { fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier) },
          ]}
        >
          Account Inactive
        </Text>

        <Text
          style={[
            styles.message,
            { fontSize: Math.round(Typography.bodyLarge.fontSize * settings.textScaleMultiplier) },
          ]}
          accessibilityLiveRegion="polite"
        >
          {ACCOUNT_DISABLED_MESSAGE}
        </Text>

        <PrimaryButton
          title="Back to Welcome"
          onPress={handleBackToWelcome}
          size="large"
          style={styles.button}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    ...Typography.title,
    color: Colors.ink,
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 28,
  },
  button: {
    width: '100%',
  },
});
