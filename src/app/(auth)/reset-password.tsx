import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useToast } from '../../context/ToastContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function ResetPasswordScreen() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { showSuccess } = useToast();
  const { settings } = useAccessibility();

  const handleReset = () => {
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      showSuccess('Password reset successfully!', 'You can now log in with your new password.');
      router.replace('/(auth)/login');
    }, 700);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.contentWrap}>
        <View style={styles.iconCircle}>
          <Ionicons name="lock-open-outline" size={44} color={Colors.primary} />
        </View>

        <Text
          style={[
            styles.title,
            { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
          ]}
        >
          Create New Password
        </Text>

        <Text style={styles.subtitle}>
          Choose a safe, memorable password for your Lumina profile.
        </Text>

        <View style={styles.card}>
          <Input
            label="New Password"
            placeholder="At least 6 characters"
            isPassword
            leadingIcon="lock-closed-outline"
            value={newPassword}
            onChangeText={(t) => {
              setNewPassword(t);
              if (error) setError(null);
            }}
          />

          <Input
            label="Confirm New Password"
            placeholder="Re-enter new password"
            isPassword
            leadingIcon="shield-checkmark-outline"
            value={confirmPassword}
            onChangeText={(t) => {
              setConfirmPassword(t);
              if (error) setError(null);
            }}
            error={error}
          />

          <PrimaryButton
            title="RESET PASSWORD"
            onPress={handleReset}
            loading={loading}
            size="large"
            style={{ marginTop: 8 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  contentWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: Radius.xl,
    backgroundColor: '#E5F9D3',
    borderWidth: 2,
    borderColor: '#C2F39C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    ...Shadows.subtle,
  },
  title: {
    ...Typography.display,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: 28,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 22,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
});
