import React, { useState, useEffect } from 'react';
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
  assessmentService,
  INITIAL_ASSESSMENT_QUESTIONS,
} from '../../../services/assessments/assessmentService';
import { learningService } from '../../../services/learning/learningService';
import { AssessmentQuestion, AssessmentResult, SubjectId } from '../../../types';

const SUBJECT_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

const formatLevelLabel = (lvl?: string) =>
  lvl ? lvl.charAt(0) + lvl.slice(1).toLowerCase() : 'Beginner';

export default function AssessmentScreen() {
  const [questions, setQuestions] = useState<AssessmentQuestion[]>(INITIAL_ASSESSMENT_QUESTIONS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<AssessmentResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showExitModal, setShowExitModal] = useState(false);

  const { settings } = useAccessibility();
  const { user, studentProfile } = useAuth();
  const { showSuccess } = useToast();

  const { recordInteraction } = useActiveLearningTracker({
    enabled:
      !results &&
      !isProcessing &&
      !showExitModal &&
      !studentProfile?.onboardingAssessmentCompleted,
    userId: user?.id,
    activityType: 'ASSESSMENT',
    referenceId: 'onboarding_assessment',
    timezone: studentProfile?.timezone,
  });

  useEffect(() => {
    assessmentService.getQuestions().then(setQuestions);
    if (studentProfile?.onboardingAssessmentCompleted) {
      if (studentProfile.onboardingAssessmentResult) {
        setResults(studentProfile.onboardingAssessmentResult);
      } else {
        assessmentService.getSavedOnboardingAssessment(user?.id).then((saved) => {
          if (saved?.result) setResults(saved.result);
        });
      }
    }
  }, [user?.id, studentProfile?.onboardingAssessmentCompleted, studentProfile?.onboardingAssessmentResult]);

  const currentQ = questions[currentIdx];
  const progressPercent = Math.round((currentIdx / questions.length) * 100);
  const selectedOpt = answers[currentQ?.id];

  const handleSelectOption = (optId: string) => {
    recordInteraction();
    if (submitError) setSubmitError(null);
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optId }));
  };

  const submitOnboardingAnswers = async () => {
    setSubmitError(null);
    setIsProcessing(true);
    await sessionTimeService.endActiveSession();
    try {
      const res = await assessmentService.submitOnboardingAssessment(user?.id, answers);
      setResults(res);
      void feedbackService.trigger('ASSESSMENT_COMPLETED');
      showSuccess('Onboarding Assessment Complete! ⭐', 'Your learning level is ready.');
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your assessment right now. Please check your connection and try again.';
      setSubmitError(message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNext = async () => {
    recordInteraction();
    if (currentIdx < questions.length - 1) {
      if (submitError) setSubmitError(null);
      setCurrentIdx((prev) => prev + 1);
    } else {
      await submitOnboardingAnswers();
    }
  };

  const handlePrevious = () => {
    recordInteraction();
    if (submitError) setSubmitError(null);
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  // --------------------------------------------------------------------------
  // RESULTS VIEW
  // --------------------------------------------------------------------------
  if (results) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.resultsContent} showsVerticalScrollIndicator={false}>
          <View style={styles.resultHeaderBadge}>
            <Ionicons name="sparkles" size={48} color={Colors.primary} />
          </View>

          <Text
            style={[
              styles.resultsTitle,
              { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Your Learning Profile
          </Text>

          <Text style={styles.resultsSubtitle}>
            Assigned Learning Level:{' '}
            <Text style={{ fontWeight: '800', color: Colors.primaryDark }}>
              {formatLevelLabel(results.recommendedLevel)}
            </Text>
          </Text>

          {/* Educational notice (Not a medical diagnosis) */}
          <View style={styles.medicalNoticeBox}>
            <Ionicons name="shield-checkmark" size={16} color={Colors.tealDark} style={{ marginRight: 6 }} />
            <Text style={styles.medicalNoticeText}>
              This is a personalized educational diagnostic, not a medical evaluation.
            </Text>
          </View>

          {/* Strengths Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🌟 Observed Strengths</Text>
            {results.personalizedStrengths.map((str, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.primary} style={{ marginRight: 8 }} />
                <Text style={styles.bulletText}>{str}</Text>
              </View>
            ))}
          </View>

          {/* Recommended Starting Plan */}
          <View style={[styles.card, { borderColor: Colors.blue }]}>
            <Text style={styles.cardTitle}>🎯 Recommended Learning Plan</Text>
            <Text style={styles.planTitle}>{results.recommendedStartingPath}</Text>
            <Text style={styles.planDesc}>
              Daily Pace: {results.suggestedDailyPaceMinutes} minutes of interactive visual blocks and calm word association.
            </Text>
          </View>

          <PrimaryButton
            title="GO TO MY LEARNING DASHBOARD"
            onPress={() => router.replace('/(student)/home')}
            size="large"
            style={{ width: '100%', marginTop: 12 }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------------------------------
  // PROCESSING VIEW
  // --------------------------------------------------------------------------
  if (isProcessing) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerBox}>
          <Ionicons name="sync" size={48} color={Colors.primary} />
          <Text style={styles.processingTitle}>Building your learning plan...</Text>
          <Text style={styles.processingDesc}>
            Analyzing answer patterns and adjusting recommended subject levels.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------------------------------
  // QUESTION FLOW
  // --------------------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container} onTouchStart={recordInteraction}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => setShowExitModal(true)}
          style={styles.closeBtn}
          accessibilityLabel="Pause assessment"
        >
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </Pressable>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.qCountText}>
              Question {currentIdx + 1} of {questions.length} •{' '}
              {currentQ ? SUBJECT_NAMES[currentQ.subjectId] : ''}
            </Text>
            <ProgressBar progressPercent={progressPercent} color={Colors.ink} height={8} showThumb />
          </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Audio Prompt */}
        {currentQ.audioPrompt ? (
          <AudioControl textToRead={currentQ.audioPrompt} label="Read Aloud 🔊" />
        ) : null}

        <Text
          style={[
            styles.questionText,
            { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
          ]}
        >
          {currentQ.question}
        </Text>

        {/* Options */}
        <View style={styles.optionsList}>
          {currentQ.options.map((opt) => {
            const isSelected = selectedOpt === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => handleSelectOption(opt.id)}
                style={[
                  styles.optionCard,
                  isSelected && styles.optionCardSelected,
                ]}
              >
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={24}
                  color={isSelected ? Colors.ink : Colors.textMuted}
                  style={{ marginRight: 12 }}
                />
                <Text
                  style={[
                    styles.optionText,
                    isSelected && { color: Colors.ink, fontWeight: '800' },
                  ]}
                >
                  {opt.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Calm Submission Error + Retry */}
      {submitError ? (
        <View style={styles.submitErrorBox} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Ionicons
            name="cloud-offline-outline"
            size={20}
            color={Colors.redDark}
            style={{ marginRight: 10, marginTop: 1 }}
          />
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.submitErrorTitle}>Could not save your assessment</Text>
            <Text style={styles.submitErrorText}>{submitError}</Text>
          </View>
          <SecondaryButton
            title="Retry"
            onPress={() => {
              void submitOnboardingAnswers();
            }}
            size="small"
            style={{ width: 84 }}
          />
        </View>
      ) : null}

      {/* Bottom Nav Footer */}
      <View style={styles.bottomNav}>
        {currentIdx > 0 ? (
          <SecondaryButton
            title="Previous"
            onPress={handlePrevious}
            size="medium"
            style={{ width: 110, marginRight: 8 }}
          />
        ) : null}

        <PrimaryButton
          title={currentIdx === questions.length - 1 ? 'FINISH' : 'NEXT QUESTION'}
          onPress={handleNext}
          disabled={!selectedOpt}
          size="medium"
          style={{ flex: 1 }}
        />
      </View>

      {/* Exit Confirmation Modal */}
      <ConfirmationModal
        visible={showExitModal}
        title="Pause assessment?"
        message="You can finish your diagnostic check at any time from your profile."
        confirmLabel="Exit Assessment"
        cancelLabel="Continue Check"
        confirmVariant="red"
        confirmStyle={{ backgroundColor: '#DC2626', borderColor: '#B91C1C' }}
        icon="pause-circle-outline"
        iconColor="#DC2626"
        onConfirm={async () => {
          await sessionTimeService.endActiveSession();
          setShowExitModal(false);
          router.replace('/(student)/home');
        }}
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
    ...Shadows.subtle,
  },
  qCountText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: 4,
    fontWeight: '700',
  },
  skipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  skipText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
  },
  questionText: {
    ...Typography.heading,
    color: Colors.ink,
    marginVertical: 16,
    lineHeight: 30,
  },
  optionsList: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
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
  optionText: {
    ...Typography.bodyLarge,
    color: Colors.ink,
    flex: 1,
  },
  bottomNav: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: Colors.background,
  },
  submitErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 4,
    padding: 14,
    borderRadius: Radius.xl,
    backgroundColor: Colors.redLight,
    borderWidth: 1.5,
    borderColor: Colors.redDark,
    ...Shadows.subtle,
  },
  submitErrorTitle: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.redDark,
  },
  submitErrorText: {
    ...Typography.small,
    color: Colors.ink,
    marginTop: 2,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  processingTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginTop: 16,
    marginBottom: 8,
  },
  processingDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  resultsContent: {
    padding: 24,
    alignItems: 'center',
  },
  resultHeaderBadge: {
    width: 88,
    height: 88,
    borderRadius: Radius.xxl,
    backgroundColor: Colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: Colors.ink,
  },
  resultsTitle: {
    ...Typography.display,
    color: Colors.ink,
    textAlign: 'center',
  },
  resultsSubtitle: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  medicalNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderLight,
    padding: 12,
    borderRadius: Radius.xl,
    marginBottom: 16,
    width: '100%',
  },
  medicalNoticeText: {
    ...Typography.small,
    color: Colors.lavenderDark,
    flex: 1,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bulletText: {
    ...Typography.body,
    color: Colors.textSecondary,
    flex: 1,
  },
  planTitle: {
    ...Typography.bodyLarge,
    fontWeight: '800',
    color: Colors.lavenderDark,
    marginBottom: 4,
  },
  planDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
