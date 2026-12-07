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
import {
  assessmentService,
  INITIAL_ASSESSMENT_QUESTIONS,
} from '../../../services/assessments/assessmentService';
import { AssessmentQuestion, AssessmentResult } from '../../../types';

export default function AssessmentScreen() {
  const [questions, setQuestions] = useState<AssessmentQuestion[]>(INITIAL_ASSESSMENT_QUESTIONS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<AssessmentResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const { settings } = useAccessibility();
  const { updateStudentProfile } = useAuth();
  const { showSuccess } = useToast();

  useEffect(() => {
    assessmentService.getQuestions().then(setQuestions);
  }, []);

  const currentQ = questions[currentIdx];
  const progressPercent = Math.round((currentIdx / questions.length) * 100);
  const selectedOpt = answers[currentQ?.id];

  const handleSelectOption = (optId: string) => {
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optId }));
  };

  const handleNext = async () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      // Complete!
      setIsProcessing(true);
      const res = await assessmentService.calculateResults(answers);
      await updateStudentProfile({ learningLevel: res.recommendedLevel });
      setIsProcessing(false);
      setResults(res);
      showSuccess('Diagnostic Complete! ⭐', `Calibrated learning level: ${res.recommendedLevel}`);
    }
  };

  const handlePrevious = () => {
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
            Calibrated level: <Text style={{ fontWeight: '800', color: Colors.primaryDark }}>{results.recommendedLevel}</Text>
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
    <SafeAreaView style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => setShowExitModal(true)}
          style={styles.closeBtn}
          accessibilityLabel="Pause assessment"
        >
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </Pressable>

        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={styles.qCountText}>
            Question {currentIdx + 1} of {questions.length}
          </Text>
          <ProgressBar progressPercent={progressPercent} color={Colors.primary} height={8} />
        </View>

        <Pressable
          onPress={handleNext}
          style={styles.skipBtn}
          accessibilityLabel="Skip question"
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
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
                  color={isSelected ? Colors.primaryDark : Colors.textMuted}
                  style={{ marginRight: 12 }}
                />
                <Text
                  style={[
                    styles.optionText,
                    isSelected && { color: Colors.primaryDark, fontWeight: '700' },
                  ]}
                >
                  {opt.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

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
        confirmVariant="neutral"
        icon="pause-circle-outline"
        iconColor={Colors.textSecondary}
        onConfirm={() => {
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
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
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
  },
  qCountText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: 4,
    fontWeight: '700',
  },
  skipBtn: {
    padding: 8,
  },
  skipText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
  },
  questionText: {
    ...Typography.heading,
    color: Colors.textPrimary,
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
  optionText: {
    ...Typography.bodyLarge,
    color: Colors.textPrimary,
    flex: 1,
  },
  bottomNav: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    backgroundColor: '#FFFFFF',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  processingTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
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
    width: 90,
    height: 90,
    borderRadius: Radius.full,
    backgroundColor: '#F0F9ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  resultsTitle: {
    ...Typography.display,
    color: Colors.textPrimary,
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
    backgroundColor: Colors.tealLight,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 16,
    width: '100%',
  },
  medicalNoticeText: {
    ...Typography.small,
    color: Colors.tealDark,
    flex: 1,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.subtle,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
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
    fontWeight: '700',
    color: Colors.blueDark,
    marginBottom: 4,
  },
  planDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});
