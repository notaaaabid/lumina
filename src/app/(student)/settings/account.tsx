import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useUser } from '@clerk/expo';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';

export default function AccountSettingsScreen() {
  const { user: clerkUser } = useUser();
  const {
    user,
    updateUserProfile,
    updatePassword,
    refreshSessionFromBackend,
    deleteAccount,
    logout,
  } = useAuth();
  const { showSuccess, showError } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [syncedName, setSyncedName] = useState(user?.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Always reflect latest authenticated user info without an effect loop
  if (user?.name !== undefined && user.name !== syncedName) {
    setSyncedName(user.name);
    setName(user.name);
  }

  useFocusEffect(
    useCallback(() => {
      refreshSessionFromBackend().catch(() => {});
    }, [refreshSessionFromBackend])
  );

  const handleSaveProfile = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter your full name');
      return;
    }

    setNameError(null);
    setIsSaving(true);
    const res = await updateUserProfile({ name: trimmed });
    setIsSaving(false);

    if (!res.success) {
      setName(user?.name || '');
      showError('Update Failed', res.error || 'Could not save your name. Please try again.');
      return;
    }

    showSuccess('Account updated!', 'Your updated name is now active everywhere.');
  };

  const handleUpdatePassword = async () => {
    setPasswordError(null);
    if (clerkUser?.passwordEnabled && !currentPassword) {
      setPasswordError('Please enter your current password');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    setIsUpdatingPassword(true);
    const res = await updatePassword({
      ...(clerkUser?.passwordEnabled ? { currentPassword } : {}),
      newPassword,
    });
    setIsUpdatingPassword(false);

    if (!res.success) {
      setPasswordError(res.error || 'Could not update password.');
      showError('Password Update Failed', res.error || 'Could not update password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowPasswordForm(false);
    showSuccess('Password updated!', 'Your account password has been changed safely.');
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/welcome');
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    const res = await deleteAccount();
    setIsDeleting(false);

    if (!res.success) {
      setDeleteModalVisible(false);
      showError('Delete Failed', res.error || 'Could not delete your account. Please try again.');
      return;
    }

    setDeleteModalVisible(false);
    showSuccess('Account Deleted', 'Your account and local learning data have been removed.');
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Account & Security" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Personal Information</Text>

          <Input
            label="Full Name"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (nameError) setNameError(null);
            }}
            error={nameError}
            leadingIcon="person-outline"
          />

          <Input
            label="Email Address"
            value={user?.email || ''}
            editable={false}
            leadingIcon="mail-outline"
            style={{ color: Colors.textMuted }}
          />

          <PrimaryButton
            title="SAVE CHANGES"
            onPress={handleSaveProfile}
            loading={isSaving}
            disabled={isSaving}
            size="medium"
            style={{ marginTop: 8 }}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Password & Security</Text>
          <Text style={styles.cardDesc}>
            Keep your account secure with regular updates, or sign out of this device.
          </Text>

          {!showPasswordForm ? (
            <SecondaryButton
              title={clerkUser?.passwordEnabled ? 'Change Password' : 'Set a Password'}
              onPress={() => setShowPasswordForm(true)}
              size="medium"
            />
          ) : (
            <View style={{ marginTop: 4 }}>
              {clerkUser?.passwordEnabled ? (
                <Input
                  label="Current Password"
                  placeholder="Enter current password"
                  isPassword
                  leadingIcon="lock-closed-outline"
                  value={currentPassword}
                  onChangeText={(t) => {
                    setCurrentPassword(t);
                    if (passwordError) setPasswordError(null);
                  }}
                />
              ) : null}

              <Input
                label="New Password"
                placeholder="At least 8 characters"
                isPassword
                leadingIcon="key-outline"
                value={newPassword}
                onChangeText={(t) => {
                  setNewPassword(t);
                  if (passwordError) setPasswordError(null);
                }}
              />

              <Input
                label="Confirm New Password"
                placeholder="Re-enter new password"
                isPassword
                leadingIcon="shield-checkmark-outline"
                value={confirmNewPassword}
                onChangeText={(t) => {
                  setConfirmNewPassword(t);
                  if (passwordError) setPasswordError(null);
                }}
                error={passwordError}
              />

              <PrimaryButton
                title="Update Password"
                onPress={handleUpdatePassword}
                loading={isUpdatingPassword}
                disabled={isUpdatingPassword}
                size="medium"
                style={{ marginTop: 4 }}
              />
              <SecondaryButton
                title="Cancel"
                onPress={() => {
                  setShowPasswordForm(false);
                  setPasswordError(null);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                }}
                size="small"
                style={{ marginTop: 8 }}
              />
            </View>
          )}

          <SecondaryButton
            title="Log Out"
            onPress={handleLogout}
            size="medium"
            style={{ marginTop: 10 }}
          />
        </View>

        <View style={[styles.card, { borderColor: Colors.redLight }]}>
          <Text style={[styles.cardTitle, { color: Colors.redDark }]}>Danger Zone</Text>
          <Text style={styles.cardDesc}>
            Permanently delete your Lumina account and associated learning milestones. This action cannot be undone.
          </Text>

          <SecondaryButton
            title="Delete Account"
            onPress={() => setDeleteModalVisible(true)}
            size="medium"
            color={Colors.red}
          />
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={deleteModalVisible}
        title="Delete your Lumina account?"
        message="Your account and all streaks, badges, and learning history on this device will be permanently erased. Are you sure you wish to continue?"
        confirmLabel="Yes, Delete Account"
        cancelLabel="Keep My Account"
        confirmVariant="red"
        icon="warning-outline"
        iconColor={Colors.red}
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 8,
  },
  cardDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
});
