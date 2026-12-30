import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { EmptyState } from '../../../components/common/EmptyState';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { sessionService } from '../../../services/sessions/sessionService';
import { TeacherSession } from '../../../types';
import { formatDisplayDayTime } from '../../../utils/dateTime';

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = id || '';
  const isOnline = useIsOnline();

  const [session, setSession] = useState<TeacherSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { settings } = useAccessibility();

  const loadSession = useCallback(async () => {
    if (!sessionId) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const s = await sessionService.getSessionById(sessionId);
      setSession(s || null);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load session details.');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadSession();
    });
    return () => {
      active = false;
    };
  }, [loadSession]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSession();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Session Details" showBack />
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={styles.subLabel}>Loading session details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (errorMsg) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Session Details" showBack />
        <View style={{ padding: 24 }}>
          <EmptyState
            title="Could not load session"
            message={errorMsg}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadSession();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Session Details" showBack />
        <View style={{ padding: 24 }}>
          <EmptyState
            title="Session not found"
            message="We could not locate this consultation record."
            actionTitle="Back to My Sessions"
            onAction={() => router.replace('/(student)/teachers?tab=sessions' as any)}
          />
        </View>
      </SafeAreaView>
    );
  }

  const feedback = session.feedback;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Session Details" showBack />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />
        }
      >
        {!isOnline ? (
          <OfflineNoticeBar
            message="Offline — Showing saved session details in read-only mode."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {/* Top Summary Card */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <StatusBadge
              status={
                session.status === 'UPCOMING' ||
                session.status === 'CONFIRMED' ||
                session.status === 'RESCHEDULED'
                  ? 'ACTIVE'
                  : session.status === 'COMPLETED'
                  ? 'COMPLETED'
                  : 'REJECTED'
              }
              customLabel={session.status}
            />
            <Text style={styles.dateText}>{session.date}</Text>
          </View>

          <Text
            style={[
              styles.topicTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            {session.topic}
          </Text>

          <View style={styles.personRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarEmoji}>{session.teacherAvatar}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.teacherName}>{session.teacherName}</Text>
              <Text style={styles.subLabel}>Subject: {session.subjectId.toUpperCase()}</Text>
            </View>
          </View>

          {session.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.feedbackSectionLabel}>BOOKING NOTES:</Text>
              <Text style={styles.notesText}>{session.notes}</Text>
            </View>
          ) : null}

          <SecondaryButton
            title="Message Teacher"
            onPress={() => router.push(`/(student)/messaging/${session.teacherId}` as any)}
            disabled={!isOnline}
            size="medium"
            style={{ marginTop: 12 }}
          />
        </View>

        {/* Teacher Feedback Section */}
        {feedback ? (
          <View style={[styles.card, { borderColor: Colors.lavender }]}>
            <View style={styles.feedbackHeader}>
              <Ionicons name="star" size={22} color={Colors.yellowDark} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.feedbackTitle}>Teacher Feedback & Notes</Text>
                {feedback.day ? (
                  <Text style={styles.subLabel}>
                    Shared {formatDisplayDayTime({ day: feedback.day, time: feedback.createdAt })} IST
                  </Text>
                ) : null}
              </View>
              <View style={styles.scorePill}>
                <Text style={styles.scorePillText}>{feedback.engagementScore}/5</Text>
              </View>
            </View>

            <Text style={styles.feedbackSectionLabel}>SESSION SUMMARY:</Text>
            <Text style={styles.notesText}>{feedback.summary}</Text>

            {feedback.strengths ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.feedbackSectionLabel}>STRENGTHS NOTICED:</Text>
                <Text style={styles.notesText}>{feedback.strengths}</Text>
              </View>
            ) : null}

            {feedback.nextSteps ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.feedbackSectionLabel}>CALM NEXT STEPS:</Text>
                <Text style={styles.notesText}>{feedback.nextSteps}</Text>
              </View>
            ) : null}

            {feedback.recommendedTopic ? (
              <View style={styles.recommendedBox}>
                <Text style={styles.recommendedLabel}>RECOMMENDED PRACTICE TOPIC:</Text>
                <Text style={styles.recommendedTopic}>{feedback.recommendedTopic}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.pendingCard}>
            <Ionicons name="time-outline" size={28} color={Colors.textMuted} />
            <Text style={styles.pendingText}>
              Teacher feedback will appear here once your educator submits post-session notes.
            </Text>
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
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dateText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  topicTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginBottom: 12,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarEmoji: {
    fontSize: 24,
  },
  teacherName: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  subLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  notesBox: {
    backgroundColor: Colors.surfaceMuted,
    padding: 12,
    borderRadius: Radius.lg,
    marginTop: 12,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  feedbackTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  scorePill: {
    backgroundColor: Colors.butterLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  scorePillText: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.butterDark,
  },
  feedbackSectionLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 4,
  },
  notesText: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 22,
  },
  recommendedBox: {
    marginTop: 14,
    backgroundColor: Colors.surfaceMuted,
    padding: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recommendedLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.primaryDark,
    marginBottom: 2,
  },
  recommendedTopic: {
    ...Typography.body,
    color: Colors.ink,
    fontWeight: '700',
  },
  pendingCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pendingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
