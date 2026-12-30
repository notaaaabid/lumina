import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useSSO } from '@clerk/expo';
import { useSignIn } from '@clerk/expo/legacy';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { HighlightText } from '../../components/common/HighlightText';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ACCOUNT_DISABLED_MESSAGE,
  isAccountDisabledClerkCode,
  parseClerkError,
} from '../../utils/clerkErrors';

WebBrowser.maybeCompleteAuthSession();

type SecondFactorStrategy = 'email_code' | 'phone_code' | 'totp' | 'backup_code';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [secondFactorCode, setSecondFactorCode] = useState('');
  const [secondFactorStrategy, setSecondFactorStrategy] = useState<SecondFactorStrategy | null>(null);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ssoSubmitting, setSsoSubmitting] = useState(false);

  const { isLoaded: isSignInLoaded, signIn, setActive } = useSignIn();
  const { startSSOFlow } = useSSO();
  const { adminBlockedMessage, clearAdminBlockedMessage } = useAuth();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    if (Platform.OS === 'android') {
      void WebBrowser.warmUpAsync().catch(() => {});
      return () => {
        void WebBrowser.coolDownAsync().catch(() => {});
      };
    }
    return undefined;
  }, []);

  const handleLogin = async () => {
    clearAdminBlockedMessage();
    setFormError(null);
    setEmailError(null);
    setPasswordError(null);

    let hasError = false;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Please enter your email address');
      hasError = true;
    } else if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setEmailError('Please enter a valid email address');
      hasError = true;
    }

    if (!password) {
      setPasswordError('Please enter your password');
      hasError = true;
    }

    if (hasError) return;

    if (!isSignInLoaded || !signIn || !setActive) {
      setFormError('Authentication is still loading. Please wait a moment and try again.');
      return;
    }

    setSubmitting(true);
    try {
      const signInAttempt = await signIn.create({
        identifier: trimmedEmail,
        password,
      });

      if (signInAttempt.status === 'complete' && signInAttempt.createdSessionId) {
        await setActive({ session: signInAttempt.createdSessionId });
        showSuccess('Welcome back! 👋');
        return;
      }

      if (
        signInAttempt.status === 'needs_second_factor' ||
        signInAttempt.status === 'needs_client_trust'
      ) {
        const factors = signInAttempt.supportedSecondFactors || [];
        const hasEmailCode = factors.some((f) => f.strategy === 'email_code');
        const hasTotp = factors.some((f) => f.strategy === 'totp');
        const hasPhoneCode = factors.some((f) => f.strategy === 'phone_code');

        if (hasEmailCode) {
          await signIn.prepareSecondFactor({ strategy: 'email_code' });
          setSecondFactorStrategy('email_code');
          setFormError(
            'A verification code was sent to your email to confirm this device. Please enter it below.'
          );
          return;
        }
        if (hasTotp) {
          setSecondFactorStrategy('totp');
          setFormError('Please enter the 6-digit code from your authenticator app.');
          return;
        }
        if (hasPhoneCode) {
          await signIn.prepareSecondFactor({ strategy: 'phone_code' });
          setSecondFactorStrategy('phone_code');
          setFormError('A verification code was sent to your phone. Please enter it below.');
          return;
        }
        setFormError('Additional verification is required on your account.');
        return;
      }

      if (signInAttempt.status === 'needs_first_factor') {
        setFormError(
          'Your account requires email verification or password reset before signing in.'
        );
        return;
      }

      setFormError('Sign-in could not be completed. Please try again.');
    } catch (err: unknown) {
      const parsed = parseClerkError(
        err,
        'Could not log in. Check your email and password and try again.'
      );
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[login] Clerk signIn error', {
          code: parsed.code || null,
          isAccountDisabled: Boolean(parsed.isAccountDisabled),
        });
      }
      const isDisabled =
        Boolean(parsed.isAccountDisabled) ||
        isAccountDisabledClerkCode(parsed.code) ||
        parsed.message === ACCOUNT_DISABLED_MESSAGE;
      setFormError(isDisabled ? ACCOUNT_DISABLED_MESSAGE : parsed.message);
      if (!isDisabled) {
        showError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySecondFactor = async () => {
    if (!isSignInLoaded || !signIn || !setActive || !secondFactorStrategy) return;
    const trimmedCode = secondFactorCode.trim();
    if (trimmedCode.length < 6) {
      setFormError('Please enter the complete verification code.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await signIn.attemptSecondFactor({
        strategy: secondFactorStrategy,
        code: trimmedCode,
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        showSuccess('Welcome back! 👋');
        return;
      }

      setFormError('Verification is still incomplete. Please double-check your code.');
    } catch (err: unknown) {
      const parsed = parseClerkError(err, 'Invalid verification code. Please try again.');
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[login] Clerk secondFactor error', { code: parsed.code || null });
      }
      const isDisabled =
        Boolean(parsed.isAccountDisabled) ||
        isAccountDisabledClerkCode(parsed.code) ||
        parsed.message === ACCOUNT_DISABLED_MESSAGE;
      setFormError(isDisabled ? ACCOUNT_DISABLED_MESSAGE : parsed.message);
      if (!isDisabled) {
        showError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    clearAdminBlockedMessage();
    setFormError(null);
    setSsoSubmitting(true);
    try {
      const { createdSessionId, setActive: setSsoActive, authSessionResult } = await startSSOFlow({
        strategy: 'oauth_google',
      });

      if (createdSessionId && setSsoActive) {
        await setSsoActive({ session: createdSessionId });
        showSuccess('Signed in with Google!');
        return;
      }

      if (authSessionResult && authSessionResult.type !== 'success') {
        if (authSessionResult.type !== 'cancel' && authSessionResult.type !== 'dismiss') {
          const msg = 'Google sign-in was interrupted. Please try again.';
          setFormError(msg);
          showError(msg);
        }
        return;
      }

      setFormError(
        'Additional setup is required to finish Google sign-in. Please try again.'
      );
    } catch (err: unknown) {
      const parsed = parseClerkError(err, 'Google authentication could not complete.');
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[login] Clerk SSO error', {
          code: parsed.code || null,
          isAccountDisabled: Boolean(parsed.isAccountDisabled),
        });
      }
      const isDisabled =
        Boolean(parsed.isAccountDisabled) ||
        isAccountDisabledClerkCode(parsed.code) ||
        parsed.message === ACCOUNT_DISABLED_MESSAGE;
      setFormError(isDisabled ? ACCOUNT_DISABLED_MESSAGE : parsed.message);
      if (!isDisabled) {
        showError(parsed.message);
      }
    } finally {
      setSsoSubmitting(false);
    }
  };

  const activeAlert = adminBlockedMessage || formError;
  const isCalmDisabledAlert = activeAlert === ACCOUNT_DISABLED_MESSAGE;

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
          {/* Top Back Bar */}
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backCircle}
            >
              <Ionicons name="chevron-back" size={22} color={Colors.ink} />
            </Pressable>
          </View>

          {/* Header */}
          <View style={styles.headerArea}>
            <View style={styles.brandIconCircle}>
              <Ionicons name="sparkles" size={28} color={Colors.ink} />
            </View>
            <HighlightText
              prefix="Welcome "
              highlight="back"
              highlightColor={Colors.lavender}
              fontSize={30}
              align="center"
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.subtitle}>Sign in to continue learning at your pace</Text>
          </View>

          {/* Form Fields */}
          <View style={styles.formCard}>
            {activeAlert ? (
              <View
                style={isCalmDisabledAlert ? styles.calmAlertBox : styles.alertBox}
                accessibilityLiveRegion="polite"
              >
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={isCalmDisabledAlert ? Colors.ink : Colors.redDark}
                  style={{ marginRight: 8, marginTop: 1 }}
                />
                <Text style={isCalmDisabledAlert ? styles.calmAlertText : styles.alertText}>
                  {activeAlert}
                </Text>
              </View>
            ) : null}

            {secondFactorStrategy ? (
              <>
                <Input
                  label="Verification Code"
                  placeholder="Enter 6-digit code"
                  keyboardType="number-pad"
                  maxLength={6}
                  leadingIcon="shield-checkmark-outline"
                  value={secondFactorCode}
                  onChangeText={(t) => {
                    setSecondFactorCode(t);
                    if (formError) setFormError(null);
                  }}
                />
                <PrimaryButton
                  title="Verify & Sign In"
                  onPress={handleVerifySecondFactor}
                  loading={submitting}
                  disabled={submitting}
                  size="large"
                  trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                  style={{ marginTop: 4 }}
                />
                <Pressable
                  onPress={() => {
                    setSecondFactorStrategy(null);
                    setSecondFactorCode('');
                    setFormError(null);
                  }}
                  style={styles.cancelTwoFactor}
                >
                  <Text style={styles.forgotText}>Use a different account</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Input
                  label="Email Address"
                  placeholder="e.g. alex@example.com"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  autoCapitalize="none"
                  autoCorrect={false}
                  leadingIcon="mail-outline"
                  value={email}
                  onChangeText={(t) => {
                    setEmail(t);
                    if (emailError) setEmailError(null);
                    if (formError) setFormError(null);
                  }}
                  error={emailError}
                />

                <Input
                  label="Password"
                  placeholder="Enter your password"
                  isPassword
                  autoComplete="password"
                  textContentType="password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  leadingIcon="lock-closed-outline"
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (passwordError) setPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  error={passwordError}
                />

                <View style={styles.forgotRow}>
                  <Pressable
                    onPress={() => router.push('/(auth)/forgot-password')}
                    accessibilityRole="button"
                    accessibilityLabel="Forgot password"
                  >
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </Pressable>
                </View>

                <PrimaryButton
                  title="Log In"
                  onPress={handleLogin}
                  loading={submitting}
                  disabled={submitting || ssoSubmitting}
                  size="large"
                  trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                  style={{ marginTop: 4 }}
                />

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or</Text>
                  <View style={styles.dividerLine} />
                </View>

                <SecondaryButton
                  title="Continue with Google"
                  onPress={handleGoogleSignIn}
                  loading={ssoSubmitting}
                  disabled={submitting || ssoSubmitting}
                  icon={<Ionicons name="logo-google" size={18} color="#EA4335" />}
                  size="medium"
                />
              </>
            )}
          </View>

          {/* Footer Register Prompt */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Pressable
              onPress={() => router.push('/(auth)/signup')}
              accessibilityRole="button"
              accessibilityLabel="Create account"
            >
              <Text style={styles.signupLink}>Create account</Text>
            </Pressable>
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
    paddingVertical: 14,
    alignItems: 'center',
  },
  topRow: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  headerArea: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandIconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.xl,
    backgroundColor: Colors.butter,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    ...Shadows.subtle,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  formCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
    marginBottom: 18,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.redLight,
    borderWidth: 1,
    borderColor: Colors.red,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  alertText: {
    ...Typography.caption,
    color: Colors.redDark,
    flex: 1,
    lineHeight: 19,
  },
  calmAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.lavenderLight,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  calmAlertText: {
    ...Typography.caption,
    color: Colors.ink,
    flex: 1,
    lineHeight: 19,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  cancelTwoFactor: {
    alignItems: 'center',
    marginTop: 14,
  },
  forgotText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.divider,
  },
  dividerText: {
    ...Typography.small,
    color: Colors.textMuted,
    marginHorizontal: 12,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  footerText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  signupLink: {
    ...Typography.body,
    color: Colors.lavenderDark,
    fontWeight: '800',
  },
});
