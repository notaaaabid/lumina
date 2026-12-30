import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { SyncStatusChip } from '../../../components/common/SyncStatusChip';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useOffline } from '../../../context/OfflineContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import {
  getEffectiveStreakCount,
  learningService,
} from '../../../services/learning/learningService';
import {
  assignmentService,
  isAssignmentVerifiedCompleted,
} from '../../../services/assignments/assignmentService';
import { Achievement, StudentAssignment } from '../../../types';

export default function StudentProfileScreen() {
  const { user, studentProfile, refreshSessionFromBackend, logout } = useAuth();
  const isOnline = useIsOnline();
  const { status: offlineStatus } = useOffline();
  const {
    settings,
    toggleSoundEffects,
    toggleHapticFeedback,
  } = useAccessibility();

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [unlockedAchievements, setUnlockedAchievements] = useState<Achievement[]>([]);
  const [verifiedAssignments, setVerifiedAssignments] = useState<StudentAssignment[]>([]);

  const loadSummary = useCallback(async () => {
    if (!user?.id) return;
    const [achs, asgs] = await Promise.all([
      learningService.getAchievements(user.id),
      assignmentService.getAssignments(user.id),
    ]);
    setUnlockedAchievements(achs.filter((a) => a.unlocked));
    setVerifiedAssignments(asgs.filter((a) => isAssignmentVerifiedCompleted(a)));
  }, [user?.id]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useFocusEffect(
    useCallback(() => {
      refreshSessionFromBackend().catch(() => {});
      loadSummary();
    }, [loadSummary, refreshSessionFromBackend])
  );

  const handleLogout = async () => {
    setLogoutModalVisible(false);
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Profile & Account"
        subtitle="Personal info, sensory settings, and preferences"
        showNotificationBell
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Profile Header Card */}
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
            {user?.name || 'Learner'}
          </Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>

          <View style={styles.badgeRow}>
            <View style={[styles.pillBadge, { backgroundColor: Colors.lavenderLight }]}>
              <Text style={[styles.pillText, { color: Colors.lavenderDark }]}>ROLE: STUDENT</Text>
            </View>
            <View style={[styles.pillBadge, { backgroundColor: Colors.butterLight }]}>
              <Text style={[styles.pillText, { color: Colors.butterDark }]}>
                LEVEL: {studentProfile?.learningLevel || 'INTERMEDIATE'}
              </Text>
            </View>
          </View>

          {!isOnline || offlineStatus.failedPermanentCount > 0 ? (
            <View style={{ marginTop: 10 }}>
              <SyncStatusChip showFailedRetry />
            </View>
          ) : null}

          <View style={styles.statsStrip}>
            <View style={styles.statCol}>
              <Text style={styles.statVal}>
                {getEffectiveStreakCount(
                  studentProfile?.streakCount ?? 0,
                  studentProfile?.lastActivityDate,
                  studentProfile?.timezone
                )}
                d
              </Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{studentProfile?.totalXP ?? 0}</Text>
              <Text style={styles.statLabel}>Total XP</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{studentProfile?.dailyGoalMinutes ?? 15}m</Text>
              <Text style={styles.statLabel}>Daily Goal</Text>
            </View>
          </View>
        </View>

        {/* 2. Current Learning Level (moved from Learning Plan) */}
        <View style={styles.assessmentCard}>
          <View style={styles.assessmentHeader}>
            <View style={styles.assessIconCircle}>
              <Ionicons name="ribbon-outline" size={20} color={Colors.lavenderDark} />
            </View>
            <Text style={styles.assessmentTitle}>Current Learning Level</Text>
          </View>
          <Text style={styles.assessmentDesc}>
            Your active path is set at{' '}
            <Text style={{ fontWeight: '800', color: Colors.lavenderDark }}>
              {studentProfile?.learningLevel || 'BEGINNER'}
            </Text>
            {studentProfile?.onboardingAssessmentResult
              ? ` (Assessment Score: ${studentProfile.onboardingAssessmentResult.overallScore}%).`
              : '.'}
          </Text>
        </View>

        {/* 3. Completed & Verified Activities (strictly the 4 boxes) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionIconCircle, { backgroundColor: Colors.butterLight }]}>
              <Ionicons name="trophy-outline" size={18} color={Colors.butterDark} />
            </View>
            <Text style={styles.sectionTitle}>Completed & Verified Activities</Text>
          </View>

          <View style={styles.summaryGrid}>
            <View style={[styles.summaryMetricBox, { backgroundColor: Colors.lavenderLight }]}>
              <Text style={styles.summaryMetricVal}>{(studentProfile?.totalXP ?? 0).toLocaleString()}</Text>
              <Text style={styles.summaryMetricLabel}>Total XP</Text>
            </View>
            <View style={[styles.summaryMetricBox, { backgroundColor: Colors.skyLight }]}>
              <Text style={styles.summaryMetricVal}>
                {studentProfile?.completedAssessmentsCount ??
                  (studentProfile?.onboardingAssessmentCompleted ? 1 : 0)}
              </Text>
              <Text style={styles.summaryMetricLabel}>Completed Tests</Text>
            </View>
            <View style={[styles.summaryMetricBox, { backgroundColor: Colors.mintLight }]}>
              <Text style={styles.summaryMetricVal}>{verifiedAssignments.length}</Text>
              <Text style={styles.summaryMetricLabel}>Verified Tasks</Text>
            </View>
            <View style={[styles.summaryMetricBox, { backgroundColor: Colors.butterLight }]}>
              <Text style={styles.summaryMetricVal}>{unlockedAchievements.length}</Text>
              <Text style={styles.summaryMetricLabel}>Achievements</Text>
            </View>
          </View>
        </View>

        {/* 4. Account & Security */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionIconCircle, { backgroundColor: Colors.skyLight }]}>
              <Ionicons name="person-outline" size={18} color={Colors.skyDark} />
            </View>
            <Text style={styles.sectionTitle}>Account & Security</Text>
          </View>

          <Pressable
            onPress={() => router.push('/(student)/settings/account')}
            style={styles.navRow}
          >
            <Ionicons name="key-outline" size={18} color={Colors.ink} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.navLabel}>Password & Security</Text>
              <Text style={styles.navSub}>Clerk authenticated profile</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          <View style={[styles.navRow, { borderBottomWidth: 0 }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={Colors.mintDark} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.navLabel}>Account Status</Text>
              <Text style={styles.navSub}>Active verified student</Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>ACTIVE</Text>
            </View>
          </View>
        </View>

        {/* 3. Sensory Toggles */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionIconCircle, { backgroundColor: Colors.mintLight }]}>
              <Ionicons name="volume-medium-outline" size={18} color={Colors.mintDark} />
            </View>
            <Text style={styles.sectionTitle}>Sensory Toggles</Text>
          </View>

          <Pressable
            onPress={toggleSoundEffects}
            accessibilityRole="switch"
            accessibilityLabel="Sound Effects & Chimes"
            accessibilityState={{ checked: settings.soundEnabled }}
            style={styles.settingRow}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.settingLabel}>Sound Effects & Chimes</Text>
              <Text style={styles.settingSub}>
                Plays gentle sounds for correct answers, achievements and learning milestones.
              </Text>
            </View>
            <Ionicons
              name={settings.soundEnabled ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={settings.soundEnabled ? Colors.ink : Colors.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={toggleHapticFeedback}
            accessibilityRole="switch"
            accessibilityLabel="Haptic Feedback"
            accessibilityState={{ checked: settings.hapticsEnabled }}
            style={styles.settingRow}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.settingLabel}>Haptic Feedback</Text>
              <Text style={styles.settingSub}>
                Provides gentle vibrations for learning interactions and achievements.
              </Text>
            </View>
            <Ionicons
              name={settings.hapticsEnabled ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={settings.hapticsEnabled ? Colors.ink : Colors.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(student)/settings/accessibility')}
            style={styles.moreSettingsLink}
          >
            <Text style={styles.moreSettingsText}>More Sensory & Font Settings →</Text>
          </Pressable>
        </View>

        {/* 6. Notifications & App Settings */}
        <View style={styles.sectionCard}>
          <Pressable
            onPress={() => router.push('/(student)/settings/notifications')}
            style={styles.navRow}
          >
            <Ionicons name="notifications-outline" size={20} color={Colors.ink} style={{ marginRight: 12 }} />
            <Text style={[styles.navLabel, { flex: 1 }]}>Notification Preferences</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(student)/help')}
            style={[styles.navRow, { borderBottomWidth: 0 }]}
          >
            <Ionicons name="help-circle-outline" size={20} color={Colors.ink} style={{ marginRight: 12 }} />
            <Text style={[styles.navLabel, { flex: 1 }]}>Help & Support FAQ</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>
        </View>

        {/* 7. Log Out */}
        <View style={{ marginTop: 6 }}>
          <SecondaryButton
            title="Log Out"
            onPress={() => setLogoutModalVisible(true)}
            size="medium"
          />
        </View>
      </ScrollView>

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
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  avatarWrap: {
    width: 78,
    height: 78,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.lavender,
  },
  avatarEmoji: {
    fontSize: 40,
  },
  userName: {
    ...Typography.title,
    color: Colors.ink,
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
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    ...Typography.small,
    fontWeight: '800',
    fontSize: 10,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.ink,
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
    backgroundColor: Colors.divider,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  sectionIconCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    color: Colors.ink,
  },
  navSub: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  statusPill: {
    backgroundColor: Colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  statusPillText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.mintDark,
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
    color: Colors.ink,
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
    color: Colors.lavenderDark,
  },
  assessmentCard: {
    backgroundColor: Colors.lavenderSoft,
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.lavenderLight,
    marginBottom: 14,
  },
  assessmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  assessIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    fontWeight: '800',
  },
  assessmentDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryMetricBox: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radius.lg,
    padding: 12,
  },
  summaryMetricVal: {
    ...Typography.title,
    color: Colors.ink,
  },
  summaryMetricLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
