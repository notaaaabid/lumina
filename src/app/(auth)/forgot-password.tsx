import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useToast } from '../../context/ToastContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const { showSuccess } = useToast();
  const { settings } = useAccessibility();

  const handleSend = () => {
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSent(true);
      showSuccess('Reset instructions sent!', 'Check your inbox to create a new password.');
    }, 600);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Back Button */}
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
      </Pressable>

      <View style={styles.contentWrap}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={44} color={Colors.yellowDark} />
        </View>

        <Text
          style={[
            styles.title,
            { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
          ]}
        >
          Password Recovery
        </Text>

        <Text style={styles.subtitle}>
          Enter your registered email and we will send a calm, simple link to reset your password.
        </Text>

        {!sent ? (
          <View style={styles.card}>
            <Input
              label="Email Address"
              placeholder="e.g. alex@lumina.app"
              keyboardType="email-address"
              autoCapitalize="none"
              leadingIcon="mail-outline"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (error) setError(null);
              }}
              error={error}
            />

            <PrimaryButton
              title="SEND RECOVERY LINK"
              onPress={handleSend}
              loading={loading}
              size="large"
              style={{ marginTop: 8 }}
            />
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.sentBox}>
              <Ionicons name="checkmark-circle" size={36} color={Colors.primary} />
              <Text style={styles.sentTitle}>Email Sent!</Text>
              <Text style={styles.sentDesc}>
                We sent reset instructions to <Text style={{ fontWeight: '700' }}>{email}</Text>.
              </Text>
            </View>

            <PrimaryButton
              title="ENTER NEW PASSWORD"
              onPress={() => router.push('/(auth)/reset-password')}
              size="large"
              style={{ marginTop: 14 }}
            />
          </View>
        )}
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
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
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
    backgroundColor: '#FFF8D9',
    borderWidth: 2,
    borderColor: '#FFEBA3',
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
  sentBox: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  sentTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
    marginTop: 8,
  },
  sentDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 22,
  },
});
