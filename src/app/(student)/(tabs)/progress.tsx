import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  useWindowDimensions,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Chart } from '../../../components/common/Chart';
import { AchievementBadge } from '../../../components/learning/AchievementBadge';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { EmptyState } from '../../../components/common/EmptyState';
import { HighlightText } from '../../../components/common/HighlightText';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import {
  learningService,
  INITIAL_SUBJECTS,
  getEffectiveStreakCount,
} from '../../../services/learning/learningService';
import { contentService } from '../../../services/learning/contentService';
import { resolveCanonicalLessonId } from '../../../utils/learningMappings';
import {
  xpService,
  getLocalDateKey,
  getXpTransactionBackendReason,
  getXpTransactionReasonLabel,
} from '../../../services/rewards/xpService';
import { formatDisplayDayTime } from '../../../utils/dateTime';
import {
  sessionTimeService,
  getMsUntilNextLocalMidnight,
} from '../../../services/learning/sessionTimeService';
import { Subject, Achievement, XPTransaction, LearningActivitySession } from '../../../types';

export default function StudentProgressScreen() {
  const { isLoaded, isSignedIn, user, studentProfile } = useAuth();
  const userId = user?.id ?? null;
  const { settings } = useAccessibility();
  const { width: windowWidth } = useWindowDimensions();

  const timezone = studentProfile?.timezone;
  const [todayDateKey, setTodayDateKey] = useState<string>(() =>
    getLocalDateKey(new Date(), timezone)
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    getLocalDateKey(new Date(), timezone)
  );
  const prevTodayRef = useRef<string>(todayDateKey);
  const syncedSummaryUserIdRef = useRef<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [transactions, setTransactions] = useState<XPTransaction[]>([]);
  const [learningSessions, setLearningSessions] = useState<LearningActivitySession[]>([]);
  const [serverSummaryByDay, setServerSummaryByDay] = useState<Record<string, number>>({});
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);

  const loadProgress = useCallback(async () => {
    const [subs, achs, txs, sessions, summaryByDay] = await Promise.all([
      learningService.getSubjects(userId ?? undefined),
      learningService.getAchievements(userId ?? undefined),
      xpService.getTransactionHistory(userId ?? undefined),
      sessionTimeService.getRecordedSessions(userId ?? undefined, timezone),
      sessionTimeService.getServerSummaryByDay(userId ?? undefined),
    ]);
    setSubjects(subs);
    setAchievements(achs.filter((a) => a.unlocked));
    setTransactions(txs);
    setLearningSessions(sessions);
    setServerSummaryByDay(summaryByDay);
  }, [userId, timezone]);

  // Sign-in summary sync: runs once per signed-in userId (primitives only in deps)
  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      syncedSummaryUserIdRef.current = null;
      return;
    }

    if (syncedSummaryUserIdRef.current === userId) {
      return;
    }

    syncedSummaryUserIdRef.current = userId;
    void sessionTimeService.syncOnSignIn(userId, timezone);
  }, [isLoaded, isSignedIn, userId, timezone]);

  const syncCurrentCalendarDate = useCallback(() => {
    const latestToday = getLocalDateKey(new Date(), timezone);
    if (latestToday !== prevTodayRef.current) {
      const oldToday = prevTodayRef.current;
      prevTodayRef.current = latestToday;
      setTodayDateKey(latestToday);
      setSelectedDateKey((curr) => (curr === oldToday ? latestToday : curr));
      void loadProgress();
    }
  }, [timezone, loadProgress]);

  useEffect(() => {
    let active = true;
    const initialLoad = async () => {
      if (!active) return;
      await loadProgress();
    };
    void initialLoad();
    const unsubSession = sessionTimeService.subscribe(() => {
      void loadProgress();
    });
    const unsubXp = xpService.subscribe(() => {
      void loadProgress();
    });
    const unsubContent = contentService.subscribe((ev) => {
      if (ev.changed) {
        void loadProgress();
      }
    });
    return () => {
      active = false;
      unsubSession();
      unsubXp();
      unsubContent();
    };
  }, [loadProgress]);

  useFocusEffect(
    useCallback(() => {
      const latestToday = getLocalDateKey(new Date(), timezone);
      prevTodayRef.current = latestToday;
      setTodayDateKey(latestToday);
      setSelectedDateKey(latestToday);
      void loadProgress();
    }, [timezone, loadProgress])
  );

  // Automatic local midnight rollover & foreground date check without manual refresh
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncCurrentCalendarDate();
        void loadProgress();
      }
    });

    const msToMidnight = getMsUntilNextLocalMidnight(new Date(), timezone);
    const midnightTimer = setTimeout(() => {
      syncCurrentCalendarDate();
    }, msToMidnight);

    return () => {
      sub.remove();
      clearTimeout(midnightTimer);
    };
  }, [timezone, todayDateKey, syncCurrentCalendarDate, loadProgress]);

  const weeklyStats = useMemo(() => {
    return sessionTimeService.buildWeeklySevenDayStats({
      transactions,
      sessions: learningSessions,
      serverSummaryByDay,
      timezone,
      now: new Date(),
    });
  }, [transactions, learningSessions, serverSummaryByDay, timezone]);

  const effectiveSelectedDateKey = useMemo(() => {
    const existsInWindow = weeklyStats.days.some((d) => d.dateKey === selectedDateKey);
    return existsInWindow ? selectedDateKey : weeklyStats.todayDateKey;
  }, [weeklyStats, selectedDateKey]);

  // Exactly 3 achievement containers per row cleanly calculated from viewport width
  const achievementTileWidth = Math.floor((windowWidth - 32 - 20) / 3);

  const getSubjectPastel = (id: string) => {
    switch (id) {
      case 'math':
        return { bg: Colors.skyLight, bar: Colors.sky, text: Colors.skyDark };
      case 'english':
        return { bg: Colors.lavenderLight, bar: Colors.lavender, text: Colors.lavenderDark };
      case 'lifeskills':
        return { bg: Colors.peachLight, bar: Colors.peach, text: Colors.peachDark };
      case 'general':
      default:
        return { bg: Colors.butterLight, bar: Colors.butter, text: Colors.butterDark };
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Learning Plan"
        subtitle="Your calm, steady achievements"
        showNotificationBell
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <HighlightText
          prefix="Learning "
          highlight="progress"
          highlightColor={Colors.mint}
          fontSize={28}
          style={{ marginBottom: 14 }}
        />

        {/* 1. Reference Screen 3 Top 3 Pastel Metric Tiles */}
        <View style={styles.threeTilesRow}>
          <View style={[styles.pastelTile, { backgroundColor: Colors.lavenderLight }]}>
            <View style={styles.tileTopRow}>
              <View style={styles.tileIconCircle}>
                <Ionicons name="flame-outline" size={16} color={Colors.ink} />
              </View>
              <Ionicons name="arrow-up" size={14} color={Colors.ink} style={{ transform: [{ rotate: '45deg' }] }} />
            </View>
            <Text style={styles.tileValue}>
              {getEffectiveStreakCount(
                studentProfile?.streakCount ?? 0,
                studentProfile?.lastActivityDate,
                studentProfile?.timezone
              )}
            </Text>
            <Text style={styles.tileLabel}>Day streak</Text>
          </View>

          <View style={[styles.pastelTile, { backgroundColor: Colors.orchidLight }]}>
            <View style={styles.tileTopRow}>
              <View style={styles.tileIconCircle}>
                <Ionicons name="flash-outline" size={16} color={Colors.ink} />
              </View>
              <Ionicons name="arrow-up" size={14} color={Colors.ink} style={{ transform: [{ rotate: '45deg' }] }} />
            </View>
            <Text style={styles.tileValue}>
              {transactions.length > 0
                ? transactions.reduce((sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0), 0)
                : studentProfile?.totalXP ?? 0}
            </Text>
            <Text style={styles.tileLabel}>Total XP</Text>
          </View>

          <View style={[styles.pastelTile, { backgroundColor: Colors.butterLight }]}>
            <View style={styles.tileTopRow}>
              <View style={styles.tileIconCircle}>
                <Ionicons name="checkmark-done-outline" size={16} color={Colors.ink} />
              </View>
              <Ionicons name="arrow-up" size={14} color={Colors.ink} style={{ transform: [{ rotate: '45deg' }] }} />
            </View>
            <Text style={styles.tileValue}>{studentProfile?.completedActivitiesCount ?? 0}</Text>
            <Text style={styles.tileLabel}>Lessons</Text>
          </View>
        </View>

        {/* 2. Interactive 7-Day Rolling XP & Learning Time Chart */}
        <Chart
          data={weeklyStats.days}
          selectedDateKey={effectiveSelectedDateKey}
          onSelectDate={setSelectedDateKey}
          totalWeekSeconds={weeklyStats.totalWeekSeconds}
          dailyGoalMinutes={studentProfile?.dailyGoalMinutes}
        />

        {/* 4. Subject-wise Breakdown */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Subject Progress
          </Text>
          <Text style={styles.sectionSubtitle}>Tap any subject to explore its stepping stones</Text>
        </View>

        {subjects.map((sub) => {
          const pastel = getSubjectPastel(sub.id);
          return (
            <Pressable
              key={sub.id}
              onPress={() =>
                router.push({ pathname: '/(student)/learn', params: { subject: sub.id } } as any)
              }
              style={styles.subjectRowCard}
            >
              <View style={styles.subRowTop}>
                <View style={[styles.subIcon, { backgroundColor: pastel.bg }]}>
                  <Ionicons name={sub.icon as any} size={18} color={Colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subName}>{sub.name}</Text>
                  <Text style={styles.subDetails}>
                    {sub.completedLessons} of {sub.totalLessons} lessons • Level {sub.currentLevel}
                  </Text>
                </View>
                <Text style={styles.subPercent}>{sub.progressPercent}%</Text>
              </View>

              <ProgressBar
                progressPercent={sub.progressPercent}
                color={pastel.bar}
                height={7}
                style={{ marginTop: 10 }}
              />
            </Pressable>
          );
        })}

        {/* 5. Unlocked Achievements (3 per row, locked badges completely hidden) */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Unlocked Achievements ({achievements.length})
          </Text>
          <Text style={styles.sectionSubtitle}>Earned through completed lessons, streaks, and milestones</Text>
        </View>

        {achievements.length === 0 ? (
          <EmptyState
            title="No achievements unlocked yet"
            message="Complete your lessons and daily activities to unlock achievements."
          />
        ) : (
          <View style={styles.achievementsGrid}>
            {achievements.map((ach) => (
              <AchievementBadge
                key={ach.id}
                achievement={ach}
                onPress={() => setSelectedAchievement(ach)}
                style={{ width: achievementTileWidth }}
              />
            ))}
          </View>
        )}

        {/* 6. XP History Ledger */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            XP History ({transactions.length})
          </Text>
          <Text style={styles.sectionSubtitle}>Every earned reward recorded in your XP ledger</Text>
        </View>

        {transactions.length === 0 ? (
          <EmptyState
            title="No XP history yet"
            message="Earn XP by enrolling, completing lessons, assessments, achievements, and streaks."
          />
        ) : (
          transactions.map((tx) => {
            const backendReason = getXpTransactionBackendReason(tx);
            const reasonLabel = getXpTransactionReasonLabel(tx);
            const formattedDateTime = formatDisplayDayTime(
              { day: tx.day, time: tx.time, iso: tx.createdAt },
              timezone
            );
            const iconName =
              backendReason === 'ENROLLMENT'
                ? 'sparkles-outline'
                : backendReason === 'LESSON_COMPLETE'
                  ? 'book-outline'
                  : backendReason === 'ONBOARDING_ASSESSMENT' || backendReason === 'PERFECT_ASSESSMENT'
                    ? 'school-outline'
                    : backendReason === 'ASSIGNMENT_VERIFIED'
                      ? 'document-text-outline'
                      : backendReason === 'LEVEL_CLEAR'
                        ? 'ribbon-outline'
                        : backendReason === 'STREAK_7' || backendReason === 'STREAK_30'
                          ? 'flame-outline'
                          : 'trophy-outline';

            const lessonIdFromTx =
              backendReason === 'LESSON_COMPLETE'
                ? tx.sourceId ||
                  (tx.referenceKey?.startsWith('lesson:')
                    ? tx.referenceKey.slice('lesson:'.length)
                    : tx.referenceKey?.startsWith('lesson_complete:')
                      ? tx.referenceKey.slice('lesson_complete:'.length)
                      : '')
                : '';
            const liveLessonTitle = lessonIdFromTx
              ? contentService.getLessonSync(resolveCanonicalLessonId(lessonIdFromTx))?.title
              : undefined;
            const displayDescription = liveLessonTitle
              ? `Completed lesson: ${liveLessonTitle}`
              : tx.description;

            return (
              <View key={tx.id || tx.referenceKey} style={styles.xpHistoryCard}>
                <View style={styles.xpHistoryIcon}>
                  <Ionicons name={iconName} size={18} color={Colors.ink} />
                </View>
                <View style={styles.xpHistoryBody}>
                  <Text style={styles.xpReasonLabel}>{reasonLabel}</Text>
                  {displayDescription ? (
                    <Text style={styles.xpDescription} numberOfLines={2}>
                      {displayDescription}
                    </Text>
                  ) : null}
                  <Text style={styles.xpTimestamp}>{formattedDateTime}</Text>
                </View>
                <View style={styles.xpAmountPill}>
                  <Text style={styles.xpAmountText}>+{tx.amount} XP</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {selectedAchievement ? (
        <ConfirmationModal
          visible={Boolean(selectedAchievement)}
          title={selectedAchievement.title}
          message={`${selectedAchievement.description}\n\nStatus: ${
            selectedAchievement.unlocked ? 'Unlocked! 🎉' : 'In Progress'
          } (${selectedAchievement.currentCount}/${selectedAchievement.totalNeeded})`}
          confirmLabel="Awesome!"
          cancelLabel="Close"
          icon="trophy"
          iconColor={selectedAchievement.unlocked ? Colors.butterDark : Colors.textMuted}
          onConfirm={() => setSelectedAchievement(null)}
          onCancel={() => setSelectedAchievement(null)}
        />
      ) : null}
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
  threeTilesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  pastelTile: {
    flex: 1,
    borderRadius: Radius.xl,
    padding: 12,
    ...Shadows.subtle,
  },
  tileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  tileIconCircle: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileValue: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.4,
  },
  tileLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.ink,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  subjectRowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    ...Shadows.subtle,
  },
  subRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  subName: {
    ...Typography.subtitle,
    color: Colors.ink,
    fontSize: 14,
  },
  subDetails: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  subPercent: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.ink,
    fontSize: 15,
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 16,
  },
  xpHistoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
    ...Shadows.subtle,
  },
  xpHistoryIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.orchidLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  xpHistoryBody: {
    flex: 1,
    marginRight: 8,
  },
  xpReasonLabel: {
    ...Typography.subtitle,
    fontSize: 13,
    color: Colors.ink,
  },
  xpDescription: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  xpTimestamp: {
    ...Typography.small,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 3,
  },
  xpAmountPill: {
    backgroundColor: Colors.mintLight,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.mint,
  },
  xpAmountText: {
    ...Typography.small,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.mintDark,
  },
});
