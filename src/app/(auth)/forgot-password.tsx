import React, { useState } from 'react';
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSignIn } from '@clerk/expo/legacy';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { HighlightText } from '../../components/common/HighlightText';
import { useToast } from '../../context/ToastContext';
import { parseClerkError } from '../../utils/clerkErrors';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const { isLoaded, signIn } = useSignIn();
  const { showSuccess, showError } = useToast();

  const handleSend = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setError('Please enter a valid email address');
      return;
    }

    if (!isLoaded || !signIn) {
      setError('Authentication is still loading. Please try again in a moment.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: trimmedEmail,
      });
      setSent(true);
      showSuccess('Reset code sent!', 'Check your inbox for your 6-digit password reset code.');
    } catch (err: unknown) {
      const parsed = parseClerkError(err, 'Could not send reset code. Please check your email.');
      setError(parsed.message);
      showError(parsed.message);
    } finally {
      setLoading(false);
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
              <Ionicons name="key-outline" size={38} color={Colors.ink} />
            </View>

            <HighlightText
              prefix="Password "
              highlight="Recovery"
              highlightColor={Colors.butter}
              fontSize={28}
              align="center"
              style={{ marginBottom: 8 }}
            />

            <Text style={styles.subtitle}>
              Enter your registered email and we will send a 6-digit code to reset your password calmly.
            </Text>

            {!sent ? (
              <View style={styles.card}>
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
                    if (error) setError(null);
                  }}
                  error={error}
                />

                <PrimaryButton
                  title="Send Reset Code"
                  onPress={handleSend}
                  loading={loading}
                  disabled={loading}
                  size="large"
                  trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                  style={{ marginTop: 8 }}
                />
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.sentBox}>
                  <View style={styles.sentIcon}>
                    <Ionicons name="checkmark" size={26} color={Colors.ink} />
                  </View>
                  <Text style={styles.sentTitle}>Reset Code Sent!</Text>
                  <Text style={styles.sentDesc}>
                    We sent a 6-digit reset code to{' '}
                    <Text style={{ fontWeight: '700', color: Colors.ink }}>{email.trim()}</Text>.
                  </Text>
                </View>

                <PrimaryButton
                  title="Enter Code & New Password"
                  onPress={() =>
                    router.push({
                      pathname: '/(auth)/reset-password',
                      params: { email: email.trim() },
                    })
                  }
                  size="large"
                  trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                  style={{ marginTop: 14 }}
                />
              </View>
            )}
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
    paddingHorizontal: 20,
    paddingVertical: 16,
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
    backgroundColor: Colors.butter,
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
  sentBox: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  sentIcon: {
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: Colors.mint,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginTop: 10,
  },
  sentDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 22,
  },
});
