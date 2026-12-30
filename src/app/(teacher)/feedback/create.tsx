import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { sessionService } from '../../../services/sessions/sessionService';
import { TeacherSession } from '../../../types';

export default function CreateFeedbackScreen() {
  const { sessionId: paramSessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const isOnline = useIsOnline();
  const { showSuccess, showError } = useToast();

  const [pastSessions, setPastSessions] = useState<TeacherSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState(paramSessionId || '');
  const [engagementScore, setEngagementScore] = useState<number>(5);
  const [summary, setSummary] = useState('');
  const [strengths, setStrengths] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [recommendedTopic, setRecommendedTopic] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!isOnline) {
      setLoadingInit(false);
      return;
    }
    setInitError(null);
    try {
      const res = await sessionService.fetchSessions('past');
      if (res.error && !res.fromCache) {
        setInitError(res.error);
        setPastSessions([]);
      } else {
        const eligible = res.items.filter((s) => s.status !== 'CANCELLED');
        setPastSessions(eligible);
        const chosenId =
          paramSessionId && eligible.some((s) => s.id === paramSessionId)
            ? paramSessionId
            : eligible.find((s) => !s.feedback)?.id || eligible[0]?.id || '';
        setSelectedSessionId(chosenId);

        const chosenSession = eligible.find((s) => s.id === chosenId);
        if (chosenSession?.feedback) {
          setEngagementScore(chosenSession.feedback.engagementScore);
          setSummary(chosenSession.feedback.summary || '');
          setStrengths(chosenSession.feedback.strengths || '');
          setNextSteps(chosenSession.feedback.nextSteps || '');
          setRecommendedTopic(chosenSession.feedback.recommendedTopic || '');
        }
      }
    } catch (e: any) {
      setInitError(e?.message || 'Could not load past sessions.');
    } finally {
      setLoadingInit(false);
    }
  }, [isOnline, paramSessionId]);

  useFocusEffect(
    useCallback(() => {
      void loadSessions();
    }, [loadSessions])
  );

  const handleSelectSession = (sess: TeacherSession) => {
    setSelectedSessionId(sess.id);
    if (sess.feedback) {
      setEngagementScore(sess.feedback.engagementScore);
      setSummary(sess.feedback.summary || '');
      setStrengths(sess.feedback.strengths || '');
      setNextSteps(sess.feedback.nextSteps || '');
      setRecommendedTopic(sess.feedback.recommendedTopic || '');
    } else {
      setEngagementScore(5);
      setSummary('');
      setStrengths('');
      setNextSteps('');
      setRecommendedTopic('');
    }
  };

  const handleSubmit = async () => {
    if (!isOnline) {
      showError('Submitting feedback requires an internet connection.');
      return;
    }
    if (!selectedSessionId) {
      showError('Please choose a completed session first.');
      return;
    }
    if (!summary.trim()) {
      showError('Please write a brief summary for the student.');
      return;
    }

    setSubmitting(true);
    const res = await sessionService.submitFeedback(selectedSessionId, {
      summary: summary.trim(),
      strengths: strengths.trim() || undefined,
      nextSteps: nextSteps.trim() || undefined,
      recommendedTopic: recommendedTopic.trim() || undefined,
      engagementScore,
    });
    setSubmitting(false);

    if (!res.success) {
      showError(res.error || 'Could not submit session feedback.');
      return;
    }

    showSuccess('Feedback Saved!', 'Shared calmly with the student.');
    router.back();
  };

  const activeSession = pastSessions.find((s) => s.id === selectedSessionId) || null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Write Feedback"
        subtitle="Post-session reflection"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isOnline ? (
          <OfflineNoticeBar
            message="Writing session feedback requires an internet connection."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {loadingInit ? (
          <EmptyState
            title="Loading past sessions..."
            message="Checking your completed sessions."
          />
        ) : initError ? (
          <EmptyState
            title="Could not load sessions"
            message={initError}
            actionTitle="Try Again"
            onAction={() => {
              setLoadingInit(true);
              void loadSessions();
            }}
          />
        ) : pastSessions.length === 0 ? (
          <EmptyState
            title="No completed sessions yet"
            message="Session feedback can be written once a consultation finishes."
            actionTitle="Back to Sessions"
            onAction={() => router.back()}
          />
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>1. SELECT PAST SESSION</Text>
            <View style={styles.pillsGrid}>
              {pastSessions.map((sess) => {
                const isSelected = selectedSessionId === sess.id;
                return (
                  <Pressable
                    key={sess.id}
                    onPress={() => handleSelectSession(sess)}
                    style={[styles.pillBtn, isSelected && styles.pillBtnActive]}
                  >
                    <Text style={[styles.pillBtnText, isSelected && styles.pillBtnTextActive]}>
                      {sess.studentName} • {sess.date}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeSession ? (
              <Text style={styles.studentNameVal}>
                Session with {activeSession.studentName} ({activeSession.topic})
              </Text>
            ) : null}

            <Text style={styles.sectionLabel}>2. ENGAGEMENT SCORE (1 TO 5)</Text>
            <View style={styles.pillsGrid}>
              {[1, 2, 3, 4, 5].map((score) => {
                const isSelected = engagementScore === score;
                return (
                  <Pressable
                    key={score}
                    onPress={() => setEngagementScore(score)}
                    style={[styles.pillBtn, isSelected && styles.pillBtnActive]}
                  >
                    <Text style={[styles.pillBtnText, isSelected && styles.pillBtnTextActive]}>
                      {score} / 5
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Input
              label="Session Summary (Required)"
              placeholder="Share calm, encouraging notes about how the session went..."
              value={summary}
              onChangeText={setSummary}
              multiline
              numberOfLines={3}
              style={{ height: 80, textAlignVertical: 'top' }}
              containerStyle={{ marginTop: 8 }}
            />

            <Input
              label="Strengths Noticed (Optional)"
              placeholder="e.g. Steady pace and thoughtful number grouping"
              value={strengths}
              onChangeText={setStrengths}
            />

            <Input
              label="Gentle Next Steps (Optional)"
              placeholder="e.g. Practice 1 short counting lesson this week"
              value={nextSteps}
              onChangeText={setNextSteps}
            />

            <Input
              label="Recommended Topic (Optional)"
              placeholder="e.g. Skip Counting by 2s"
              value={recommendedTopic}
              onChangeText={setRecommendedTopic}
            />

            <PrimaryButton
              title="SUBMIT FEEDBACK"
              onPress={handleSubmit}
              loading={submitting}
              disabled={!isOnline || submitting || !selectedSessionId}
              size="large"
              style={{ marginTop: 12 }}
            />
          </View>
        )}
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  sectionLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 8,
    marginTop: 6,
  },
  studentNameVal: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 14,
  },
  pillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  pillBtn: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillBtnActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  pillBtnText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '700',
  },
  pillBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
