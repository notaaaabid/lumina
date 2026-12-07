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
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const { login, isLoading } = useAuth();
  const { showSuccess, showError } = useToast();
  const { settings } = useAccessibility();

  const handleLogin = async () => {
    let hasError = false;
    setEmailError(null);
    setPasswordError(null);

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
    } else if (password.length < 6) {
      setPasswordError('Password should be at least 6 characters');
      hasError = true;
    }

    if (hasError) return;

    try {
      const session = await login(trimmedEmail, password);
      showSuccess(`Welcome back, ${session.user.name}! 👋`);

      if (session.user.role === 'TEACHER') {
        router.replace('/(teacher)/dashboard');
      } else {
        router.replace('/(student)/home');
      }
    } catch {
      showError('Could not log in. Check your email & password.');
    }
  };

  const handleProviderLogin = async () => {
    try {
      // Social login simulation (Google/Apple via Clerk)
      const session = await login('alex.learner@lumina.app', 'password123');
      showSuccess(`Signed in as ${session.user.name}!`);
      router.replace('/(student)/home');
    } catch {
      showError('Authentication could not complete.');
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
              Welcome back
            </Text>
            <Text style={styles.subtitle}>Sign in to continue learning at your pace</Text>
          </View>

          {/* Form Fields */}
          <View style={styles.formCard}>
            <Input
              label="Email Address"
              placeholder="e.g. alex@lumina.app"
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
              label="Password"
              placeholder="Enter your password"
              isPassword
              leadingIcon="lock-closed-outline"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                if (passwordError) setPasswordError(null);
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
              title="LOG IN"
              onPress={handleLogin}
              loading={isLoading}
              size="large"
              style={{ marginTop: 8 }}
            />

            {/* Quick Demo Fill Helper */}
            <Pressable
              onPress={() => {
                setEmail('alex.learner@lumina.app');
                setPassword('peaceful123');
              }}
              style={styles.demoFill}
            >
              <Text style={styles.demoFillText}>🌱 Fill sample student details</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <SecondaryButton
              title="Continue with Google"
              onPress={handleProviderLogin}
              icon={<Ionicons name="logo-google" size={18} color="#EA4335" />}
              size="medium"
            />
          </View>

          {/* Footer Register Prompt */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don't have an account? </Text>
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
  },
  headerArea: {
    alignItems: 'center',
    marginBottom: 24,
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
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  forgotText: {
    ...Typography.caption,
    color: Colors.blue,
    fontWeight: '700',
  },
  demoFill: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  demoFillText: {
    ...Typography.small,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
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
  signupLink: {
    ...Typography.body,
    color: Colors.primaryDark,
    fontWeight: '800',
  },
});
