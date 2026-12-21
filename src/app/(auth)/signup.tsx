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
import { useSignUp } from '@clerk/expo/legacy';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { HighlightText } from '../../components/common/HighlightText';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  validateSignUpForm,
  mapAuthClerkError,
  resolvePostAuthRoute,
} from '../../utils/authValidation';

WebBrowser.maybeCompleteAuthSession();

export default function SignupScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ssoSubmitting, setSsoSubmitting] = useState(false);

  const { isLoaded, signUp, setActive } = useSignUp();
  const { startSSOFlow } = useSSO();
  const { role, studentProfile, teacherProfile } = useAuth();
  const { showSuccess, showError } = useToast();

  const clearAllErrors = () => {
    setEmailError(null);
    setPasswordError(null);
    setConfirmError(null);
    setFormError(null);
  };

  useEffect(() => {
    if (Platform.OS === 'android') {
      void WebBrowser.warmUpAsync().catch(() => {});
      return () => {
        void WebBrowser.coolDownAsync().catch(() => {});
      };
    }
    return undefined;
  }, []);

  const handleSignup = async () => {
    clearAllErrors();

    const validationError = validateSignUpForm(email, password, confirmPassword);
    if (validationError) {
      if (validationError.field === 'email') {
        setEmailError(validationError.message);
      } else if (validationError.field === 'password') {
        setPasswordError(validationError.message);
      } else {
        setConfirmError(validationError.message);
      }
      return;
    }

    if (!isLoaded || !signUp || !setActive) {
      setFormError('Registration is still loading. Please try again in a moment.');
      return;
    }

    const trimmedEmail = email.trim();
    setSubmitting(true);
    try {
      const signUpAttempt = await signUp.create({
        emailAddress: trimmedEmail,
        password,
      });

      if (signUpAttempt.status === 'complete' && signUpAttempt.createdSessionId) {
        await setActive({ session: signUpAttempt.createdSessionId });
        showSuccess('Account created!', 'Welcome to Lumina.');
        router.replace(
          resolvePostAuthRoute({
            role,
            hasTeacherProfile: Boolean(teacherProfile),
            onboardingAssessmentCompleted: studentProfile?.onboardingAssessmentCompleted ?? false,
          })
        );
        return;
      }

      if (signUpAttempt.missingFields && signUpAttempt.missingFields.length > 0) {
        const missingList = signUpAttempt.missingFields.join(', ');
        const msg = `Clerk sign-up requires additional fields (${missingList}). Please turn off extra required fields in the Clerk dashboard.`;
        setFormError(msg);
        showError(msg);
        return;
      }

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      showSuccess('Verification code sent!', 'Check your inbox for a 6-digit code.');
      router.push({
        pathname: '/(auth)/verify-email',
        params: { email: trimmedEmail },
      });
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err);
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
      setFormError(mapped.message);
      showError(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    clearAllErrors();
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
          const msg = 'Google sign-up was interrupted. Please try again.';
          setFormError(msg);
          showError(msg);
        }
        return;
      }

      setFormError(
        'Additional setup is required to finish Google sign-up. Please try again.'
      );
    } catch (err: unknown) {
      const mapped = mapAuthClerkError(err, 'Google authentication could not complete.');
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
      setFormError(mapped.message);
      showError(mapped.message);
    } finally {
      setSsoSubmitting(false);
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
          {/* Top Back */}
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
              prefix="Start Your "
              highlight="Journey"
              highlightColor={Colors.mint}
              fontSize={30}
              align="center"
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.subtitle}>
              Create your student profile and learn at your own pace
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {formError ? (
              <View style={styles.alertBox} accessibilityLiveRegion="polite">
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={Colors.redDark}
                  style={{ marginRight: 8, marginTop: 1 }}
                />
                <Text style={styles.alertText}>{formError}</Text>
              </View>
            ) : null}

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
                clearAllErrors();
              }}
              error={emailError}
            />

            <Input
              label="Create Password"
              placeholder="At least 8 characters"
              isPassword
              autoComplete="new-password"
              textContentType="newPassword"
              autoCapitalize="none"
              autoCorrect={false}
              leadingIcon="lock-closed-outline"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                clearAllErrors();
              }}
              error={passwordError}
            />

            <Input
              label="Confirm Password"
              placeholder="Re-enter password"
              isPassword
              autoComplete="new-password"
              textContentType="newPassword"
              autoCapitalize="none"
              autoCorrect={false}
              leadingIcon="shield-checkmark-outline"
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(t);
                clearAllErrors();
              }}
              error={confirmError}
            />

            {/* Role Notice */}
            <View style={styles.roleNotice}>
              <Ionicons name="information-circle" size={18} color={Colors.lavenderDark} style={{ marginRight: 8 }} />
              <Text style={styles.roleNoticeText}>
                Every new Lumina account starts with student learning privileges.
              </Text>
            </View>

            <PrimaryButton
              title="Create Student Account"
              onPress={handleSignup}
              loading={submitting}
              disabled={submitting || ssoSubmitting}
              size="large"
              trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
              style={{ marginTop: 10 }}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <SecondaryButton
              title="Continue with Google"
              onPress={handleGoogleSignUp}
              loading={ssoSubmitting}
              disabled={submitting || ssoSubmitting}
              icon={<Ionicons name="logo-google" size={18} color="#EA4335" />}
              size="medium"
            />
          </View>

          {/* Footer Login Prompt */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              accessibilityRole="button"
              accessibilityLabel="Log in"
            >
              <Text style={styles.loginLink}>Log in</Text>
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
    marginBottom: 18,
  },
  brandIconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.xl,
    backgroundColor: Colors.lavender,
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
    maxWidth: 320,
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
  roleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    padding: 12,
    borderRadius: Radius.md,
    marginTop: 4,
    marginBottom: 10,
  },
  roleNoticeText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    flex: 1,
    lineHeight: 18,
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
  loginLink: {
    ...Typography.body,
    color: Colors.lavenderDark,
    fontWeight: '800',
  },
});
