import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';

export default function AccountSettingsScreen() {
  const { user, deleteAccount } = useAuth();
  const { showSuccess, showError } = useToast();

  const [name, setName] = useState(user?.name || 'Alex Rivera');
  const [email] = useState(user?.email || 'alex.learner@lumina.app');
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSaveProfile = () => {
    showSuccess('Account updated!', 'Your profile information has been saved.');
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    await deleteAccount();
    setIsDeleting(false);
    setDeleteModalVisible(false);
    showSuccess('Account Deleted', 'Your data has been removed safely.');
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
            onChangeText={setName}
            leadingIcon="person-outline"
          />

          <Input
            label="Email Address"
            value={email}
            editable={false}
            leadingIcon="mail-outline"
            style={{ color: Colors.textMuted }}
          />

          <PrimaryButton
            title="SAVE CHANGES"
            onPress={handleSaveProfile}
            size="medium"
            style={{ marginTop: 8 }}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Password & Security</Text>
          <Text style={styles.cardDesc}>
            Keep your account secure with regular updates.
          </Text>
          <SecondaryButton
            title="Change Password"
            onPress={() => router.push('/(auth)/forgot-password')}
            size="medium"
          />
        </View>

        {/* Delete Account (Section 63) */}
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

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={deleteModalVisible}
        title="Delete your Lumina account?"
        message="All your streaks, badges, and learning history will be permanently erased. Are you sure you wish to continue?"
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  cardDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
});
