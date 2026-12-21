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
import { useSignUp } from '@clerk/expo/legacy';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { HighlightText } from '../../components/common/HighlightText';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { mapAuthClerkError, resolvePostAuthRoute } from '../../utils/authValidation';

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyEmailScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { isLoaded, signUp, setActive } = useSignUp();
  const { role, studentProfile, teacherProfile } = useAuth();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleVerify = async () => {
    setErrorMessage(null);
    const trimmedCode = code.trim();
    if (trimmedCode.length < 6) {
      setErrorMessage('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    if (!isLoaded || !signUp || !setActive) {
      setErrorMessage('Verification session is not ready. Please go back and sign up again.');
      return;
    }

    setLoading(true);
    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code: trimmedCode,
      });

      if (completeSignUp.status === 'complete' && completeSignUp.createdSessionId) {
        await setActive({ session: completeSignUp.createdSessionId });
        showSuccess('Email verified!', 'Welcome to Lumina.');
        router.replace(
          resolvePostAuthRoute({
            role,
            hasTeacherProfile: Boolean(teacherProfile),
            onboardingAssessmentCompleted: studentProfile?.onboardingAssessmentCompleted ?? false,
          })
        );
        return;
      }

      if (completeSignUp.missingFields && completeSignUp.missingFields.length > 0) {
        const missingList = completeSignUp.missingFields.join(', ');
        setErrorMessage(
          `Clerk sign-up requires additional fields (${missingList}). Please turn off extra required fields in the Clerk dashboard.`
        );
        return;
      }

      setErrorMessage(
        'Additional sign-up steps are required. Please check all required fields and try again.'
      );
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err, 'Could not verify the code. Please try again.');
      if (mapped.isSessionExists) {
        router.replace(
          resolvePostAuthRoute({
            role,
            hasTeacherProfile: Boolean(teacherProfile),
            onboardingAssessmentCompleted: studentProfile?.onboardingAssessmentCompleted,
          })
        );
        return;
      }
      setErrorMessage(mapped.message);
      showError(mapped.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldownSeconds > 0) return;
    setErrorMessage(null);
    if (!isLoaded || !signUp) {
      setErrorMessage('Verification session is not ready. Please go back and try again.');
      return;
    }

    setResending(true);
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      showSuccess('Code resent!', 'A fresh 6-digit code was sent to your inbox.');
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err, 'Could not resend the verification code.');
      if (mapped.isSessionExists) {
        router.replace(
          resolvePostAuthRoute({
            role,
            hasTeacherProfile: Boolean(teacherProfile),
            onboardingAssessmentCompleted: studentProfile?.onboardingAssessmentCompleted,
          })
        );
        return;
      }
      setErrorMessage(mapped.message);
      showError(mapped.message);
    } finally {
      setResending(false);
    }
  };

  const resendDisabled = resending || cooldownSeconds > 0;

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
          <View style={styles.contentWrap}>
            <View style={styles.iconCircle}>
              <Ionicons name="mail-unread-outline" size={40} color={Colors.ink} />
            </View>

            <HighlightText
              prefix="Check your "
              highlight="email"
              highlightColor={Colors.sky}
              fontSize={28}
              align="center"
              style={{ marginBottom: 8 }}
            />

            <Text style={styles.description}>
              We sent a 6-digit verification code to:{'\n'}
              <Text style={styles.emailHighlight}>
                {email || signUp?.emailAddress || 'your email address'}
              </Text>
            </Text>

            {/* Code Input */}
            <View style={styles.inputCard}>
              <Input
                label="Enter 6-Digit Verification Code"
                placeholder="e.g. 123456"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                value={code}
                onChangeText={(t) => {
                  setCode(t);
                  if (errorMessage) setErrorMessage(null);
                }}
                error={errorMessage}
                style={styles.codeInput}
              />

              <PrimaryButton
                title="Verify & Continue"
                onPress={handleVerify}
                loading={loading}
                disabled={loading}
                size="large"
                trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                style={{ marginTop: 8 }}
              />

              <View style={styles.resendRow}>
                <Text style={styles.resendPrompt}>Didn&apos;t receive the code? </Text>
                <Pressable
                  onPress={handleResend}
                  disabled={resendDisabled}
                  accessibilityRole="button"
                  accessibilityLabel="Resend code"
                >
                  <Text style={[styles.resendLink, resendDisabled && styles.resendLinkDisabled]}>
                    {resending
                      ? 'Sending...'
                      : cooldownSeconds > 0
                      ? `Resend in ${cooldownSeconds}s`
                      : 'Resend'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.bottomBar}>
            <SecondaryButton
              title="Change Email Address"
              onPress={() => router.back()}
              size="medium"
            />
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
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  contentWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 82,
    height: 82,
    borderRadius: Radius.xxl,
    backgroundColor: Colors.sky,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    ...Shadows.subtle,
  },
  description: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  emailHighlight: {
    fontWeight: '800',
    color: Colors.ink,
  },
  inputCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  codeInput: {
    letterSpacing: 4,
    fontWeight: '800',
    textAlign: 'center',
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  resendPrompt: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  resendLink: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '800',
  },
  resendLinkDisabled: {
    color: Colors.textMuted,
  },
  bottomBar: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    paddingTop: 16,
    paddingBottom: 10,
  },
});
