import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { AudioControl } from '../../../components/common/AudioControl';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useActiveLearningTracker } from '../../../hooks/useActiveLearningTracker';
import { sessionTimeService } from '../../../services/learning/sessionTimeService';
import { feedbackService } from '../../../services/feedback/feedbackService';
import {
  learningService,
  LessonAttemptPayload,
} from '../../../services/learning/learningService';
import { contentService } from '../../../services/learning/contentService';
import {
  ActiveQuestionTimer,
  buildSummarySubtitle,
  computeFirstTryScore,
  computeRecommendedNextStep,
  createActiveQuestionTimer,
  getQuestionTimerElapsedMs,
  getShuffledMatchRightItems,
  gradeFillInAnswer,
  gradeMatchPairs,
  gradeOrderSequence,
  isValidMatchActivity,
  parseValidOrderActivity,
  pauseQuestionTimer,
  prepareLessonSnapshot,
  resumeQuestionTimer,
} from '../../../services/learning/lessonActivityHelpers';
import { toBackendSubject } from '../../../utils/learningMappings';
import { formatIsoWithOffset } from '../../../utils/dateTime';
import { Activity, Lesson, LearningLevel } from '../../../types';

export default function LessonPlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rawLessonId = id || 'lesson_math_2';
  const lessonId = learningService.resolveCanonicalLessonId(rawLessonId);

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [openSeed, setOpenSeed] = useState<string>('');
  const [currentActivityIdx, setCurrentActivityIdx] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [fillWord, setFillWord] = useState<string | null>(null);
  const [selectedFillOptionId, setSelectedFillOptionId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});
  // Interactive state for MATCH, ORDER, FILL_IN, MULTIPLE_CHOICE, TRUE_FALSE
  const [selectedLeftMatch, setSelectedLeftMatch] = useState<string | null>(null);
  const [wrongMatchLeftIds, setWrongMatchLeftIds] = useState<string[]>([]);
  const [wrongMatchRightIds, setWrongMatchRightIds] = useState<string[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [hintRevealed, setHintRevealed] = useState(false);

  // States: QUESTION | FEEDBACK | SUMMARY
  const [viewState, setViewState] = useState<'QUESTION' | 'FEEDBACK' | 'SUMMARY'>('QUESTION');
  const [isCorrect, setIsCorrect] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const [earnedSummaryXP, setEarnedSummaryXP] = useState(0);
  const [summaryStreak, setSummaryStreak] = useState(0);
  const [summaryFirstTryCount, setSummaryFirstTryCount] = useState(0);
  const [summaryTotalCount, setSummaryTotalCount] = useState(0);
  const [summaryNextStep, setSummaryNextStep] = useState('');
  const [isCompleting, setIsCompleting] = useState(false);
  const [lockedInfo, setLockedInfo] = useState<{
    reason?: 'LEVEL_LOCKED' | 'LESSON_LOCKED';
    requiredLevel: LearningLevel;
    currentLevel: LearningLevel;
    prerequisiteLessonTitle?: string;
  } | null>(null);

  const sessionRunKeyRef = useRef<string>('');
  const attemptClientIdsRef = useRef<Record<string, string>>({});
  const questionTimerRef = useRef<ActiveQuestionTimer>(
    createActiveQuestionTimer(AppState.currentState === 'active')
  );
  const attemptsCountByActivityRef = useRef<Record<string, number>>({});
  const firstTryCorrectByActivityRef = useRef<Record<string, boolean>>({});
  const hintUsedByActivityRef = useRef<Record<string, boolean>>({});
  const completedActivityIdsRef = useRef<Record<string, boolean>>({});
  const attemptRecordsByActivityRef = useRef<Record<string, LessonAttemptPayload>>({});
  const completedCleanlyRef = useRef<boolean>(false);
  const midwayFlushedRef = useRef<boolean>(false);
  const currentLessonRef = useRef<Lesson | null>(null);
  const viewStateRef = useRef<'QUESTION' | 'FEEDBACK' | 'SUMMARY'>('QUESTION');

  const { settings } = useAccessibility();
  const { user, studentProfile } = useAuth();
  const userId = user?.id ?? null;
  const { showSuccess } = useToast();

  useEffect(() => {
    viewStateRef.current = viewState;
  }, [viewState]);

  const { recordInteraction } = useActiveLearningTracker({
    enabled: !lockedInfo && Boolean(lesson) && viewState !== 'SUMMARY' && !showExitModal,
    userId: userId ?? undefined,
    activityType: 'LESSON',
    referenceId: lesson?.id || lessonId,
    subjectId: lesson?.subjectId,
    lessonId: lesson?.id,
    lessonTitle: lesson?.title,
    timezone: studentProfile?.timezone,
  });

  // Pause & resume question response timer on background/foreground transitions
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        questionTimerRef.current = pauseQuestionTimer(questionTimerRef.current);
      } else if (viewStateRef.current === 'QUESTION') {
        questionTimerRef.current = resumeQuestionTimer(questionTimerRef.current);
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    sessionRunKeyRef.current = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    attemptClientIdsRef.current = {};
    attemptsCountByActivityRef.current = {};
    firstTryCorrectByActivityRef.current = {};
    hintUsedByActivityRef.current = {};
    completedActivityIdsRef.current = {};
    attemptRecordsByActivityRef.current = {};
    completedCleanlyRef.current = false;
    midwayFlushedRef.current = false;
    currentLessonRef.current = null;
    questionTimerRef.current = createActiveQuestionTimer(AppState.currentState === 'active');

    Promise.all([
      learningService.canAccessLesson(lessonId, userId ?? undefined),
      learningService.getLesson(lessonId),
      learningService.getLessonProgressById(userId ?? undefined, lessonId),
    ]).then(([access, l, savedProgress]) => {
      if (!active) return;
      setViewState('QUESTION');
      setSelectedOptionId(null);
      setFillWord(null);
      setSelectedFillOptionId(null);
      setMatchedPairs({});
      setSelectedLeftMatch(null);
      setWrongMatchLeftIds([]);
      setWrongMatchRightIds([]);
      setSelectedOrderIds([]);
      setHintRevealed(false);

      if (!access.allowed || !l) {
        setLesson(null);
        setLockedInfo({
          reason: access.reason || 'LESSON_LOCKED',
          requiredLevel: access.requiredLevel,
          currentLevel: access.currentLevel,
          prerequisiteLessonTitle: access.prerequisiteLessonTitle,
        });
        return;
      }

      // Safely filter out malformed MATCH / ORDER activities instead of crashing
      const validActivities: Activity[] = l.activities.filter((act) => {
        if (act.type === 'MATCH' && !isValidMatchActivity(act)) {
          if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.warn('[lesson] Skipping malformed MATCH activity', {
              lessonId: l.id,
              activityId: act.id,
            });
          }
          return false;
        }
        if (act.type === 'ORDER' && !parseValidOrderActivity(act).valid) {
          if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.warn('[lesson] Skipping malformed ORDER activity', {
              lessonId: l.id,
              activityId: act.id,
            });
          }
          return false;
        }
        return true;
      });

      const openRunKey = sessionRunKeyRef.current;
      const baseNormalized: Lesson = {
        ...l,
        activities: validActivities.length > 0 ? validActivities : l.activities,
      };
      // Snapshot the lesson at open time so mid-lesson edits apply on the next open
      const snapshotLesson = prepareLessonSnapshot(baseNormalized, openRunKey);
      currentLessonRef.current = snapshotLesson;
      setLockedInfo(null);
      setOpenSeed(openRunKey);
      setLesson(snapshotLesson);
      void learningService.recordLessonOpened(userId ?? undefined, snapshotLesson);
      void sessionTimeService.setCurrentLessonContext({
        userId: userId ?? undefined,
        lessonId: snapshotLesson.id,
        subjectId: snapshotLesson.subjectId,
      });
      const resumeIdx =
        savedProgress &&
        savedProgress.status === 'IN_PROGRESS' &&
        savedProgress.currentActivityIndex < snapshotLesson.activities.length
          ? savedProgress.currentActivityIndex
          : 0;
      for (let i = 0; i < resumeIdx; i += 1) {
        completedActivityIdsRef.current[snapshotLesson.activities[i].id] = true;
        firstTryCorrectByActivityRef.current[snapshotLesson.activities[i].id] = true;
      }
      setCurrentActivityIdx(resumeIdx);
      questionTimerRef.current = createActiveQuestionTimer(AppState.currentState === 'active');
    });

    return () => {
      active = false;
      const loadedLesson = currentLessonRef.current;
      const partialAttempts = Object.values(attemptRecordsByActivityRef.current);
      if (
        loadedLesson &&
        !completedCleanlyRef.current &&
        !midwayFlushedRef.current &&
        partialAttempts.length > 0
      ) {
        midwayFlushedRef.current = true;
        void learningService.recordMidwayAttempts({
          userId: userId ?? undefined,
          lessonId: loadedLesson.id,
          sessionRunKey: sessionRunKeyRef.current,
          attempts: partialAttempts,
        });
      }
    };
  }, [lessonId, userId]);

  const activities = useMemo(() => lesson?.activities || [], [lesson]);
  const currentActivity = activities[currentActivityIdx];

  const shuffledMatchRight = useMemo(() => {
    if (!currentActivity || currentActivity.type !== 'MATCH' || !currentActivity.matchingPairs) {
      return [];
    }
    const mode = currentActivity.optionOrder === 'RANDOM' ? 'RANDOM' : 'FIXED';
    const seedKey = mode === 'RANDOM' ? `${openSeed}:${currentActivity.id}` : currentActivity.id;
    return getShuffledMatchRightItems(seedKey, currentActivity.matchingPairs, mode);
  }, [currentActivity, openSeed]);

  const parsedOrder = useMemo(() => {
    if (!currentActivity || currentActivity.type !== 'ORDER') {
      return { valid: false, sortedItems: [], shuffledItems: [] };
    }
    const shuffleSeed =
      currentActivity.optionOrder === 'RANDOM' ? openSeed : undefined;
    return parseValidOrderActivity(currentActivity, shuffleSeed);
  }, [currentActivity, openSeed]);

  if (lockedInfo) {
    const isLevelLock = lockedInfo.reason === 'LEVEL_LOCKED';
    const levelName =
      lockedInfo.requiredLevel.charAt(0) + lockedInfo.requiredLevel.slice(1).toLowerCase();
    const curLevelName =
      lockedInfo.currentLevel.charAt(0) + lockedInfo.currentLevel.slice(1).toLowerCase();

    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Ionicons name="lock-closed" size={42} color={Colors.ink} style={{ marginBottom: 12 }} />
        <Text style={[styles.topicHeader, { fontSize: 18, marginBottom: 6 }]}>
          {isLevelLock ? `${levelName} Level Locked` : 'Lesson Locked'}
        </Text>
        <Text style={[styles.loadingText, { textAlign: 'center', paddingHorizontal: 28, marginBottom: 20 }]}>
          {isLevelLock
            ? `Complete your ${curLevelName} lessons across all four subjects to unlock this level.`
            : lockedInfo.prerequisiteLessonTitle
            ? `Complete "${lockedInfo.prerequisiteLessonTitle}" first to unlock this lesson.`
            : 'Complete the previous lesson in sequence to unlock this content.'}
        </Text>
        <PrimaryButton
          title="Back to Learn"
          onPress={() => router.replace('/(student)/learn')}
          size="medium"
          style={{ minWidth: 180 }}
        />
      </SafeAreaView>
    );
  }

  if (!lesson || !currentActivity) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Preparing lesson...</Text>
      </SafeAreaView>
    );
  }

  const completedStepsCount =
    viewState === 'FEEDBACK' && isCorrect
      ? Math.min(activities.length, currentActivityIdx + 1)
      : currentActivityIdx;
  const remainingCount = Math.max(0, activities.length - completedStepsCount);
  const progressPercent = Math.round(
    (completedStepsCount / Math.max(1, activities.length)) * 100
  );

  const handleSelectOption = (optId: string) => {
    recordInteraction();
    setSelectedOptionId(optId);
  };

  const handleToggleHint = () => {
    recordInteraction();
    if (!currentActivity.hint) return;
    setHintRevealed((prev) => {
      const next = !prev;
      if (next) {
        hintUsedByActivityRef.current[currentActivity.id] = true;
      }
      return next;
    });
  };

  const isCheckEnabled = (() => {
    if (currentActivity.type === 'MATCH') {
      const totalPairs = currentActivity.matchingPairs?.length || 0;
      return totalPairs > 0 && Object.keys(matchedPairs).length === totalPairs;
    }
    if (currentActivity.type === 'ORDER') {
      return parsedOrder.valid && selectedOrderIds.length === parsedOrder.sortedItems.length;
    }
    if (currentActivity.type === 'FILL_IN') {
      return Boolean(selectedFillOptionId || fillWord);
    }
    return Boolean(selectedOptionId);
  })();

  const handleCheckAnswer = async () => {
    recordInteraction();
    let correct = false;
    let nextWrongLeftIds: string[] = [];
    let nextWrongRightIds: string[] = [];

    if (currentActivity.type === 'MATCH' && currentActivity.matchingPairs) {
      const matchGrade = gradeMatchPairs(currentActivity.matchingPairs, matchedPairs);
      correct = matchGrade.isCorrect;
      nextWrongLeftIds = matchGrade.wrongLeftIds;
      nextWrongRightIds = matchGrade.wrongRightIds;
    } else if (currentActivity.type === 'ORDER') {
      const orderGrade = gradeOrderSequence(parsedOrder.sortedItems, selectedOrderIds);
      correct = orderGrade.isCorrect;
    } else if (currentActivity.type === 'FILL_IN' && currentActivity.fillInBlank) {
      correct = gradeFillInAnswer(
        currentActivity.fillInBlank,
        selectedFillOptionId,
        fillWord
      );
    } else {
      correct = selectedOptionId === currentActivity.correctOptionId;
    }

    setWrongMatchLeftIds(nextWrongLeftIds);
    setWrongMatchRightIds(nextWrongRightIds);

    const prevCount = attemptsCountByActivityRef.current[currentActivity.id] || 0;
    const nextCount = prevCount + 1;
    attemptsCountByActivityRef.current[currentActivity.id] = nextCount;

    if (prevCount === 0) {
      firstTryCorrectByActivityRef.current[currentActivity.id] = correct;
    }

    // Wrong answers automatically display the hint on feedback
    if (!correct && currentActivity.hint) {
      hintUsedByActivityRef.current[currentActivity.id] = true;
    }
    const hintUsed = Boolean(hintUsedByActivityRef.current[currentActivity.id]);

    if (correct) {
      questionTimerRef.current = pauseQuestionTimer(questionTimerRef.current);
      completedActivityIdsRef.current[currentActivity.id] = true;
    }
    const responseTimeMs = getQuestionTimerElapsedMs(questionTimerRef.current);

    if (!attemptClientIdsRef.current[currentActivity.id]) {
      attemptClientIdsRef.current[currentActivity.id] =
        `att_${sessionRunKeyRef.current}_${currentActivity.id}`;
    }
    const stableAttemptId = attemptClientIdsRef.current[currentActivity.id];
    const firstTryIsCorrect = Boolean(firstTryCorrectByActivityRef.current[currentActivity.id]);
    const attemptNow = new Date();

    // Update the single telemetry record for this activity (never duplicate rows on retries)
    attemptRecordsByActivityRef.current[currentActivity.id] = {
      id: stableAttemptId,
      lessonId: learningService.resolveCanonicalLessonId(lesson.id),
      activityId: currentActivity.id,
      topic: lesson.title,
      subject: toBackendSubject(lesson.subjectId),
      lessonTitle: lesson.title,
      isCorrect: firstTryIsCorrect,
      attemptsCount: nextCount,
      hintUsed,
      responseTimeMs,
      createdAt: formatIsoWithOffset(attemptNow, studentProfile?.timezone),
    };

    setIsCorrect(correct);
    if (correct) {
      void feedbackService.trigger('CORRECT_ANSWER');
      if (currentActivityIdx < activities.length - 1) {
        await learningService.startOrUpdateLessonProgress(userId ?? undefined, {
          lessonId: lesson.id,
          subjectId: lesson.subjectId,
          nodeId: lesson.nodeId,
          level: lesson.level,
          title: lesson.title,
          description: lesson.description,
          currentActivityIndex: currentActivityIdx + 1,
          completedActivitiesCount: currentActivityIdx + 1,
          totalActivities: activities.length,
        });
      }
    } else {
      void feedbackService.trigger('INCORRECT_ANSWER');
    }
    setViewState('FEEDBACK');
  };

  const submitLessonCompletion = async () => {
    // Mastery gate: never complete if any activity is unanswered or wrong
    const allActivitiesMastered = activities.every(
      (act) => completedActivityIdsRef.current[act.id] === true
    );
    if (!allActivitiesMastered) {
      setViewState('QUESTION');
      return;
    }

    setIsCompleting(true);
    try {
      await sessionTimeService.endActiveSession();
      const { total, firstTryCount, scorePercent } = computeFirstTryScore(
        activities,
        firstTryCorrectByActivityRef.current
      );

      completedCleanlyRef.current = true;
      midwayFlushedRef.current = true;

      const result = await learningService.completeLesson(
        lesson.id,
        scorePercent,
        userId ?? undefined,
        Object.values(attemptRecordsByActivityRef.current)
      );

      const [unlockedNextLesson, sameLevelLessons] = await Promise.all([
        result.unlockedNextLessonId
          ? learningService.getLesson(result.unlockedNextLessonId)
          : Promise.resolve(null),
        contentService.getActiveLessons(
          { subjectId: lesson.subjectId, level: lesson.level },
          userId ?? undefined
        ),
      ]);

      setEarnedSummaryXP(result.xpEarned);
      setSummaryStreak(result.newStreak);
      setSummaryFirstTryCount(firstTryCount);
      setSummaryTotalCount(total);
      setSummaryNextStep(
        computeRecommendedNextStep({
          lesson,
          unlockedNextLessonId: result.unlockedNextLessonId,
          unlockedNextLesson,
          sameLevelLessons,
          unlockedNextLevel: result.unlockedNextLevel,
          journeyCompleted: result.journeyCompleted,
        })
      );

      if (result.unlockedNextLevel) {
        void feedbackService.trigger('MILESTONE_REACHED');
        const nextLabel =
          result.unlockedNextLevel.charAt(0) +
          result.unlockedNextLevel.slice(1).toLowerCase();
        showSuccess('Level Unlocked! 🎉', `You unlocked ${nextLabel} level!`);
      } else if (result.journeyCompleted) {
        void feedbackService.trigger('MILESTONE_REACHED');
        showSuccess('Journey Mastered! 🏆', 'All three learning levels completed across every subject!');
      } else {
        void feedbackService.trigger('LESSON_COMPLETED');
      }
      setViewState('SUMMARY');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleContinueAfterFeedback = async () => {
    recordInteraction();
    if (!isCorrect) return;
    if (currentActivityIdx < activities.length - 1) {
      const nextIdx = currentActivityIdx + 1;
      setCurrentActivityIdx(nextIdx);
      setSelectedOptionId(null);
      setFillWord(null);
      setSelectedFillOptionId(null);
      setMatchedPairs({});
      setSelectedLeftMatch(null);
      setWrongMatchLeftIds([]);
      setWrongMatchRightIds([]);
      setSelectedOrderIds([]);
      setHintRevealed(false);
      questionTimerRef.current = createActiveQuestionTimer(AppState.currentState === 'active');
      setViewState('QUESTION');
    } else {
      await submitLessonCompletion();
    }
  };

  const handleRetryCurrent = () => {
    recordInteraction();
    setSelectedOptionId(null);
    setFillWord(null);
    setSelectedFillOptionId(null);
    setMatchedPairs({});
    setSelectedLeftMatch(null);
    setWrongMatchLeftIds([]);
    setWrongMatchRightIds([]);
    setSelectedOrderIds([]);
    // Keep questionTimerRef running across retries so responseTimeMs spans first appear -> correct answer
    questionTimerRef.current = resumeQuestionTimer(questionTimerRef.current);
    setViewState('QUESTION');
  };

  // Exit dialog (midway exit flushes accumulated attempts without completing the lesson)
  const handleExitConfirm = async () => {
    questionTimerRef.current = pauseQuestionTimer(questionTimerRef.current);
    const partialAttempts = Object.values(attemptRecordsByActivityRef.current);
    if (!completedCleanlyRef.current && !midwayFlushedRef.current && partialAttempts.length > 0) {
      midwayFlushedRef.current = true;
      await learningService.recordMidwayAttempts({
        userId: userId ?? undefined,
        lessonId: lesson.id,
        sessionRunKey: sessionRunKeyRef.current,
        attempts: partialAttempts,
      });
    }
    await sessionTimeService.endActiveSession();
    setShowExitModal(false);
    router.back();
  };

  // --------------------------------------------------------------------------
  // SUMMARY VIEW
  // --------------------------------------------------------------------------
  if (viewState === 'SUMMARY') {
    const firstTryAccuracySubtitle = buildSummarySubtitle(summaryTotalCount, summaryFirstTryCount);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.summaryWrap}>
          <View style={styles.trophyCircle}>
            <Ionicons name="trophy" size={60} color="#FFB800" />
          </View>

          <Text
            style={[
              styles.summaryTitle,
              { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Lesson Completed! 🎉
          </Text>

          <Text
            style={[
              styles.summarySubtitle,
              { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
            ]}
          >
            {firstTryAccuracySubtitle}
          </Text>

          <View style={styles.rewardCard}>
            <View style={styles.rewardItem}>
              <Ionicons name="flash" size={24} color="#FFB800" />
              <Text style={styles.rewardVal}>+{earnedSummaryXP} XP</Text>
              <Text style={styles.rewardLabel}>
                {earnedSummaryXP === 0 ? 'Already Earned' : 'Total Earned'}
              </Text>
            </View>

            <View style={styles.rewardItem}>
              <Ionicons name="flame" size={24} color="#FF7A00" />
              <Text style={styles.rewardVal}>
                {summaryStreak} {summaryStreak === 1 ? 'Day' : 'Days'}
              </Text>
              <Text style={styles.rewardLabel}>Daily Streak</Text>
            </View>

            <View style={styles.rewardItem}>
              <Ionicons name="star" size={24} color={Colors.yellow} />
              <Text style={styles.rewardVal}>
                {summaryFirstTryCount}/{summaryTotalCount}
              </Text>
              <Text style={styles.rewardLabel}>First Try</Text>
            </View>
          </View>

          {summaryNextStep ? (
            <View style={styles.nextUpBox}>
              <Text style={styles.nextUpTitle}>✨ Recommended Next Step</Text>
              <Text
                style={[
                  styles.nextUpText,
                  { fontSize: Typography.body.fontSize * settings.textScaleMultiplier },
                ]}
              >
                {summaryNextStep}
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            title="CONTINUE"
            onPress={() => router.replace('/(student)/learn')}
            size="large"
            style={{ width: '100%', maxWidth: 360, marginTop: 24 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------------------------------
  // ACTIVE ACTIVITY VIEW
  // --------------------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container} onTouchStart={recordInteraction}>
      {/* Top Header with Exit & Progress Bar */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => setShowExitModal(true)}
          accessibilityRole="button"
          accessibilityLabel="Close lesson"
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </Pressable>

        <View style={styles.progressBarWrap}>
          <ProgressBar progressPercent={progressPercent} color={Colors.ink} height={8} showThumb />
        </View>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/(student)/ai/assistant',
              params: {
                subject: toBackendSubject(lesson.subjectId),
                lessonId: learningService.resolveCanonicalLessonId(lesson.id),
                topic: lesson.title,
              },
            })
          }
          accessibilityRole="button"
          accessibilityLabel="Ask AI tutor"
          style={styles.aiTutorBtn}
        >
          <Ionicons name="sparkles" size={18} color={Colors.lavenderDark} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Topic Title & Remaining Step Counter */}
        <View style={styles.stepHeaderRow}>
          <Text style={[styles.topicHeader, { flex: 1 }]}>{lesson.title}</Text>
          <Text style={styles.stepCounterText}>
            Step {Math.min(currentActivityIdx + 1, activities.length)} of {activities.length} ·{' '}
            {remainingCount} remaining
          </Text>
        </View>

        {/* Audio instructions control */}
        {currentActivity.promptAudioText ? (
          <AudioControl
            textToRead={currentActivity.promptAudioText}
            label="Listen to Question 🔊"
          />
        ) : null}

        {/* Question Text */}
        <Text
          style={[
            styles.questionText,
            { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
          ]}
        >
          {currentActivity.question}
        </Text>

        {/* Activity Presentation */}
        {currentActivity.type === 'MATCH' && currentActivity.matchingPairs ? (
          <View style={styles.matchWrap}>
            <Text style={styles.matchPrompt}>
              Tap a left item, then its matching right item (tap a paired item to undo):
            </Text>
            <View style={styles.pairsRow}>
              <View style={styles.matchCol}>
                {currentActivity.matchingPairs.map((p) => {
                  const isSelected = selectedLeftMatch === p.id;
                  const pairedRightId = matchedPairs[p.id];
                  const pairedRightObj = pairedRightId
                    ? currentActivity.matchingPairs?.find((item) => item.id === pairedRightId)
                    : undefined;
                  const pairIdx = pairedRightId
                    ? Object.keys(matchedPairs).indexOf(p.id) + 1
                    : null;
                  const isWrong =
                    viewState === 'FEEDBACK' && !isCorrect && wrongMatchLeftIds.includes(p.id);
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        if (viewState !== 'QUESTION') return;
                        recordInteraction();
                        if (pairedRightId) {
                          setMatchedPairs((prev) => {
                            const next = { ...prev };
                            delete next[p.id];
                            return next;
                          });
                          setSelectedLeftMatch(null);
                          return;
                        }
                        setSelectedLeftMatch((curr) => (curr === p.id ? null : p.id));
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.left}${pairedRightObj ? `, paired with ${pairedRightObj.right}` : ''}`}
                      style={[
                        styles.matchCard,
                        isSelected && styles.matchCardSelected,
                        Boolean(pairedRightId) && !isWrong && styles.matchCardMatched,
                        isWrong && styles.matchCardWrong,
                      ]}
                    >
                      <Text
                        style={[
                          styles.matchCardText,
                          { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
                        ]}
                      >
                        {p.left}
                      </Text>
                      {pairIdx ? (
                        <View style={styles.pairBadge}>
                          <Text style={styles.pairBadgeText}>{pairIdx}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.matchCol}>
                {shuffledMatchRight.map((p) => {
                  const pairedEntry = Object.entries(matchedPairs).find(
                    ([, val]) => val === p.id
                  );
                  const pairIdx = pairedEntry
                    ? Object.keys(matchedPairs).indexOf(pairedEntry[0]) + 1
                    : null;
                  const isWrong =
                    viewState === 'FEEDBACK' &&
                    !isCorrect &&
                    wrongMatchRightIds.includes(p.id);
                  return (
                    <Pressable
                      key={`${p.id}_r`}
                      onPress={() => {
                        if (viewState !== 'QUESTION') return;
                        recordInteraction();
                        if (selectedLeftMatch) {
                          setMatchedPairs((prev) => {
                            const next: Record<string, string> = {};
                            for (const [k, v] of Object.entries(prev)) {
                              if (v !== p.id) {
                                next[k] = v;
                              }
                            }
                            next[selectedLeftMatch] = p.id;
                            return next;
                          });
                          setSelectedLeftMatch(null);
                        } else if (pairedEntry) {
                          const leftKeyToUndo = pairedEntry[0];
                          setMatchedPairs((prev) => {
                            const next = { ...prev };
                            delete next[leftKeyToUndo];
                            return next;
                          });
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.right}${pairIdx ? `, paired ${pairIdx}` : ''}`}
                      style={[
                        styles.matchCard,
                        Boolean(pairedEntry) && !isWrong && styles.matchCardMatched,
                        isWrong && styles.matchCardWrong,
                      ]}
                    >
                      <Text
                        style={[
                          styles.matchCardText,
                          { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
                        ]}
                      >
                        {p.right}
                      </Text>
                      {pairIdx ? (
                        <View style={styles.pairBadge}>
                          <Text style={styles.pairBadgeText}>{pairIdx}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : currentActivity.type === 'ORDER' && parsedOrder.valid ? (
          <View style={styles.orderWrap}>
            <Text style={styles.matchPrompt}>
              Tap the cards in order from first to last (tap a numbered card to undo):
            </Text>
            <View style={styles.optionsList}>
              {parsedOrder.shuffledItems.map((item) => {
                const orderPosition = selectedOrderIds.indexOf(item.id);
                const isSelected = orderPosition >= 0;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (viewState !== 'QUESTION') return;
                      recordInteraction();
                      setSelectedOrderIds((prev) =>
                        prev.includes(item.id)
                          ? prev.filter((idVal) => idVal !== item.id)
                          : [...prev, item.id]
                      );
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.text}${isSelected ? `, position ${orderPosition + 1}` : ''}`}
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.orderCard,
                      isSelected && styles.optionCardSelected,
                    ]}
                  >
                    <View
                      style={[
                        styles.orderNumberBadge,
                        isSelected && styles.orderNumberBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderNumberText,
                          isSelected && { color: '#FFFFFF' },
                        ]}
                      >
                        {isSelected ? orderPosition + 1 : '·'}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                        { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
                      ]}
                    >
                      {item.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : currentActivity.type === 'FILL_IN' && currentActivity.fillInBlank ? (
          <View style={styles.fillInWrap}>
            <View style={styles.sentenceCard}>
              <Text
                style={[
                  styles.sentenceText,
                  { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
                ]}
              >
                {currentActivity.fillInBlank.sentenceWithBlank.replace(
                  '[BLANK]',
                  fillWord ? `[ ${fillWord} ]` : '____'
                )}
              </Text>
            </View>

            <Text style={styles.pickWordLabel}>Choose the word:</Text>
            <View style={styles.fillOptionsRow}>
              {(currentActivity.fillInBlank.optionItems ||
                currentActivity.fillInBlank.options.map((text, idx) => ({
                  id: `opt_${idx}_${text}`,
                  text,
                }))
              ).map((opt) => {
                const isSelected = selectedFillOptionId
                  ? selectedFillOptionId === opt.id
                  : fillWord === opt.text;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      if (viewState !== 'QUESTION') return;
                      recordInteraction();
                      setSelectedFillOptionId(opt.id);
                      setFillWord(opt.text);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={opt.text}
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.fillOptionChip,
                      isSelected && styles.fillOptionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.fillOptionText,
                        { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
                        isSelected && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                    >
                      {opt.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          /* Multiple Choice / True-False Options */
          <View style={styles.optionsList}>
            {currentActivity.options?.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    if (viewState !== 'QUESTION') return;
                    handleSelectOption(opt.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={opt.text}
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.optionCard,
                    isSelected && styles.optionCardSelected,
                  ]}
                >
                  <View style={styles.optionCircle}>
                    <Ionicons
                      name={
                        isSelected ? 'checkmark-circle' : (opt.iconName as any) || 'ellipse-outline'
                      }
                      size={22}
                      color={isSelected ? Colors.ink : Colors.textMuted}
                    />
                  </View>
                  <Text
                    style={[
                      styles.optionText,
                      isSelected && styles.optionTextSelected,
                      { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
                    ]}
                  >
                    {opt.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Optional Calm Hint Toggle */}
        {currentActivity.hint ? (
          hintRevealed ? (
            <View style={styles.hintBox}>
              <Ionicons name="bulb-outline" size={16} color="#8A6200" style={{ marginRight: 6 }} />
              <Text
                style={[
                  styles.hintText,
                  { fontSize: Typography.caption.fontSize * settings.textScaleMultiplier },
                ]}
              >
                Tip: {currentActivity.hint}
              </Text>
            </View>
          ) : viewState === 'QUESTION' ? (
            <Pressable
              onPress={handleToggleHint}
              accessibilityRole="button"
              accessibilityLabel="Need a hint"
              style={styles.needHintBtn}
            >
              <Ionicons name="bulb-outline" size={15} color="#8A6200" style={{ marginRight: 6 }} />
              <Text style={styles.needHintText}>Need a hint?</Text>
            </Pressable>
          ) : null
        ) : null}
      </ScrollView>

      {/* Bottom Action Footer */}
      {viewState === 'QUESTION' ? (
        <View style={styles.bottomFooter}>
          <PrimaryButton
            title="CHECK ANSWER"
            onPress={() => {
              void handleCheckAnswer();
            }}
            disabled={!isCheckEnabled}
            size="large"
          />
        </View>
      ) : (
        /* Feedback Bottom Sheet */
        <View
          style={[
            styles.feedbackSheet,
            { backgroundColor: isCorrect ? Colors.mintLight : Colors.butterLight },
          ]}
        >
          <View style={styles.feedbackRow}>
            <Ionicons
              name={isCorrect ? 'checkmark-circle' : 'bulb'}
              size={34}
              color={isCorrect ? Colors.mintDark : Colors.butterDark}
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.feedbackTitle,
                  { color: isCorrect ? Colors.mintDark : Colors.ink },
                ]}
              >
                {isCorrect ? 'Great job! Step completed 🎉' : 'Almost! Let’s try that step again 🌱'}
              </Text>
              <Text style={styles.feedbackExplanation}>
                {isCorrect ? currentActivity.explanation : currentActivity.hint}
              </Text>
            </View>
          </View>

          <View style={styles.feedbackButtons}>
            {!isCorrect ? (
              <PrimaryButton
                title="Try Again"
                onPress={handleRetryCurrent}
                variant="orange"
                size="medium"
                style={{ flex: 1 }}
              />
            ) : (
              <PrimaryButton
                title="CONTINUE"
                onPress={() => {
                  void handleContinueAfterFeedback();
                }}
                loading={isCompleting}
                disabled={isCompleting}
                variant="primary"
                size="medium"
                style={{ flex: 1 }}
              />
            )}
          </View>
        </View>
      )}

      {/* Exit Confirmation Dialog */}
      <ConfirmationModal
        visible={showExitModal}
        title="Leave this lesson?"
        message="Your progress so far is saved. You can jump back in whenever you are ready."
        confirmLabel="Leave Lesson"
        cancelLabel="Keep Going"
        confirmVariant="red"
        confirmStyle={{ backgroundColor: '#DC2626', borderColor: '#B91C1C' }}
        icon="pause-circle-outline"
        iconColor="#DC2626"
        onConfirm={handleExitConfirm}
        onCancel={() => setShowExitModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'space-between',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 12,
    ...Shadows.subtle,
  },
  progressBarWrap: {
    flex: 1,
    marginRight: 12,
  },
  aiTutorBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    borderWidth: 1,
    borderColor: Colors.lavender,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  topicHeader: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  questionText: {
    ...Typography.heading,
    color: Colors.ink,
    marginBottom: 20,
    lineHeight: 30,
  },
  optionsList: {
    gap: 12,
    marginBottom: 20,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
    ...Shadows.card,
  },
  optionCardSelected: {
    borderColor: Colors.ink,
    borderWidth: 2,
    backgroundColor: Colors.lavenderSoft,
  },
  optionCircle: {
    marginRight: 14,
  },
  optionText: {
    ...Typography.bodyLarge,
    color: Colors.ink,
    fontWeight: '600',
    flex: 1,
  },
  optionTextSelected: {
    color: Colors.ink,
    fontWeight: '800',
  },
  matchWrap: {
    marginBottom: 20,
  },
  matchPrompt: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  pairsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  matchCol: {
    flex: 1,
    gap: 10,
  },
  matchCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    gap: 8,
    ...Shadows.subtle,
  },
  matchCardSelected: {
    borderColor: Colors.ink,
    backgroundColor: Colors.lavenderLight,
  },
  matchCardMatched: {
    borderColor: Colors.mintDark,
    backgroundColor: Colors.mintLight,
  },
  matchCardWrong: {
    borderColor: Colors.butterDark,
    backgroundColor: Colors.butterLight,
  },
  matchCardText: {
    ...Typography.bodyLarge,
    fontWeight: '700',
    color: Colors.ink,
    textAlign: 'center',
    flexShrink: 1,
  },
  pairBadge: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pairBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  orderWrap: {
    marginBottom: 20,
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 58,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
    ...Shadows.card,
  },
  orderNumberBadge: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  orderNumberBadgeActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  orderNumberText: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  stepCounterText: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  needHintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.butterLight,
    borderWidth: 1,
    borderColor: Colors.butter,
    marginTop: 4,
  },
  needHintText: {
    ...Typography.caption,
    color: Colors.butterDark,
    fontWeight: '700',
  },
  fillInWrap: {
    marginBottom: 20,
  },
  sentenceCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  sentenceText: {
    ...Typography.title,
    color: Colors.ink,
    lineHeight: 28,
  },
  pickWordLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  fillOptionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fillOptionChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingVertical: 12,
    alignItems: 'center',
  },
  fillOptionChipActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  fillOptionText: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    padding: 12,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.butter,
    marginTop: 8,
  },
  hintText: {
    ...Typography.caption,
    color: Colors.butterDark,
    flex: 1,
  },
  bottomFooter: {
    padding: 16,
    backgroundColor: Colors.background,
  },
  feedbackSheet: {
    padding: 20,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    borderTopWidth: 1.5,
    borderColor: Colors.ink,
    ...Shadows.medium,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  feedbackTitle: {
    ...Typography.title,
    marginBottom: 4,
  },
  feedbackExplanation: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 22,
  },
  feedbackButtons: {
    flexDirection: 'row',
    width: '100%',
  },
  summaryWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  trophyCircle: {
    width: 104,
    height: 104,
    borderRadius: Radius.full,
    backgroundColor: Colors.butter,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.ink,
    marginBottom: 20,
    ...Shadows.medium,
  },
  summaryTitle: {
    ...Typography.display,
    color: Colors.ink,
    textAlign: 'center',
    marginBottom: 6,
  },
  summarySubtitle: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  rewardCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    width: '100%',
    maxWidth: 360,
    justifyContent: 'space-between',
    ...Shadows.card,
    marginBottom: 18,
  },
  rewardItem: {
    flex: 1,
    alignItems: 'center',
  },
  rewardVal: {
    ...Typography.subtitle,
    color: Colors.ink,
    fontWeight: '800',
    marginTop: 4,
  },
  rewardLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  nextUpBox: {
    backgroundColor: Colors.lavenderLight,
    padding: 16,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.lavender,
    width: '100%',
    maxWidth: 360,
  },
  nextUpTitle: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '800',
    marginBottom: 4,
  },
  nextUpText: {
    ...Typography.body,
    color: Colors.ink,
  },
});
