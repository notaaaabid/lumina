import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  useWindowDimensions,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { SkeletonLoader } from '../../../components/common/SkeletonLoader';
import { ErrorState } from '../../../components/common/ErrorState';
import { HighlightText } from '../../../components/common/HighlightText';
import { HomeHeader } from '../../../components/home/HomeHeader';
import {
  ContinueLearningCard,
  ContinueLearningItem,
} from '../../../components/home/ContinueLearningCard';
import {
  SubjectIllustration,
  SUBJECT_VISUALS,
} from '../../../components/home/SubjectIllustration';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useNotifications } from '../../../context/NotificationContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import {
  learningService,
  INITIAL_SUBJECTS,
  getEffectiveStreakCount,
} from '../../../services/learning/learningService';
import { contentService } from '../../../services/learning/contentService';
import { sessionService, isSessionUpcomingConfirmed } from '../../../services/sessions/sessionService';
import { assignmentService } from '../../../services/assignments/assignmentService';
import { messagingService } from '../../../services/messaging/messagingService';
import {
  teacherService,
  TeacherListItem,
  isTeacherActive,
} from '../../../services/teachers/teacherService';
import {
  Subject,
  SubjectId,
  ActiveLessonProgress,
  TeacherSession,
  StudentAssignment,
} from '../../../types';

type CategoryFilterId = 'for_you' | 'my_learning' | SubjectId;

const CATEGORY_FILTERS: { id: CategoryFilterId; label: string }[] = [
  { id: 'for_you', label: 'For You' },
  { id: 'my_learning', label: 'My Learning' },
  { id: 'math', label: 'Mathematics' },
  { id: 'english', label: 'English' },
  { id: 'general', label: 'General Knowledge' },
  { id: 'lifeskills', label: 'Life Skills' },
];

const SUBJECT_SHORT_LABELS: Record<SubjectId, string> = {
  math: 'Math',
  english: 'English',
  general: 'General',
  lifeskills: 'Life Skills',
};

const SUBJECT_CARD_TINTS: Record<SubjectId, string> = {
  math: Colors.skyLight,
  english: Colors.lavenderLight,
  general: Colors.butterLight,
  lifeskills: Colors.peachLight,
};

const TEACHER_CARD_TINTS = [Colors.lavenderLight, Colors.butterLight, Colors.mintLight];

