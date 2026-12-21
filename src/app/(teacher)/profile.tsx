import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function TeacherProfileScreen() {
  const { user, teacherProfile, logout } = useAuth();
  const { showSuccess } = useToast();

  const [name, setName] = useState(user?.name || 'Sarah Jenkins, M.Ed.');
  const [bio, setBio] = useState(teacherProfile?.bio || 'Passionate special educator with 9+ years experience supporting autistic learners.');
  const [specialization, setSpecialization] = useState(teacherProfile?.specialization || 'ASD Structured Learning & Visual Math');
  const [teachingStyle, setTeachingStyle] = useState(teacherProfile?.teachingStyle || 'Gentle, visual, patient, step-by-step with zero pressure');

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  const handleSave = () => {
    showSuccess('Teacher profile updated!', 'Changes reflect in student discovery.');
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
        {/* Profile Card */}
        <View style={styles.card}>
          <View style={styles.avatarWrap}>
            <Text style={{ fontSize: 44 }}>👩‍🏫</Text>
          </View>
          <Text style={styles.nameText}>{name}</Text>
          <Text style={styles.roleTag}>ROLE: VERIFIED TEACHER</Text>

          <Input
            label="Full Name & Title"
            value={name}
            onChangeText={setName}
            containerStyle={{ marginTop: 14 }}
          />

          <Input
            label="Specialization"
            value={specialization}
            onChangeText={setSpecialization}
          />

          <Input
            label="Teaching Approach & Style"
            value={teachingStyle}
            onChangeText={setTeachingStyle}
          />

          <Input
            label="Biography"
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={3}
            style={{ height: 80, textAlignVertical: 'top' }}
          />

          <PrimaryButton
            title="SAVE PROFILE CHANGES"
            onPress={handleSave}
            size="large"
            style={{ marginTop: 10 }}
          />
        </View>

        {/* Logout */}
        <View style={{ marginTop: 10 }}>
          <SecondaryButton
            title="Log Out of Teacher Account"
            onPress={() => setLogoutModalVisible(true)}
            size="medium"
          />
        </View>
      </ScrollView>

      {/* Logout Modal */}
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
  switchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  cardDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
