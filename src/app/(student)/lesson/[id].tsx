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
import * as Haptics from 'expo-haptics';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { AudioControl } from '../../../components/common/AudioControl';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import {
  learningService,
  MOCK_LESSONS,
} from '../../../services/learning/learningService';
import { Lesson, Activity, ActivityOption } from '../../../types';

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

  const { settings } = useAccessibility();
  const { studentProfile, updateStudentProfile } = useAuth();
  const { showSuccess } = useToast();

  useEffect(() => {
    learningService.getLesson(lessonId).then((l) => setLesson(l));
  }, [lessonId]);

  if (!lesson) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Preparing lesson...</Text>
      </SafeAreaView>
    );
  }

  const activities = lesson.activities;
  const currentActivity = activities[currentActivityIdx];
  const progressPercent = Math.round(((currentActivityIdx) / activities.length) * 100);

  const handleSelectOption = (optId: string) => {
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setSelectedOptionId(optId);
  };

  const handleCheckAnswer = () => {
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
      setTotalScoreXP((prev) => prev + currentActivity.xpValue);
      if (settings.hapticFeedback) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } else {
      if (settings.hapticFeedback) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
    }
    setViewState('FEEDBACK');
  };

  const handleContinueAfterFeedback = async () => {
    if (currentActivityIdx < activities.length - 1) {
      setCurrentActivityIdx((prev) => prev + 1);
      setSelectedOptionId(null);
      setFillWord(null);
      setMatchedPairs({});
      setSelectedLeftMatch(null);
      setViewState('QUESTION');
    } else {
      // Finished all activities!
      await learningService.completeLesson(lesson.id, 100);
      if (studentProfile) {
        await updateStudentProfile({
          totalXP: (studentProfile.totalXP || 420) + totalScoreXP + 10,
          completedActivitiesCount: (studentProfile.completedActivitiesCount || 28) + activities.length,
        });
      }
      setViewState('SUMMARY');
    }
  };

  const handleRetryCurrent = () => {
    setSelectedOptionId(null);
    setFillWord(null);
    setViewState('QUESTION');
  };

  // Exit dialog
  const handleExitConfirm = () => {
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
              <Text style={styles.rewardVal}>+{totalScoreXP + 10} XP</Text>
              <Text style={styles.rewardLabel}>Total Earned</Text>
            </View>

            <View style={styles.rewardItem}>
              <Ionicons name="flame" size={24} color="#FF7A00" />
              <Text style={styles.rewardVal}>6 Days</Text>
              <Text style={styles.rewardLabel}>Streak Boost</Text>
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
    <SafeAreaView style={styles.container}>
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
          <ProgressBar progressPercent={progressPercent} color={Colors.primary} height={10} />
        </View>

        <Pressable
          onPress={() => router.push('/(student)/ai/assistant')}
          accessibilityRole="button"
          accessibilityLabel="Ask AI tutor"
          style={styles.aiTutorBtn}
        >
          <Ionicons name="sparkles" size={18} color={Colors.purpleDark} />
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
                      color={isSelected ? Colors.primaryDark : Colors.textMuted}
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
            { backgroundColor: isCorrect ? '#EDF8E9' : '#FFF3E8' },
          ]}
        >
          <View style={styles.feedbackRow}>
            <Ionicons
              name={isCorrect ? 'checkmark-circle' : 'bulb'}
              size={36}
              color={isCorrect ? Colors.primaryDark : Colors.orangeDark}
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.feedbackTitle,
                  { color: isCorrect ? Colors.primaryDark : Colors.orangeDark },
                ]}
              >
                {isCorrect ? 'Great job! +10 XP 🎉' : 'Almost! Let’s explore another way 🌱'}
              </Text>
              <Text style={styles.feedbackExplanation}>{currentActivity.explanation}</Text>
            </View>
          </View>

          <View style={styles.feedbackButtons}>
            {!isCorrect ? (
              <SecondaryButton
                title="Try Again"
                onPress={handleRetryCurrent}
                size="medium"
                style={{ flex: 1, marginRight: 8 }}
              />
            ) : null}

            <PrimaryButton
              title="CONTINUE"
              onPress={handleContinueAfterFeedback}
              variant={isCorrect ? 'primary' : 'orange'}
              size="medium"
              style={{ flex: 1 }}
            />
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
        confirmVariant="neutral"
        icon="pause-circle-outline"
        iconColor={Colors.textSecondary}
        onConfirm={handleExitConfirm}
        onCancel={() => setShowExitModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: '#F3F4F6',
    marginRight: 12,
  },
  progressBarWrap: {
    flex: 1,
    marginRight: 12,
  },
  aiTutorBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.purpleLight,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  topicHeader: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  questionText: {
    ...Typography.heading,
    color: Colors.textPrimary,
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
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
    ...Shadows.subtle,
  },
  optionCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  optionCircle: {
    marginRight: 14,
  },
  optionText: {
    ...Typography.bodyLarge,
    color: Colors.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  optionTextSelected: {
    color: Colors.primaryDark,
    fontWeight: '700',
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
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  matchCardSelected: {
    borderColor: Colors.blue,
    backgroundColor: Colors.blueLight,
  },
  matchCardMatched: {
    borderColor: Colors.primary,
    backgroundColor: '#E5F9D3',
  },
  matchCardText: {
    ...Typography.bodyLarge,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  fillInWrap: {
    marginBottom: 20,
  },
  sentenceCard: {
    backgroundColor: '#F8F9FA',
    padding: 18,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  sentenceText: {
    ...Typography.title,
    color: Colors.textPrimary,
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
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    alignItems: 'center',
  },
  fillOptionChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  fillOptionText: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E5',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#FFE58F',
    marginTop: 8,
  },
  hintText: {
    ...Typography.caption,
    color: '#8A6200',
    flex: 1,
  },
  bottomFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    backgroundColor: '#FFFFFF',
  },
  feedbackSheet: {
    padding: 20,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 2,
    borderColor: Colors.border,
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
    color: Colors.textPrimary,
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
    width: 110,
    height: 110,
    borderRadius: Radius.full,
    backgroundColor: '#FFF9E5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFE58F',
    marginBottom: 20,
    ...Shadows.medium,
  },
  summaryTitle: {
    ...Typography.display,
    color: Colors.textPrimary,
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
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    width: '100%',
    maxWidth: 360,
    justifyContent: 'space-between',
    ...Shadows.subtle,
    marginBottom: 20,
  },
  rewardItem: {
    flex: 1,
    alignItems: 'center',
  },
  rewardVal: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    fontWeight: '800',
    marginTop: 4,
  },
  rewardLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  nextUpBox: {
    backgroundColor: Colors.tealLight,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
    width: '100%',
    maxWidth: 360,
  },
  nextUpTitle: {
    ...Typography.caption,
    color: Colors.tealDark,
    fontWeight: '800',
    marginBottom: 4,
  },
  nextUpText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
});