export default function StudentHomeScreen() {
  const { user, studentProfile, refreshSessionFromBackend } = useAuth();
  const { settings } = useAccessibility();
  const { refresh: refreshNotifications } = useNotifications();
  const isOnline = useIsOnline();
  const { width: windowWidth } = useWindowDimensions();

  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterId>('for_you');

  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [activeLessons, setActiveLessons] = useState<ActiveLessonProgress[]>([]);
  const [rewards, setRewards] = useState<{ totalXP: number; streakCount: number } | null>(null);
  const [upcomingSessions, setUpcomingSessions] = useState<TeacherSession[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [appointedTeachers, setAppointedTeachers] = useState<TeacherListItem[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  useEffect(() => {
    if (user?.role === 'STUDENT' && studentProfile?.onboardingAssessmentCompleted === false) {
      router.replace('/(student)/assessment');
    }
  }, [user?.role, studentProfile?.onboardingAssessmentCompleted]);

  const userId = user?.id;
  const userRole = user?.role;

  const loadData = useCallback(
    async (isInitial = false) => {
      if (isInitial) setLoading(true);
      setHasError(false);

      try {
        if (userId && userRole === 'STUDENT') {
          await learningService.recordQualifyingAppOpen(userId);
        }
        const [
          subsRes,
          activeProgressRes,
          rewardsRes,
          sessionsRes,
          asgsRes,
          teacherRes,
          appointedRes,
          convRes,
        ] = await Promise.allSettled([
          learningService.getSubjects(userId),
          learningService.getActiveLessonProgress(userId),
          learningService.getStudentRewardsSummary(userId),
          sessionService.fetchSessions('upcoming'),
          userId ? assignmentService.fetchAssignments() : Promise.resolve({ items: [], fromCache: false, offline: false }),
          teacherService.fetchTeachers(),
          teacherService.getAppointedTeachers(userId),
          messagingService.getConversations(),
        ]);

        if (subsRes.status === 'fulfilled') setSubjects(subsRes.value);
        if (activeProgressRes.status === 'fulfilled') setActiveLessons(activeProgressRes.value);
        if (rewardsRes.status === 'fulfilled') {
          setRewards({
            totalXP: rewardsRes.value.totalXP,
            streakCount: rewardsRes.value.streakCount,
          });
        }
        if (sessionsRes.status === 'fulfilled') {
          setUpcomingSessions(
            sessionsRes.value.items.filter((s) => isSessionUpcomingConfirmed(s.status))
          );
        }
        if (asgsRes.status === 'fulfilled') setAssignments(asgsRes.value.items);
        if (teacherRes.status === 'fulfilled') {
          setTeachers(teacherRes.value.items.filter((t) => isTeacherActive(t)));
        }
        if (appointedRes.status === 'fulfilled') setAppointedTeachers(appointedRes.value);
        if (convRes.status === 'fulfilled') {
          setUnreadMessagesCount(convRes.value.totalUnread);
        }
      } catch {
        setHasError(true);
      } finally {
        setLoading(false);
      }
    },
    [userId, userRole]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData(true);
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  useEffect(() => {
    const unsubscribe = contentService.subscribe((ev) => {
      if (ev.changed) {
        void loadData(false);
      }
    });
    return unsubscribe;
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      refreshSessionFromBackend().catch(() => {});
      loadData(false);
      refreshNotifications().catch(() => {});
    }, [loadData, refreshNotifications, refreshSessionFromBackend])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await contentService.syncIfNeeded('pull_to_refresh', {
      bypassThrottle: true,
      userId: user?.id,
    });
    await Promise.all([loadData(false), refreshNotifications().catch(() => {})]);
    setRefreshing(false);
  };

  const handleSelectCategory = (id: CategoryFilterId) => {
    setSelectedCategory(id);
  };

  const isSubjectFilter =
    selectedCategory === 'math' ||
    selectedCategory === 'english' ||
    selectedCategory === 'general' ||
    selectedCategory === 'lifeskills';

  // Only show Continue Learning when the student has genuinely started an unfinished lesson/subject
  const continueLearningItems = useMemo<ContinueLearningItem[]>(() => {
    if (activeLessons.length === 0) return [];

    const mapped: ContinueLearningItem[] = activeLessons.map((prog) => {
      const sub = subjects.find((s) => s.id === prog.subjectId);
      const visual = SUBJECT_VISUALS[prog.subjectId] || SUBJECT_VISUALS.math;
      const lvlLabel = prog.level
        ? `${prog.level.charAt(0) + prog.level.slice(1).toLowerCase()} Level`
        : sub
          ? `Level ${sub.currentLevel}`
          : 'In Progress';
      return {
        id: `${prog.subjectId}:${prog.lessonId}`,
        lessonId: prog.lessonId,
        subjectId: prog.subjectId,
        subjectLabel: visual.shortName,
        levelLabel: lvlLabel,
        title: prog.title,
        description: prog.description || "Let's continue where you stopped.",
        progressPercent: prog.progressPercent,
      };
    });

    if (isSubjectFilter) {
      return mapped.filter((item) => item.subjectId === selectedCategory);
    }

    return mapped;
  }, [activeLessons, subjects, selectedCategory, isSubjectFilter]);

  const displayedSubjects = useMemo(() => {
    if (selectedCategory === 'my_learning') {
      const startedSubjects = new Set(activeLessons.map((a) => a.subjectId));
      const active = subjects.filter((s) => startedSubjects.has(s.id));
      return active.length > 0 ? active : subjects;
    }
    return subjects;
  }, [subjects, selectedCategory, activeLessons]);

  const filteredTeachers = useMemo(() => {
    const activeOnly = teachers.filter((t) => isTeacherActive(t));
    if (isSubjectFilter) {
      const matching = activeOnly.filter((t) => t.subjects.includes(selectedCategory));
      return (matching.length > 0 ? matching : activeOnly).slice(0, 4);
    }
    return activeOnly.slice(0, 4);
  }, [teachers, selectedCategory, isSubjectFilter]);

  const relevantAssignments = useMemo(() => {
    if (assignments.length === 0) return [];
    const activeFirst = [
      ...assignments.filter(
        (a) => a.status === 'IN_PROGRESS' || a.status === 'ASSIGNED' || a.status === 'OVERDUE'
      ),
      ...assignments.filter(
        (a) =>
          a.status === 'SUBMITTED' ||
          a.status === 'REVIEWED' ||
          a.status === 'VERIFIED' ||
          a.status === 'COMPLETED'
      ),
    ];
    if (isSubjectFilter) {
      return activeFirst.filter((a) => a.subjectId === selectedCategory);
    }
    return activeFirst;
  }, [assignments, selectedCategory, isSubjectFilter]);

  const featuredAssignment = relevantAssignments[0] || null;

  const continueCardWidth =
    continueLearningItems.length <= 1
      ? windowWidth - 32
      : Math.min(windowWidth - 52, 340);

  const teacherCardWidth = Math.max(182, Math.min(220, Math.round(windowWidth * 0.5)));

  const levelLabel = studentProfile?.learningLevel
    ? studentProfile.learningLevel.charAt(0) + studentProfile.learningLevel.slice(1).toLowerCase()
    : 'Intermediate';

  const bgPage = settings.highContrast ? Colors.highContrast.background : Colors.background;
  const textPrimary = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const textSecondary = settings.highContrast
    ? Colors.highContrast.textSecondary
    : Colors.textSecondary;
  const cardBorder = settings.highContrast ? Colors.highContrast.border : Colors.border;

  const displayedStreak =
    rewards?.streakCount ??
    getEffectiveStreakCount(
      studentProfile?.streakCount ?? 0,
      studentProfile?.lastActivityDate,
      studentProfile?.timezone
    );
  const displayedXP = rewards?.totalXP ?? studentProfile?.totalXP ?? 0;

  if (loading && subjects.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: bgPage }]} edges={['top']}>
        <HomeHeader
          studentName={user?.name}
          avatar={user?.avatar}
          subtitle={`Student • ${levelLabel}`}
        />
        <View style={styles.skeletonWrap}>
          <SkeletonLoader height={42} width="72%" borderRadius={Radius.md} />
          <View style={styles.skeletonRow}>
            <SkeletonLoader height={78} width="48%" borderRadius={Radius.xl} />
            <SkeletonLoader height={78} width="48%" borderRadius={Radius.xl} />
          </View>
          <SkeletonLoader height={36} borderRadius={Radius.full} style={{ marginTop: 12 }} />
          <SkeletonLoader height={150} borderRadius={Radius.xxl} style={{ marginTop: 16 }} />
        </View>
      </SafeAreaView>
    );
  }

  if (hasError && subjects.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: bgPage }]} edges={['top']}>
        <HomeHeader
          studentName={user?.name}
          avatar={user?.avatar}
          subtitle={`Student • ${levelLabel}`}
        />
        <ErrorState onRetry={() => loadData(true)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgPage }]} edges={['top']}>
      {/* Top User Strip */}
      <HomeHeader
        studentName={user?.name}
        avatar={user?.avatar}
        subtitle={`Student • ${levelLabel}`}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />
        }
      >
        {/* Ready to Learn Headline */}
        <View style={styles.headlineWrap}>
          <HighlightText
            prefix="Ready to "
            highlight="learn"
            suffix=" today?"
            highlightColor={Colors.lavender}
            fontSize={30}
          />
        </View>

        {/* Daily Streak & Total XP Cards — Placed directly below Ready to Learn */}
        <View style={styles.statsCardsRow}>
          <Pressable
            onPress={() => router.push('/(student)/progress')}
            accessibilityRole="button"
            accessibilityLabel={`Daily Streak: ${displayedStreak} ${displayedStreak === 1 ? 'Day' : 'Days'}`}
            style={({ pressed }) => [
              styles.statCard,
              {
                backgroundColor: settings.highContrast ? '#FFFFFF' : Colors.butterLight,
                borderColor: settings.highContrast ? Colors.highContrast.border : Colors.butter,
                opacity: pressed ? 0.94 : 1,
              },
            ]}
          >
            <View style={styles.statIconBadge}>
              <Text style={styles.statEmoji}>🔥</Text>
            </View>
            <View style={styles.statTextCol}>
              <Text
                style={[
                  styles.statLabel,
                  {
                    color: textSecondary,
                    fontSize: Math.round(12 * settings.textScaleMultiplier),
                  },
                ]}
                numberOfLines={1}
              >
                Daily Streak
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {
                    color: textPrimary,
                    fontSize: Math.round(18 * settings.textScaleMultiplier),
                  },
                ]}
                numberOfLines={1}
              >
                {displayedStreak} {displayedStreak === 1 ? 'Day' : 'Days'}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(student)/progress')}
            accessibilityRole="button"
            accessibilityLabel={`Total XP: ${displayedXP.toLocaleString()} XP`}
            style={({ pressed }) => [
              styles.statCard,
              {
                backgroundColor: settings.highContrast ? '#FFFFFF' : Colors.lavenderLight,
                borderColor: settings.highContrast ? Colors.highContrast.border : Colors.lavender,
                opacity: pressed ? 0.94 : 1,
              },
            ]}
          >
            <View style={styles.statIconBadge}>
              <Text style={styles.statEmoji}>⭐</Text>
            </View>
            <View style={styles.statTextCol}>
              <Text
                style={[
                  styles.statLabel,
                  {
                    color: textSecondary,
                    fontSize: Math.round(12 * settings.textScaleMultiplier),
                  },
                ]}
                numberOfLines={1}
              >
                Total XP
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {
                    color: textPrimary,
                    fontSize: Math.round(18 * settings.textScaleMultiplier),
                  },
                ]}
                numberOfLines={1}
              >
                {displayedXP.toLocaleString()} XP
              </Text>
            </View>
          </Pressable>
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {CATEGORY_FILTERS.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => handleSelectCategory(cat.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filter by ${cat.label}`}
                style={[
                  styles.categoryChip,
                  isSelected
                    ? { backgroundColor: Colors.ink, borderColor: Colors.ink }
                    : { backgroundColor: '#FFFFFF', borderColor: cardBorder },
                ]}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    {
                      color: isSelected ? '#FFFFFF' : textPrimary,
                      fontSize: Math.round(13 * settings.textScaleMultiplier),
                    },
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Continue Learning — Rendered ONLY when student has active unfinished learning */}
        {continueLearningItems.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: textPrimary,
                    fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                  },
                ]}
              >
                Continue Learning
              </Text>
              <Pressable
                onPress={() => router.push('/(student)/learn')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="View all lessons in Learn tab"
                style={styles.viewAllBtn}
              >
                <Text style={[styles.viewAllText, { color: textSecondary }]}>See all</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={
                !settings.reducedAnimation && continueLearningItems.length > 1
                  ? continueCardWidth + 12
                  : undefined
              }
              contentContainerStyle={styles.horizontalListContent}
            >
              {continueLearningItems.map((item) => (
                <ContinueLearningCard
                  key={item.id}
                  item={item}
                  onPress={() => router.push(`/(student)/lesson/${item.lessonId}` as any)}
                  style={{ width: continueCardWidth }}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Explore Your Subjects */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: textPrimary,
                  fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                },
              ]}
            >
              Explore Your Subjects
            </Text>
            <Pressable
              onPress={() => router.push('/(student)/learn')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="See all subjects in Learn tab"
              style={styles.viewAllBtn}
            >
              <Text style={[styles.viewAllText, { color: textSecondary }]}>See all</Text>
            </Pressable>
          </View>

          <View style={styles.subjectsGrid}>
            {displayedSubjects.map((sub) => {
              const visual = SUBJECT_VISUALS[sub.id] || SUBJECT_VISUALS.math;
              const isHighlighted = selectedCategory === sub.id;
              const tileBg = settings.highContrast ? '#FFFFFF' : SUBJECT_CARD_TINTS[sub.id];

              return (
                <Pressable
                  key={sub.id}
                  onPress={async () => {
                    await learningService.recordSubjectOpened(user?.id, sub.id);
                    router.push({
                      pathname: '/(student)/learn',
                      params: { subject: sub.id },
                    } as any);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${visual.shortName}. ${sub.progressPercent}% completed. ${sub.recommendedTopic}. Tap to open subject.`}
                  style={({ pressed }) => [
                    styles.subjectGridCard,
                    {
                      backgroundColor: tileBg,
                      borderColor: isHighlighted ? Colors.ink : 'rgba(20,20,24,0.06)',
                      borderWidth: isHighlighted ? 2 : 1,
                      opacity: pressed ? 0.94 : 1,
                    },
                  ]}
                >
                  <View style={styles.subjectCardTop}>
                    <SubjectIllustration subjectId={sub.id} size="compact" />
                    <View style={styles.arrowCircleDark}>
                      <Ionicons
                        name="arrow-up"
                        size={14}
                        color="#FFFFFF"
                        style={{ transform: [{ rotate: '45deg' }] }}
                      />
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.subjectGridTitle,
                      {
                        color: textPrimary,
                        fontSize: Math.round(14 * settings.textScaleMultiplier),
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {visual.shortName}
                  </Text>

                  <View style={styles.subjectMetricRow}>
                    <Text style={[styles.subjectBigNumber, { color: textPrimary }]}>
                      {sub.progressPercent}%
                    </Text>
                    <Text style={[styles.subjectMetricSub, { color: textSecondary }]}>
                      {sub.completedLessons}/{sub.totalLessons}
                    </Text>
                  </View>

                  <ProgressBar
                    progressPercent={sub.progressPercent}
                    color={Colors.ink}
                    height={5}
                    style={{ marginTop: 8 }}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Upcoming Confirmed Sessions — Completely hidden when student has 0 confirmed bookings */}
        {upcomingSessions.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: textPrimary,
                    fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                  },
                ]}
              >
                Upcoming
              </Text>
              <Pressable
                onPress={() => router.push('/(student)/teachers?tab=sessions' as any)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="See all upcoming sessions"
                style={styles.viewAllBtn}
              >
                <Text style={[styles.viewAllText, { color: textSecondary }]}>See All</Text>
              </Pressable>
            </View>

            {upcomingSessions.slice(0, 2).map((sess) => (
              <Pressable
                key={sess.id}
                onPress={() => router.push(`/(student)/sessions/${sess.id}` as any)}
                accessibilityRole="button"
                accessibilityLabel={`Upcoming session with ${sess.teacherName}, ${sess.date}. Tap to view details.`}
                style={styles.upcomingSessionBanner}
              >
                <View style={styles.upcomingSessionAvatar}>
                  <Text style={{ fontSize: 20 }}>{sess.teacherAvatar}</Text>
                </View>
                <View style={{ flex: 1, marginHorizontal: 10 }}>
                  <Text style={styles.upcomingLabel}>UPCOMING 1-ON-1 • {sess.date}</Text>
                  <Text style={[styles.upcomingTitle, { color: textPrimary }]} numberOfLines={1}>
                    {sess.teacherName}
                  </Text>
                </View>
                <View style={styles.joinPill}>
                  <Text style={styles.joinPillText}>Details</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Appointed Teacher Container — Rendered ONLY when student has an appointed teacher */}
        {appointedTeachers.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: textPrimary,
                    fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                  },
                ]}
              >
                {appointedTeachers.length === 1 ? 'Your Appointed Teacher' : 'Your Appointed Teachers'}
              </Text>
            </View>

            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              {appointedTeachers.map((teacher) => {
                const isImg =
                  teacher.avatar.startsWith('http://') ||
                  teacher.avatar.startsWith('https://') ||
                  teacher.avatar.startsWith('data:') ||
                  teacher.avatar.startsWith('/');
                const subjectNames = teacher.subjects
                  .map((s) => SUBJECT_SHORT_LABELS[s] || s)
                  .join(' • ');

                return (
                  <Pressable
                    key={teacher.id}
                    onPress={() => router.push(`/(student)/teachers/${teacher.id}` as any)}
                    accessibilityRole="button"
                    accessibilityLabel={`Appointed teacher ${teacher.name}. ${teacher.specialization || teacher.title}.`}
                    style={({ pressed }) => [
                      styles.appointedTeacherCard,
                      { borderColor: cardBorder, opacity: pressed ? 0.95 : 1 },
                    ]}
                  >
                    <View style={styles.appointedAvatarCircle}>
                      {isImg ? (
                        <Image
                          source={{ uri: teacher.avatar }}
                          style={{ width: '100%', height: '100%', borderRadius: Radius.full }}
                        />
                      ) : (
                        <Text style={{ fontSize: 24 }}>{teacher.avatar}</Text>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.appointedEyebrow}>APPOINTED TEACHER</Text>
                      <Text
                        style={[
                          styles.appointedName,
                          {
                            color: textPrimary,
                            fontSize: Math.round(15 * settings.textScaleMultiplier),
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {teacher.name}
                      </Text>
                      {subjectNames || teacher.specialization ? (
                        <Text style={[styles.appointedSub, { color: textSecondary }]} numberOfLines={1}>
                          {subjectNames ? `${subjectNames}${teacher.specialization ? ` • ${teacher.specialization}` : ''}` : teacher.specialization}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => router.push(`/(student)/messaging/${teacher.id}` as any)}
                      accessibilityRole="button"
                      accessibilityLabel={`Message ${teacher.name}`}
                      style={styles.appointedMessagePill}
                    >
                      <Text style={styles.appointedMessageText}>Message</Text>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Learn With a Teacher — Active Teachers Only (up to 4) */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: textPrimary,
                    fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                  },
                ]}
              >
                Learn With a Teacher
              </Text>
              <Text
                style={[
                  styles.sectionSubtitle,
                  {
                    color: textSecondary,
                    fontSize: Math.round(13 * settings.textScaleMultiplier),
                  },
                ]}
              >
                Find someone who can guide your learning.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable
                onPress={() => router.push('/(student)/messaging' as any)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Messages${unreadMessagesCount > 0 ? `, ${unreadMessagesCount} unread` : ''}`}
                style={styles.viewAllBtn}
              >
                <Text style={[styles.viewAllText, { color: Colors.lavenderDark }]}>
                  Messages{unreadMessagesCount > 0 ? ` (${unreadMessagesCount})` : ''}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(student)/teachers')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="See all active teachers"
                style={styles.viewAllBtn}
              >
                <Text style={[styles.viewAllText, { color: textSecondary }]}>See All</Text>
              </Pressable>
            </View>
          </View>

          {filteredTeachers.length === 0 ? (
            <View style={[styles.emptyCard, { marginHorizontal: 16, borderColor: cardBorder }]}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name={isOnline ? 'people-outline' : 'cloud-offline-outline'}
                  size={24}
                  color={Colors.lavenderDark}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: textPrimary }]}>
                {isOnline ? 'No active teachers right now' : 'Teachers require internet'}
              </Text>
              <Text style={[styles.emptyBody, { color: textSecondary }]}>
                {isOnline
                  ? 'Active teachers will appear here as soon as they become available.'
                  : 'Connect to the internet to browse teachers and view live session slots.'}
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalListContent}
            >
              {filteredTeachers.map((teacher, idx) => {
                const tintBg = TEACHER_CARD_TINTS[idx % TEACHER_CARD_TINTS.length];
                const subjectNames = teacher.subjects
                  .map((s) => SUBJECT_SHORT_LABELS[s] || s)
                  .join(' • ');
                const isImg =
                  teacher.avatar.startsWith('http://') ||
                  teacher.avatar.startsWith('https://') ||
                  teacher.avatar.startsWith('data:') ||
                  teacher.avatar.startsWith('/');

                return (
                  <Pressable
                    key={teacher.id}
                    onPress={() => router.push(`/(student)/teachers/${teacher.id}` as any)}
                    accessibilityRole="button"
                    accessibilityLabel={`${teacher.name}. ${subjectNames ? `Teaches ${subjectNames}. ` : ''}${teacher.specialization}.`}
                    style={({ pressed }) => [
                      styles.teacherCard,
                      {
                        width: teacherCardWidth,
                        borderColor: cardBorder,
                        opacity: pressed ? 0.95 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.teacherVisualBox, { backgroundColor: tintBg }]}>
                      {teacher.availableToday ? (
                        <View style={styles.availBadge}>
                          <View style={styles.availDot} />
                          <Text style={styles.availBadgeText}>Available</Text>
                        </View>
                      ) : null}

                      {typeof teacher.rating === 'number' && teacher.rating > 0 ? (
                        <View style={styles.teacherRatingPill}>
                          <Ionicons name="star" size={11} color={Colors.butterDark} />
                          <Text style={styles.teacherRatingText}>{teacher.rating}</Text>
                        </View>
                      ) : null}

                      <View style={styles.teacherAvatarCircle}>
                        {isImg ? (
                          <Image
                            source={{ uri: teacher.avatar }}
                            style={{ width: '100%', height: '100%', borderRadius: Radius.full }}
                          />
                        ) : (
                          <Text style={styles.teacherAvatarEmoji}>{teacher.avatar}</Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.teacherBody}>
                      <Text
                        style={[
                          styles.teacherName,
                          {
                            color: textPrimary,
                            fontSize: Math.round(15 * settings.textScaleMultiplier),
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {teacher.name}
                      </Text>

                      {subjectNames ? (
                        <Text style={styles.teacherSubjects} numberOfLines={1}>
                          {subjectNames}
                        </Text>
                      ) : null}

                      <Text
                        style={[
                          styles.teacherSpec,
                          {
                            color: textSecondary,
                            fontSize: Math.round(12 * settings.textScaleMultiplier),
                          },
                        ]}
                        numberOfLines={2}
                      >
                        {teacher.specialization || teacher.title || 'Certified Educator'}
                      </Text>
                    </View>

                    <View style={styles.teacherFooter}>
                      <Text style={[styles.teacherSlot, { color: textSecondary }]} numberOfLines={1}>
                        {teacher.nextSlotText ||
                          (typeof teacher.experienceYears === 'number'
                            ? `${teacher.experienceYears} yrs exp`
                            : 'Active')}
                      </Text>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation?.();
                          router.push({
                            pathname: '/(student)/teachers/[id]',
                            params: { id: teacher.id, book: '1' },
                          } as any);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Book ${teacher.name}`}
                        style={styles.teacherBookPill}
                      >
                        <Text style={styles.teacherBookText}>Book</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Your Assignments — Conditional Display for Authenticated Student */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: textPrimary,
                  fontSize: Math.round(Typography.title.fontSize * settings.textScaleMultiplier),
                },
              ]}
            >
              Your Assignments
            </Text>
            <Pressable
              onPress={() => router.push('/(student)/assignments')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`View all ${assignments.length} assignments`}
              style={styles.viewAllBtn}
            >
              <Text style={[styles.viewAllText, { color: textSecondary }]}>See all</Text>
            </Pressable>
          </View>

          {featuredAssignment ? (
            (() => {
              const visual =
                SUBJECT_VISUALS[featuredAssignment.subjectId] || SUBJECT_VISUALS.math;
              const isFinished =
                featuredAssignment.status === 'COMPLETED' ||
                featuredAssignment.status === 'REVIEWED' ||
                featuredAssignment.status === 'SUBMITTED';
              return (
                <Pressable
                  onPress={() =>
                    router.push(`/(student)/assignments/${featuredAssignment.id}` as any)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Assignment: ${featuredAssignment.title}, ${visual.shortName}, due ${featuredAssignment.dueDate}. Tap to open.`}
                  style={({ pressed }) => [
                    styles.assignmentCard,
                    { borderColor: cardBorder, opacity: pressed ? 0.95 : 1 },
                  ]}
                >
                  <View style={styles.assignmentTopRow}>
                    <View style={[styles.assignmentSubPill, { backgroundColor: visual.light }]}>
                      <Text style={[styles.assignmentSubText, { color: visual.textOnLight }]}>
                        {visual.shortName}
                      </Text>
                    </View>
                    <StatusBadge status={featuredAssignment.status} />
                  </View>

                  <Text
                    style={[
                      styles.assignmentTitle,
                      {
                        color: textPrimary,
                        fontSize: Math.round(16 * settings.textScaleMultiplier),
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {featuredAssignment.title}
                  </Text>

                  <View style={styles.assignmentFooterRow}>
                    <View style={styles.assignmentMetaWrap}>
                      <View style={styles.assignmentDueRow}>
                        <Ionicons name="calendar-outline" size={14} color={textSecondary} />
                        <Text style={[styles.assignmentDueText, { color: textSecondary }]}>
                          Due: {featuredAssignment.dueDate}
                        </Text>
                      </View>
                      <Text style={styles.assignmentXp}>+{featuredAssignment.xpReward} XP</Text>
                    </View>

                    <View style={styles.assignmentCta}>
                      <Text style={styles.assignmentCtaText}>
                        {isFinished
                          ? 'View →'
                          : featuredAssignment.status === 'IN_PROGRESS'
                          ? 'Continue →'
                          : 'Start →'}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })()
          ) : (
            <View style={[styles.emptyCard, { marginHorizontal: 16, borderColor: cardBorder }]}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="clipboard-outline" size={24} color={Colors.lavenderDark} />
              </View>
              <Text style={[styles.emptyTitle, { color: textPrimary }]}>
                No assignments yet
              </Text>
              <Text style={[styles.emptyBody, { color: textSecondary }]}>
                Assignments from your teacher or admin will appear here once assigned.
              </Text>
            </View>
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
  skeletonWrap: {
    padding: 16,
  },
  skeletonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  headlineWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
  },
  statsCardsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    gap: 10,
    ...Shadows.subtle,
  },
  statIconBadge: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statEmoji: {
    fontSize: 19,
  },
  statTextCol: {
    flex: 1,
  },
  statLabel: {
    fontWeight: '700',
  },
  statValue: {
    fontWeight: '800',
    marginTop: 1,
    letterSpacing: -0.3,
  },
  categoryScroll: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radius.full,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  categoryChipText: {
    fontWeight: '700',
  },
  sectionBlock: {
    marginTop: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    marginTop: 2,
    fontWeight: '500',
  },
  viewAllBtn: {
    paddingVertical: 4,
    paddingLeft: 10,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  horizontalListContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  subjectsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
  },
  subjectGridCard: {
    width: '48%',
    flexGrow: 1,
    minWidth: 148,
    borderRadius: Radius.xl,
    padding: 15,
    ...Shadows.subtle,
  },
  subjectCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  arrowCircleDark: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectGridTitle: {
    fontWeight: '600',
    marginBottom: 4,
  },
  subjectMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  subjectBigNumber: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subjectMetricSub: {
    fontSize: 12,
    fontWeight: '700',
  },
  upcomingSessionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.skyLight,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: '#C5E4FA',
  },
  upcomingSessionAvatar: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.skyDark,
    letterSpacing: 0.4,
  },
  upcomingTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 1,
  },
  joinPill: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  joinPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  teacherCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 12,
    borderWidth: 1,
    ...Shadows.card,
  },
  teacherVisualBox: {
    height: 98,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 10,
  },
  availBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
    gap: 4,
  },
  availDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
  },
  availBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ink,
  },
  teacherRatingPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
    gap: 3,
  },
  teacherRatingText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.ink,
  },
  teacherAvatarCircle: {
    width: 54,
    height: 54,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  teacherAvatarEmoji: {
    fontSize: 28,
  },
  teacherBody: {
    marginBottom: 12,
  },
  teacherName: {
    fontWeight: '800',
  },
  teacherSubjects: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.lavenderDark,
    marginTop: 2,
  },
  teacherSpec: {
    marginTop: 4,
    lineHeight: 16,
    minHeight: 32,
  },
  teacherFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 8,
  },
  teacherSlot: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  teacherBookPill: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  teacherBookText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  appointedTeacherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    gap: 12,
    ...Shadows.card,
  },
  appointedAvatarCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  appointedEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.lavenderDark,
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  appointedName: {
    fontWeight: '800',
  },
  appointedSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  appointedMessagePill: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  appointedMessageText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  assignmentCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    ...Shadows.card,
  },
  assignmentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  assignmentSubPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  assignmentSubText: {
    fontSize: 11,
    fontWeight: '800',
  },
  assignmentTitle: {
    fontWeight: '800',
    marginBottom: 12,
  },
  assignmentFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 10,
  },
  assignmentMetaWrap: {
    flex: 1,
    gap: 2,
  },
  assignmentDueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  assignmentDueText: {
    fontSize: 12,
    fontWeight: '600',
  },
  assignmentXp: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.butterDark,
  },
  assignmentCta: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  assignmentCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
    ...Shadows.subtle,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyBody: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    maxWidth: 280,
  },
});
