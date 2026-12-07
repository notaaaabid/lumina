import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useToast } from '../../context/ToastContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export default function VerifyEmailScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { showSuccess, showError } = useToast();
  const { settings } = useAccessibility();

  const handleVerify = async () => {
    if (code.length < 4) {
      showError('Please enter the verification code sent to your email.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      showSuccess('Email verified!', 'Now let’s personalize your learning settings.');
      router.replace('/(auth)/student-setup');
    }, 700);
  };

  const handleResend = () => {
    setResending(true);
    setTimeout(() => {
      setResending(false);
      showSuccess('Code resent!', 'A fresh 6-digit code was sent to your inbox.');
    }, 600);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.contentWrap}>
        <View style={styles.iconCircle}>
          <Ionicons name="mail-unread-outline" size={48} color={Colors.blue} />
        </View>

        <Text
          style={[
            styles.title,
            { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
          ]}
        >
          Check your email
        </Text>

        <Text style={styles.description}>
          We sent a verification code to:{'\n'}
          <Text style={styles.emailHighlight}>{email || 'your email address'}</Text>
        </Text>

        {/* Code Input */}
        <View style={styles.inputCard}>
          <Input
            label="Enter Verification Code"
            placeholder="e.g. 123456"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={setCode}
            style={styles.codeInput}
          />

          <PrimaryButton
            title="VERIFY & CONTINUE"
            onPress={handleVerify}
            loading={loading}
            size="large"
            style={{ marginTop: 8 }}
          />

          {/* Resend Action */}
          <View style={styles.resendRow}>
            <Text style={styles.resendPrompt}>Didn't receive the code? </Text>
            <Pressable
              onPress={handleResend}
              disabled={resending}
              accessibilityRole="button"
              accessibilityLabel="Resend code"
            >
              <Text style={styles.resendLink}>
                {resending ? 'Sending...' : 'Resend'}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  contentWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: Radius.full,
    backgroundColor: Colors.blueLight,
    borderWidth: 2,
    borderColor: '#CCE7FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    ...Shadows.subtle,
  },
  title: {
    ...Typography.display,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 10,
  },
  description: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 28,
  },
  emailHighlight: {
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  inputCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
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
    color: Colors.blue,
    fontWeight: '800',
  },
  bottomBar: {
    width: '100%',
    paddingBottom: 10,
  },
});
