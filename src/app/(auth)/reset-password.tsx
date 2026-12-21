import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSignIn } from '@clerk/expo/legacy';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { HighlightText } from '../../components/common/HighlightText';
import { useToast } from '../../context/ToastContext';
import { validatePasswordCreation, mapAuthClerkError } from '../../utils/authValidation';

const RESEND_COOLDOWN_SECONDS = 30;

export default function ResetPasswordScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const { isLoaded, signIn, setActive } = useSignIn();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleReset = async () => {
    setError(null);

    const trimmedCode = code.trim();
    if (trimmedCode.length < 6) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    const passwordValidation = validatePasswordCreation(newPassword, confirmPassword);
    if (passwordValidation) {
      setError(passwordValidation.message);
      return;
    }

    if (!isLoaded || !signIn || !setActive) {
      setError('Password reset session is not ready. Please restart the reset flow.');
      return;
    }

    setLoading(true);
    try {
      const result = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code: trimmedCode,
        password: newPassword,
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        showSuccess('Password reset successfully!', 'Welcome back to Lumina.');
        return;
      }

      if (result.status === 'needs_second_factor') {
        showSuccess(
          'Password updated!',
          'Please sign in and complete two-step verification.'
        );
        router.replace('/(auth)/login');
        return;
      }

      setError('Password reset could not be completed. Please try again.');
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err, 'Could not reset password. Please check your code.');
      setError(mapped.message);
      showError(mapped.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email || resending || cooldownSeconds > 0 || !isLoaded || !signIn) return;
    setResending(true);
    setError(null);
    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: email,
      });
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      showSuccess('Reset code resent!', 'Check your inbox for a fresh 6-digit code.');
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err, 'Could not resend reset code.');
      setError(mapped.message);
      showError(mapped.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backBtn}
            >
              <Ionicons name="chevron-back" size={22} color={Colors.ink} />
            </Pressable>
          </View>

          <View style={styles.contentWrap}>
            <View style={styles.iconCircle}>
              <Ionicons name="lock-open-outline" size={38} color={Colors.ink} />
            </View>

            <HighlightText
              prefix="Create New "
              highlight="Password"
              highlightColor={Colors.mint}
              fontSize={28}
              align="center"
              style={{ marginBottom: 8 }}
            />

            <Text style={styles.subtitle}>
              Enter the 6-digit code from your email and choose a safe new password.
            </Text>

            <View style={styles.card}>
              <Input
                label="6-Digit Reset Code"
                placeholder="e.g. 123456"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                leadingIcon="mail-outline"
                value={code}
                onChangeText={(t) => {
                  setCode(t);
                  if (error) setError(null);
                }}
              />

              <Input
                label="New Password"
                placeholder="At least 8 characters"
                isPassword
                autoComplete="new-password"
                textContentType="newPassword"
                autoCapitalize="none"
                autoCorrect={false}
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
                autoComplete="new-password"
                textContentType="newPassword"
                autoCapitalize="none"
                autoCorrect={false}
                leadingIcon="shield-checkmark-outline"
                value={confirmPassword}
                onChangeText={(t) => {
                  setConfirmPassword(t);
                  if (error) setError(null);
                }}
                error={error}
              />

              <PrimaryButton
                title="Reset Password"
                onPress={handleReset}
                loading={loading}
                disabled={loading}
                size="large"
                trailingIcon={<Ionicons name="checkmark" size={18} color="#FFFFFF" />}
                style={{ marginTop: 8 }}
              />

              {email ? (
                <Pressable
                  onPress={handleResendCode}
                  disabled={resending || cooldownSeconds > 0}
                  style={styles.resendRow}
                >
                  <Text
                    style={[
                      styles.resendText,
                      (resending || cooldownSeconds > 0) && { color: Colors.textMuted },
                    ]}
                  >
                    {resending
                      ? 'Sending fresh code...'
                      : cooldownSeconds > 0
                      ? `Resend reset code in ${cooldownSeconds}s`
                      : 'Resend reset code'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexGrow: 1,
  },
  topRow: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  contentWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: Radius.xl,
    backgroundColor: Colors.mint,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    ...Shadows.subtle,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 14,
  },
  resendText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '700',
  },
});
