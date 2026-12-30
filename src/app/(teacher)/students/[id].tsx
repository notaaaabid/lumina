import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { teacherService, TeacherStudentDetail } from '../../../services/teachers/teacherService';
import { SubjectId } from '../../../types';

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

export default function TeacherStudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const studentId = id || '';
  const isOnline = useIsOnline();

  const [detail, setDetail] = useState<TeacherStudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!studentId || !isOnline) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const res = await teacherService.getMyStudentDetail(studentId);
      setDetail(res);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load student details.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [studentId, isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadDetail();
    }, [loadDetail])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDetail();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Student Profile" showBack />
        <View style={styles.centerLoading}>
          <Text style={styles.loadingText}>Loading student progress...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!isOnline) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Student Profile" showBack />
        <View style={{ padding: 20 }}>
          <OfflineNoticeBar
            message="Viewing student progress requires an internet connection."
            style={{ marginBottom: 16 }}
          />
          <SecondaryButton
            title="Return to Roster"
            onPress={() => router.replace('/(teacher)/students')}
            size="medium"
          />
        </View>
      </SafeAreaView>
    );
  }

  if (errorMsg || !detail) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Student Profile" showBack />
        <View style={styles.unauthWrap}>
          <View style={styles.lockCircle}>
            <Ionicons name="lock-closed" size={44} color={Colors.red} />
          </View>
          <Text style={styles.unauthTitle}>Access Unavailable</Text>
          <Text style={styles.unauthDesc}>
            {errorMsg || 'This student record could not be loaded.'}
          </Text>
          <PrimaryButton
            title="RETURN TO STUDENT ROSTER"
            onPress={() => router.replace('/(teacher)/students')}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 20 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { student, perSubjectProgress, recentAttemptsSummary } = detail;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Student Profile" subtitle="Persisted Learning Summary" showBack />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Student Summary Card */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatarWrap}>
              <Text style={{ fontSize: 32 }}>🌱</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{student.name}</Text>
              <Text style={styles.subText}>
                Level: {student.learningLevel} • Daily Goal: {student.dailyGoalMinutes} min
              </Text>
              <View style={styles.pillRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{student.totalXp} Total XP</Text>
                </View>
                <View style={[styles.pill, { backgroundColor: Colors.skyLight }]}>
                  <Text style={[styles.pillText, { color: Colors.skyDark }]}>
                    {student.onboardingAssessmentCompleted ? 'Assessed' : 'Onboarding Pending'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {student.goals.length > 0 ? (
            <View style={styles.goalsBox}>
              <Text style={styles.goalsTitle}>LEARNING GOALS</Text>
              <Text style={styles.goalsText}>{student.goals.join(' • ')}</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <PrimaryButton
              title="ASSIGN TASK"
              onPress={() =>
                router.push(`/(teacher)/assignments/create?studentId=${student.id}` as any)
              }
              size="small"
              style={{ flex: 1, marginRight: 8 }}
            />
            <SecondaryButton
              title="Message"
              onPress={() => router.push(`/(teacher)/messaging/${student.id}` as any)}
              size="small"
              style={{ width: 110 }}
            />
          </View>
        </View>

        {/* Per-Subject Progress */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Subject Progress</Text>
          {perSubjectProgress.length === 0 ? (
            <EmptyState
              title="No lesson activity yet"
              message="Completed and in-progress lessons will appear here."
            />
          ) : (
            perSubjectProgress.map((item) => (
              <View key={item.subjectId} style={styles.progressItem}>
                <View style={styles.progressLabelRow}>
                  <Text style={styles.progressName}>
                    {SUBJECT_NAMES[item.subjectId] || item.subjectId}
                  </Text>
                  <Text style={styles.progressVal}>
                    {item.completedCount} done • {item.inProgressCount} in progress
                    {item.avgScorePercent !== null ? ` • Avg ${item.avgScorePercent}%` : ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Recent Practice Accuracy & Weak Topics */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Activity Summary</Text>
          {recentAttemptsSummary.totalAttempts === 0 ? (
            <Text style={styles.subText}>No practice activity attempts recorded yet.</Text>
          ) : (
            <>
              <View style={styles.metricsStrip}>
                <View style={styles.metricMini}>
                  <Text style={styles.metricMiniVal}>{recentAttemptsSummary.totalAttempts}</Text>
                  <Text style={styles.metricMiniLabel}>Attempts</Text>
                </View>
                <View style={styles.metricMini}>
                  <Text style={styles.metricMiniVal}>{recentAttemptsSummary.accuracyPercent}%</Text>
                  <Text style={styles.metricMiniLabel}>Accuracy</Text>
                </View>
                <View style={styles.metricMini}>
                  <Text style={styles.metricMiniVal}>
                    {recentAttemptsSummary.firstTryAccuracyPercent}%
                  </Text>
                  <Text style={styles.metricMiniLabel}>First-Try</Text>
                </View>
              </View>

              {recentAttemptsSummary.weakTopics.length > 0 ? (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.goalsTitle}>TOPICS TO SUPPORT</Text>
                  {recentAttemptsSummary.weakTopics.map((wt) => (
                    <View key={wt.topic} style={styles.weakTopicRow}>
                      <Text style={styles.weakTopicName}>{wt.topic}</Text>
                      <Text style={styles.weakTopicMeta}>
                        {wt.firstTryAccuracyPercent}% first-try ({wt.attemptsCount} attempts)
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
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
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  unauthWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  lockCircle: {
    width: 84,
    height: 84,
    borderRadius: Radius.full,
    backgroundColor: Colors.redLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  unauthTitle: {
    ...Typography.heading,
    color: Colors.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  unauthDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarWrap: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    backgroundColor: Colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: Colors.mint,
  },
  name: {
    ...Typography.title,
    color: Colors.ink,
  },
  subText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  pill: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.lavenderDark,
    fontSize: 10,
  },
  goalsBox: {
    backgroundColor: Colors.surfaceMuted,
    padding: 10,
    borderRadius: Radius.lg,
    marginBottom: 14,
  },
  goalsTitle: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 4,
  },
  goalsText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 12,
  },
  progressItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressName: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  progressVal: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  metricsStrip: {
    flexDirection: 'row',
    gap: 10,
  },
  metricMini: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.lg,
    padding: 12,
    alignItems: 'center',
  },
  metricMiniVal: {
    ...Typography.title,
    color: Colors.ink,
  },
  metricMiniLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  weakTopicRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  weakTopicName: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  weakTopicMeta: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
});
