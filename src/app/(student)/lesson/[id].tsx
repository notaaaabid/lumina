import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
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
  MOCK_LESSONS,
} from '../../../services/learning/learningService';
import { Lesson, Activity, ActivityOption, LearningLevel } from '../../../types';

export default function LessonPlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lessonId = id || 'lesson_math_2';

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [currentActivityIdx, setCurrentActivityIdx] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [fillWord, setFillWord] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});
  const [selectedLeftMatch, setSelectedLeftMatch] = useState<string | null>(null);

  // States: QUESTION | FEEDBACK | SUMMARY
  const [viewState, setViewState] = useState<'QUESTION' | 'FEEDBACK' | 'SUMMARY'>('QUESTION');
  const [isCorrect, setIsCorrect] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [totalScoreXP, setTotalScoreXP] = useState(0);

  const [earnedSummaryXP, setEarnedSummaryXP] = useState(0);
  const [summaryStreak, setSummaryStreak] = useState(0);
  const [lockedInfo, setLockedInfo] = useState<{
    reason?: 'LEVEL_LOCKED' | 'LESSON_LOCKED';
    requiredLevel: LearningLevel;
    currentLevel: LearningLevel;
    prerequisiteLessonTitle?: string;
  } | null>(null);

  const { settings } = useAccessibility();
  const { user, studentProfile } = useAuth();
  const { showSuccess } = useToast();

  const { recordInteraction } = useActiveLearningTracker({
    enabled: !lockedInfo && Boolean(lesson) && viewState !== 'SUMMARY' && !showExitModal,
    userId: user?.id,
    activityType: 'LESSON',
    referenceId: lesson?.id || lessonId,
    subjectId: lesson?.subjectId,
    timezone: studentProfile?.timezone,
  });

  useEffect(() => {
    let active = true;
    setLesson(null);
    setViewState('QUESTION');
    setSelectedOptionId(null);
    setFillWord(null);
    setMatchedPairs({});
    setSelectedLeftMatch(null);

    Promise.all([
      learningService.canAccessLesson(lessonId, user?.id),
      learningService.getLesson(lessonId),
      learningService.getLessonProgressById(user?.id, lessonId),
    ]).then(([access, l, savedProgress]) => {
      if (!active) return;
      if (!access.allowed || !l) {
        setLockedInfo({
          reason: access.reason || 'LESSON_LOCKED',
          requiredLevel: access.requiredLevel,
          currentLevel: access.currentLevel,
          prerequisiteLessonTitle: access.prerequisiteLessonTitle,
        });
        return;
      }
      setLockedInfo(null);
      setLesson(l);
      learningService.recordLessonOpened(user?.id, l);
      const resumeIdx =
        savedProgress &&
        savedProgress.status === 'IN_PROGRESS' &&
        savedProgress.currentActivityIndex < l.activities.length
          ? savedProgress.currentActivityIndex
          : 0;
      setCurrentActivityIdx(resumeIdx);
    });
    return () => {
      active = false;
    };
  }, [lessonId, user?.id]);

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

  if (!lesson) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Preparing lesson...</Text>
      </SafeAreaView>
    );
  }

  const activities = lesson.activities;
  const currentActivity = activities[currentActivityIdx];
  const progressPercent =
    viewState === 'FEEDBACK' && isCorrect
      ? Math.round(((currentActivityIdx + 1) / activities.length) * 100)
      : Math.round((currentActivityIdx / activities.length) * 100);

  const handleSelectOption = (optId: string) => {
    recordInteraction();
    setSelectedOptionId(optId);
  };

  const handleCheckAnswer = async () => {
    recordInteraction();
    let correct = false;

    if (currentActivity.type === 'MATCH') {
      correct = true; // Match completed
    } else if (currentActivity.type === 'FILL_IN') {
      correct = fillWord === currentActivity.fillInBlank?.correctWord;
    } else {
      correct = selectedOptionId === currentActivity.correctOptionId;
    }

    setIsCorrect(correct);
    if (correct) {
      void feedbackService.trigger('CORRECT_ANSWER');
      if (currentActivityIdx < activities.length - 1) {
        await learningService.startOrUpdateLessonProgress(user?.id, {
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

  const handleContinueAfterFeedback = async () => {
    recordInteraction();
    if (currentActivityIdx < activities.length - 1) {
      const nextIdx = currentActivityIdx + 1;
      setCurrentActivityIdx(nextIdx);
      setSelectedOptionId(null);
      setFillWord(null);
      setMatchedPairs({});
      setSelectedLeftMatch(null);
      setViewState('QUESTION');
      await learningService.startOrUpdateLessonProgress(user?.id, {
        lessonId: lesson.id,
        subjectId: lesson.subjectId,
        nodeId: lesson.nodeId,
        level: lesson.level,
        title: lesson.title,
        description: lesson.description,
        currentActivityIndex: nextIdx,
        completedActivitiesCount: nextIdx,
        totalActivities: activities.length,
      });
    } else {
      await sessionTimeService.endActiveSession();
      // Finished all activities — award centralized Lesson Completion XP (20 XP first valid completion)
      const result = await learningService.completeLesson(
        lesson.id,
        100,
        user?.id
      );
      setEarnedSummaryXP(result.xpEarned);
      setSummaryStreak(result.newStreak);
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
    }
  };

  const handleRetryCurrent = () => {
    recordInteraction();
    setSelectedOptionId(null);
    setFillWord(null);
    setViewState('QUESTION');
  };

  // Exit dialog
  const handleExitConfirm = async () => {
    await sessionTimeService.endActiveSession();
    setShowExitModal(false);
    router.back();
  };

  // --------------------------------------------------------------------------
  // SUMMARY VIEW
  // --------------------------------------------------------------------------
  if (viewState === 'SUMMARY') {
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

          <Text style={styles.summarySubtitle}>
            Wonderful focus and calm steady learning today.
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
              <Text style={styles.rewardVal}>3 Stars</Text>
              <Text style={styles.rewardLabel}>Mastery</Text>
            </View>
          </View>

          <View style={styles.nextUpBox}>
            <Text style={styles.nextUpTitle}>✨ Recommended Next Step</Text>
            <Text style={styles.nextUpText}>
              Keep the momentum going with English feelings & descriptive words.
            </Text>
          </View>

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
                subject: lesson.subjectId,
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
        {/* Topic Title */}
        <Text style={styles.topicHeader}>{lesson.title}</Text>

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
            <Text style={styles.matchPrompt}>Tap pairs to connect problem and total:</Text>
            <View style={styles.pairsRow}>
              <View style={styles.matchCol}>
                {currentActivity.matchingPairs.map((p) => {
                  const isSelected = selectedLeftMatch === p.id;
                  const isMatched = !!matchedPairs[p.id];
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setSelectedLeftMatch(p.id)}
                      style={[
                        styles.matchCard,
                        isSelected && styles.matchCardSelected,
                        isMatched && styles.matchCardMatched,
                      ]}
                    >
                      <Text style={styles.matchCardText}>{p.left}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.matchCol}>
                {currentActivity.matchingPairs.map((p) => {
                  const isMatched = Object.values(matchedPairs).includes(p.right);
                  return (
                    <Pressable
                      key={p.right}
                      onPress={() => {
                        if (selectedLeftMatch) {
                          setMatchedPairs((prev) => ({
                            ...prev,
                            [selectedLeftMatch]: p.right,
                          }));
                          setSelectedLeftMatch(null);
                        }
                      }}
                      style={[styles.matchCard, isMatched && styles.matchCardMatched]}
                    >
                      <Text style={styles.matchCardText}>{p.right}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : currentActivity.type === 'FILL_IN' && currentActivity.fillInBlank ? (
          <View style={styles.fillInWrap}>
            <View style={styles.sentenceCard}>
              <Text style={styles.sentenceText}>
                {currentActivity.fillInBlank.sentenceWithBlank.replace(
                  '[BLANK]',
                  fillWord ? `[ ${fillWord} ]` : '____'
                )}
              </Text>
            </View>

            <Text style={styles.pickWordLabel}>Choose the word:</Text>
            <View style={styles.fillOptionsRow}>
              {currentActivity.fillInBlank.options.map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => setFillWord(opt)}
                  style={[
                    styles.fillOptionChip,
                    fillWord === opt && styles.fillOptionChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.fillOptionText,
                      fillWord === opt && { color: '#FFFFFF', fontWeight: '800' },
                    ]}
                  >
                    {opt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          /* Multiple Choice / True-False / Image Choice Options */
          <View style={styles.optionsList}>
            {currentActivity.options?.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => handleSelectOption(opt.id)}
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

        {/* Calm Hint Box */}
        {currentActivity.hint && !settings.simpleInterface && (
          <View style={styles.hintBox}>
            <Ionicons name="bulb-outline" size={16} color="#8A6200" style={{ marginRight: 6 }} />
            <Text style={styles.hintText}>Tip: {currentActivity.hint}</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Action Footer */}
      {viewState === 'QUESTION' ? (
        <View style={styles.bottomFooter}>
          <PrimaryButton
            title="CHECK ANSWER"
            onPress={handleCheckAnswer}
            disabled={!selectedOptionId && !fillWord && Object.keys(matchedPairs).length === 0}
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
                onPress={handleContinueAfterFeedback}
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    paddingVertical: 14,
    alignItems: 'center',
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
  matchCardText: {
    ...Typography.bodyLarge,
    fontWeight: '700',
    color: Colors.ink,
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
