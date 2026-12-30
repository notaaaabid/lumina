import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useIsOnline } from '../../hooks/useIsOnline';
import { teacherService } from '../../services/teachers/teacherService';
import { SubjectId } from '../../types';

const SUBJECT_CHOICES: { id: SubjectId; label: string }[] = [
  { id: 'math', label: 'Mathematics' },
  { id: 'english', label: 'English' },
  { id: 'general', label: 'General Knowledge' },
  { id: 'lifeskills', label: 'Life Skills' },
];

export default function TeacherProfileScreen() {
  const { user, teacherProfile, logout, updateUserProfile } = useAuth();
  const userId = user?.id;
  const { showSuccess, showError } = useToast();
  const isOnline = useIsOnline();

  const [name, setName] = useState(user?.name || '');
  const [qualifications, setQualifications] = useState(
    teacherProfile?.qualifications?.join(', ') || ''
  );
  const [experienceYears, setExperienceYears] = useState(
    teacherProfile?.experienceYears ? String(teacherProfile.experienceYears) : '0'
  );
  const [bio, setBio] = useState(teacherProfile?.bio || '');
  const [specializations, setSpecializations] = useState<SubjectId[]>(
    teacherProfile?.subjects?.length ? teacherProfile.subjects : ['math']
  );

  const [saving, setSaving] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  const loadRemoteProfile = useCallback(async () => {
    if (!userId || !isOnline) return;
    try {
      const profile = await teacherService.getTeacherById(userId);
      if (profile) {
        if (profile.name) setName(profile.name);
        if (profile.about !== undefined) setBio(profile.about || '');
        if (profile.qualifications !== undefined) {
          setQualifications(profile.qualifications || '');
        }
        if (typeof profile.experienceYears === 'number') {
          setExperienceYears(String(profile.experienceYears));
        }
        if (profile.subjects.length > 0) {
          setSpecializations(profile.subjects);
        }
      }
    } catch {
      // Keep local fields if offline/transient
    }
  }, [userId, isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadRemoteProfile();
    }, [loadRemoteProfile])
  );

  const toggleSubject = (subId: SubjectId) => {
    setSpecializations((prev) => {
      if (prev.includes(subId)) {
        return prev.length > 1 ? prev.filter((x) => x !== subId) : prev;
      }
      return [...prev, subId];
    });
  };

  const handleSave = async () => {
    if (!isOnline) {
      showError('Updating your profile needs an internet connection.');
      return;
    }

    const parsedExp = parseInt(experienceYears.trim(), 10);
    if (Number.isNaN(parsedExp) || parsedExp < 0 || parsedExp > 80) {
      showError('Years of experience must be between 0 and 80.');
      return;
    }

    setSaving(true);
    try {
      if (name.trim() && name.trim() !== user?.name) {
        const nameRes = await updateUserProfile({ name: name.trim() });
        if (!nameRes.success) {
          showError(nameRes.error || 'Could not update display name.');
          setSaving(false);
          return;
        }
      }

      const profileRes = await teacherService.updateMyProfile({
        bio: bio.trim() || null,
        specializations,
        qualifications: qualifications.trim() || null,
        experienceYears: parsedExp,
      });

      if (!profileRes.success) {
        showError(profileRes.error || 'Could not save teacher profile.');
        setSaving(false);
        return;
      }

      showSuccess('Teacher profile updated!', 'Changes are saved and visible to students.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLogoutModalVisible(false);
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Teacher Profile"
        subtitle="Credentials & Public Discovery Info"
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isOnline ? (
          <OfflineNoticeBar
            message="Saving profile changes requires an internet connection."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        <View style={styles.card}>
          <View style={styles.avatarWrap}>
            <Text style={{ fontSize: 44 }}>👩‍🏫</Text>
          </View>
          <Text style={styles.nameText}>{name || 'Educator'}</Text>
          <Text style={styles.roleTag}>ROLE: VERIFIED TEACHER</Text>

          <Input
            label="Full Name"
            value={name}
            onChangeText={setName}
            containerStyle={{ marginTop: 14 }}
          />

          <Input
            label="Qualifications"
            placeholder="e.g. M.Ed. Special Education, BCBA"
            value={qualifications}
            onChangeText={setQualifications}
          />

          <Input
            label="Years of Experience"
            keyboardType="number-pad"
            value={experienceYears}
            onChangeText={setExperienceYears}
          />

          <Text style={styles.subjectsLabel}>SPECIALIZATIONS</Text>
          <View style={styles.subjectsRow}>
            {SUBJECT_CHOICES.map((sub) => {
              const selected = specializations.includes(sub.id);
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => toggleSubject(sub.id)}
                  style={[styles.subPill, selected && styles.subPillActive]}
                >
                  <Ionicons
                    name={selected ? 'checkmark' : 'add'}
                    size={14}
                    color={selected ? '#FFFFFF' : Colors.ink}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.subText, selected && { color: '#FFFFFF', fontWeight: '800' }]}>
                    {sub.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Biography"
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={3}
            style={{ height: 80, textAlignVertical: 'top' }}
            containerStyle={{ marginTop: 8 }}
          />

          <PrimaryButton
            title="SAVE PROFILE CHANGES"
            onPress={() => void handleSave()}
            loading={saving}
            disabled={!isOnline || saving}
            size="large"
            style={{ marginTop: 10 }}
          />
        </View>

        <View style={{ marginTop: 10 }}>
          <SecondaryButton
            title="Log Out of Teacher Account"
            onPress={() => setLogoutModalVisible(true)}
            size="medium"
          />
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={logoutModalVisible}
        title="Log out of Lumina?"
        message="Your teaching availability and student records are preserved safely."
        confirmLabel="Log Out"
        cancelLabel="Stay Logged In"
        confirmVariant="red"
        icon="log-out-outline"
        iconColor={Colors.red}
        onConfirm={handleLogout}
        onCancel={() => setLogoutModalVisible(false)}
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
    paddingBottom: 32,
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
  avatarWrap: {
    width: 78,
    height: 78,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    borderWidth: 2,
    borderColor: Colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  nameText: {
    ...Typography.title,
    color: Colors.ink,
    textAlign: 'center',
  },
  roleTag: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
  subjectsLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 8,
    marginTop: 6,
  },
  subjectsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  subPillActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  subText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '600',
  },
});
