import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';

export default function StudentProfileScreen() {
  const { user, studentProfile, logout } = useAuth();
  const {
    settings,
    toggleSimpleInterface,
    toggleHighContrast,
    toggleReducedAnimation,
    toggleSoundEffects,
  } = useAccessibility();
  const { showSuccess, showInfo } = useToast();

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  const handleLogout = async () => {
    setLogoutModalVisible(false);
    await logout();
    router.replace('/(auth)/welcome');
  };

  const appStatus = studentProfile?.teacherApplicationStatus || 'NOT_APPLIED';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Profile & Account"
        subtitle="Personal info, sensory settings, and preferences"
        showNotificationBell
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ================= 1. PROFILE HEADER CARD ================= */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarEmoji}>{user?.avatar || '🌱'}</Text>
          </View>
          <Text
            style={[
              styles.userName,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            {user?.name || 'Alex Rivera'}
          </Text>
          <Text style={styles.userEmail}>{user?.email || 'alex.learner@lumina.app'}</Text>

          <View style={styles.badgeRow}>
            <View style={styles.pillBadge}>
              <Text style={styles.pillText}>ROLE: STUDENT</Text>
            </View>
            <View style={[styles.pillBadge, { backgroundColor: '#EAF6FF' }]}>
              <Text style={[styles.pillText, { color: Colors.blueDark }]}>
                LEVEL: {studentProfile?.learningLevel || 'INTERMEDIATE'}
              </Text>
            </View>
          </View>

          <View style={styles.statsStrip}>
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{studentProfile?.streakCount || 5}d</Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{studentProfile?.totalXP || 420}</Text>
              <Text style={styles.statLabel}>Total XP</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{studentProfile?.dailyGoalMinutes || 15}m</Text>
              <Text style={styles.statLabel}>Daily Goal</Text>
            </View>
          </View>
        </View>

        {/* ================= 2. ACCOUNT & SECURITY ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="person-circle-outline" size={22} color={Colors.blue} style={{ marginRight: 8 }} />
            <Text style={styles.sectionTitle}>Account & Security</Text>
          </View>

          <Pressable
            onPress={() => router.push('/(student)/settings/account')}
            style={styles.navRow}
          >
            <Ionicons name="key-outline" size={18} color={Colors.textPrimary} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.navLabel}>Password & Security</Text>
              <Text style={styles.navSub}>Clerk authenticated profile</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          <View style={styles.navRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={Colors.primary} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.navLabel}>Account Status</Text>
              <Text style={styles.navSub}>Active verified student</Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>ACTIVE</Text>
            </View>
          </View>
        </View>

        {/* ================= 3. SENSORY & ACCESSIBILITY ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="eye-outline" size={22} color={Colors.tealDark} style={{ marginRight: 8 }} />
            <Text style={styles.sectionTitle}>Sensory & Accessibility</Text>
          </View>

          {/* Simple Interface Mode */}
          <Pressable onPress={toggleSimpleInterface} style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Simple Interface Mode</Text>
              <Text style={styles.settingSub}>Reduces visual clutter and extra badges</Text>
            </View>
            <Ionicons
              name={settings.simpleInterface ? 'checkbox' : 'square-outline'}
              size={24}
              color={settings.simpleInterface ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* High Contrast */}
          <Pressable onPress={toggleHighContrast} style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>High Contrast Mode</Text>
              <Text style={styles.settingSub}>Sharp border lines & dark contrast text</Text>
            </View>
            <Ionicons
              name={settings.highContrast ? 'checkbox' : 'square-outline'}
              size={24}
              color={settings.highContrast ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* Reduced Animation */}
          <Pressable onPress={toggleReducedAnimation} style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Reduced Animation</Text>
              <Text style={styles.settingSub}>Calm still displays without pulsing motion</Text>
            </View>
            <Ionicons
              name={settings.reducedAnimation ? 'checkbox' : 'square-outline'}
              size={24}
              color={settings.reducedAnimation ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          {/* Sound Effects */}
          <Pressable onPress={toggleSoundEffects} style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Sound Feedback</Text>
              <Text style={styles.settingSub}>Gentle chime when answering correctly</Text>
            </View>
            <Ionicons
              name={settings.soundEffects ? 'checkbox' : 'square-outline'}
              size={24}
              color={settings.soundEffects ? Colors.primary : Colors.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(student)/settings/accessibility')}
            style={styles.moreSettingsLink}
          >
            <Text style={styles.moreSettingsText}>More Sensory & Font Settings →</Text>
          </Pressable>
        </View>

        {/* ================= 4. ACHIEVEMENTS SHORTCUT ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="trophy-outline" size={22} color="#B58300" style={{ marginRight: 8 }} />
            <Text style={styles.sectionTitle}>Achievements & Badges</Text>
          </View>
          <Text style={styles.sectionDesc}>
            View milestones and badges you have earned across subjects.
          </Text>
          <Pressable
            onPress={() => router.push('/(student)/progress')}
            style={styles.achieveLinkBtn}
          >
            <Text style={styles.achieveLinkText}>VIEW ALL IN PROGRESS TAB →</Text>
          </Pressable>
        </View>

        {/* ================= 5. TEACHER APPLICATION / STATUS ================= */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="school-outline" size={22} color={Colors.purple} style={{ marginRight: 8 }} />
            <Text style={styles.sectionTitle}>Teacher Experience</Text>
          </View>

          {appStatus === 'NOT_APPLIED' ? (
            <>
              <Text style={styles.sectionDesc}>
                Are you an educator or specialist supporting neurodivergent learners? Apply to offer 1-on-1 consultations and assign personalized learning.
              </Text>
              <PrimaryButton
                title="BECOME A TEACHER"
                onPress={() => router.push('/(student)/teacher-application')}
                variant="neutral"
                size="medium"
                style={{ marginTop: 10 }}
              />
            </>
          ) : appStatus === 'PENDING' ? (
            <View style={styles.appStatusBox}>
              <StatusBadge status="PENDING" customLabel="Application Pending Review" />
              <Text style={styles.appStatusDesc}>
                Your qualifications and availability are being reviewed by the Admin team. You will be notified once approved!
              </Text>
              <SecondaryButton
                title="View Submitted Application"
                onPress={() => router.push('/(student)/teacher-application')}
                size="small"
                style={{ marginTop: 10 }}
              />
            </View>
          ) : appStatus === 'APPROVED' ? (
            <View style={styles.appStatusBox}>
              <StatusBadge status="APPROVED" customLabel="Teacher Application Approved!" />
              <Text style={styles.appStatusDesc}>
                Congratulations! Your application has been approved by the Admin team. Continue to complete your teacher onboarding profile.
              </Text>
              <PrimaryButton
                title="CONTINUE TO TEACHER ONBOARDING"
                onPress={() => router.push('/(teacher)/onboarding')}
                variant="primary"
                size="medium"
                style={{ marginTop: 10 }}
              />
            </View>
          ) : (
            <View style={styles.appStatusBox}>
              <StatusBadge status="REJECTED" customLabel="Application Needs Revisions" />
              <Text style={styles.appStatusDesc}>
                {studentProfile?.teacherApplicationReason ||
                  'Please provide additional certification documentation for special education.'}
              </Text>
              <SecondaryButton
                title="Revise & Re-apply as Teacher"
                onPress={() => router.push('/(student)/teacher-application')}
                size="small"
                style={{ marginTop: 10 }}
              />
            </View>
          )}
        </View>

        {/* ================= 6. NOTIFICATIONS & APP SETTINGS ================= */}
        <View style={styles.sectionCard}>
          <Pressable
            onPress={() => router.push('/(student)/settings/notifications')}
            style={styles.navRow}
          >
            <Ionicons name="notifications-outline" size={20} color={Colors.textPrimary} style={{ marginRight: 12 }} />
            <Text style={styles.navLabel}>Notification Preferences</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(student)/help')}
            style={styles.navRow}
          >
            <Ionicons name="help-circle-outline" size={20} color={Colors.textPrimary} style={{ marginRight: 12 }} />
            <Text style={styles.navLabel}>Help & Support FAQ</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>
        </View>

        {/* ================= 7. LOG OUT ================= */}
        <View style={{ marginTop: 10 }}>
          <SecondaryButton
            title="Log Out"
            onPress={() => setLogoutModalVisible(true)}
            size="medium"
          />
        </View>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <ConfirmationModal
        visible={logoutModalVisible}
        title="Log out of Lumina?"
        message="Your progress is safely saved to the cloud. You can log back in anytime."
        confirmLabel="Log Out"
        cancelLabel="Stay Signed In"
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  avatarWrap: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: '#EDF8E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  avatarEmoji: {
    fontSize: 44,
  },
  userName: {
    ...Typography.title,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  userEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  pillBadge: {
    backgroundColor: '#F0F9ED',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.primaryDark,
    fontSize: 10,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  statLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.border,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    fontWeight: '800',
  },
  sectionDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  navLabel: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  navSub: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  statusPill: {
    backgroundColor: '#F0F9ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  statusPillText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.primaryDark,
    fontSize: 10,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  settingLabel: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  settingSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  moreSettingsLink: {
    paddingTop: 12,
    alignItems: 'center',
  },
  moreSettingsText: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.blueDark,
  },
  achieveLinkBtn: {
    backgroundColor: '#FFFDF0',
    borderWidth: 1.5,
    borderColor: '#FFEBA3',
    paddingVertical: 10,
    borderRadius: Radius.lg,
    alignItems: 'center',
    marginTop: 8,
  },
  achieveLinkText: {
    ...Typography.caption,
    fontWeight: '800',
    color: '#8A6200',
  },
  appStatusBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    padding: 12,
    marginTop: 4,
  },
  appStatusDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 8,
  },
});
