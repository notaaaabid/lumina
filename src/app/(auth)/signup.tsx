import React, { useState } from 'react';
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
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const { signup, isLoading } = useAuth();
  const { showSuccess, showError } = useToast();
  const { settings } = useAccessibility();

  const handleSignup = async () => {
    let hasError = false;
    setNameError(null);
    setEmailError(null);
    setPasswordError(null);
    setConfirmError(null);

    if (!name.trim()) {
      setNameError('Please enter your name');
      hasError = true;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Please enter your email address');
      hasError = true;
    } else if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setEmailError('Please enter a valid email address');
      hasError = true;
    }

    if (!password) {
      setPasswordError('Please create a password');
      hasError = true;
    } else if (password.length < 6) {
      setPasswordError('Password should be at least 6 characters');
      hasError = true;
    }

    if (password !== confirmPassword) {
      setConfirmError('Passwords do not match');
      hasError = true;
    }

    if (hasError) return;

    try {
      await signup(name, trimmedEmail, password);
      showSuccess('Verification code sent!', 'Check your inbox for a 6-digit code.');
      router.push({
        pathname: '/(auth)/verify-email',
        params: { email: trimmedEmail },
      });
    } catch {
      showError('Registration could not be completed.');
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
          {/* Header */}
          <View style={styles.headerArea}>
            <View style={styles.brandIconCircle}>
              <Ionicons name="sparkles" size={32} color={Colors.primary} />
            </View>
            <Text
              style={[
                styles.title,
                { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Start Your Journey
            </Text>
            <Text style={styles.subtitle}>
              Create your student profile and learn at your own pace
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <Input
              label="Your Full Name"
              placeholder="e.g. Alex Rivera"
              leadingIcon="person-outline"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (nameError) setNameError(null);
              }}
              error={nameError}
            />

            <Input
              label="Email Address"
              placeholder="e.g. alex@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leadingIcon="mail-outline"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (emailError) setEmailError(null);
              }}
              error={emailError}
            />

            <Input
              label="Create Password"
              placeholder="At least 6 characters"
              isPassword
              leadingIcon="lock-closed-outline"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
            />

            <Input
              label="Confirm Password"
              placeholder="Re-enter password"
              isPassword
              leadingIcon="shield-checkmark-outline"
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(t);
                if (confirmError) setConfirmError(null);
              }}
              error={confirmError}
            />

            {/* Role Notice */}
            <View style={styles.roleNotice}>
              <Ionicons name="information-circle" size={18} color={Colors.tealDark} style={{ marginRight: 8 }} />
              <Text style={styles.roleNoticeText}>
                Every new Lumina account starts with student learning privileges.
              </Text>
            </View>

            <PrimaryButton
              title="CREATE STUDENT ACCOUNT"
              onPress={handleSignup}
              loading={isLoading}
              size="large"
              style={{ marginTop: 12 }}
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
  },
  headerArea: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandIconCircle: {
    width: 68,
    height: 68,
    borderRadius: Radius.xl,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...Shadows.subtle,
  },
  title: {
    ...Typography.display,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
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
    borderRadius: Radius.xl,
    padding: 22,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
    marginBottom: 20,
  },
  roleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    padding: 10,
    borderRadius: Radius.md,
    marginTop: 4,
    marginBottom: 10,
  },
  roleNoticeText: {
    ...Typography.caption,
    color: Colors.tealDark,
    flex: 1,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  footerText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  loginLink: {
    ...Typography.body,
    color: Colors.primaryDark,
    fontWeight: '800',
  },
});
