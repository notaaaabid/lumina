import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { EmptyState } from '../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { useIsOnline } from '../../hooks/useIsOnline';
import { sessionService } from '../../services/sessions/sessionService';
import { TeacherSession } from '../../types';
import { formatDisplayDayTime } from '../../utils/dateTime';

export default function TeacherFeedbackScreen() {
  const isOnline = useIsOnline();
  const [pastSessions, setPastSessions] = useState<TeacherSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPastSessions = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const res = await sessionService.fetchSessions('past');
      if (res.error && !res.fromCache) {
        setErrorMsg(res.error);
        setPastSessions([]);
      } else {
        setPastSessions(res.items.filter((s) => s.status !== 'CANCELLED'));
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load session feedback.');
      setPastSessions([]);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadPastSessions();
    }, [loadPastSessions])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPastSessions();
    setRefreshing(false);
  };

  const pendingFeedbackSessions = pastSessions.filter((s) => !s.feedback);
  const evaluatedSessions = pastSessions.filter((s) => Boolean(s.feedback));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Session Feedback"
        subtitle="Post-session reflections & encouragement"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {!isOnline ? (
          <OfflineNoticeBar
            message="Viewing and writing session feedback requires an internet connection."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {loading ? (
          <EmptyState
            title="Loading past sessions..."
            message="Checking your completed sessions and feedback history."
          />
        ) : errorMsg ? (
          <EmptyState
            title="Could not load feedback"
            message={errorMsg}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadPastSessions();
            }}
          />
        ) : (
          <>
            <Text style={styles.sectionTitle}>
              Needs Feedback ({pendingFeedbackSessions.length})
            </Text>

            {pendingFeedbackSessions.length === 0 ? (
              <View style={styles.emptyMiniCard}>
                <Text style={styles.emptyMiniText}>
                  All completed sessions have feedback recorded.
                </Text>
              </View>
            ) : (
              pendingFeedbackSessions.map((sess) => (
                <View key={sess.id} style={styles.recordCard}>
                  <View style={styles.recordHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.studentName}>{sess.studentName}</Text>
                      <Text style={styles.topicText}>
                        {sess.topic} • {sess.date}
                      </Text>
                    </View>
                  </View>
                  <PrimaryButton
                    title="WRITE FEEDBACK"
                    onPress={() =>
                      router.push({
                        pathname: '/(teacher)/feedback/create',
                        params: { sessionId: sess.id },
                      } as any)
                    }
                    disabled={!isOnline}
                    size="small"
                  />
                </View>
              ))
            )}

            <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
              Submitted Feedback ({evaluatedSessions.length})
            </Text>

            {evaluatedSessions.length === 0 ? (
              <EmptyState
                title="No submitted feedback yet"
                message="After a consultation ends, write calm feedback to help your student know their strengths and next steps."
              />
            ) : (
              evaluatedSessions.map((sess) => {
                const fb = sess.feedback!;
                return (
                  <View key={sess.id} style={styles.recordCard}>
                    <View style={styles.recordHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.studentName}>{sess.studentName}</Text>
                        <Text style={styles.topicText}>
                          {sess.topic} • {sess.date}
                        </Text>
                      </View>
                      <View style={styles.levelPill}>
                        <Text style={styles.levelText}>{fb.engagementScore}/5</Text>
                      </View>
                    </View>

                    <Text style={styles.notesLabel}>SUMMARY</Text>
                    <Text style={styles.notesText}>{fb.summary}</Text>

                    {fb.strengths ? (
                      <>
                        <Text style={styles.notesLabel}>STRENGTHS</Text>
                        <Text style={styles.notesText}>{fb.strengths}</Text>
                      </>
                    ) : null}

                    {fb.nextSteps ? (
                      <>
                        <Text style={styles.notesLabel}>NEXT STEPS</Text>
                        <Text style={styles.notesText}>{fb.nextSteps}</Text>
                      </>
                    ) : null}

                    {fb.recommendedTopic ? (
                      <>
                        <Text style={styles.notesLabel}>RECOMMENDED TOPIC</Text>
                        <Text style={styles.notesText}>{fb.recommendedTopic}</Text>
                      </>
                    ) : null}

                    <Text style={styles.timestampText}>
                      Shared {formatDisplayDayTime({ day: fb.day, time: fb.createdAt })} IST
                    </Text>

                    <SecondaryButton
                      title="Edit Feedback"
                      onPress={() =>
                        router.push({
                          pathname: '/(teacher)/feedback/create',
                          params: { sessionId: sess.id },
                        } as any)
                      }
                      disabled={!isOnline}
                      size="small"
                      style={{ marginTop: 10 }}
                    />
                  </View>
                );
              })
            )}
          </>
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
    paddingBottom: 32,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginBottom: 12,
  },
  emptyMiniCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
  },
  emptyMiniText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  studentName: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  topicText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  levelPill: {
    backgroundColor: Colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  levelText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.mintDark,
    fontSize: 12,
  },
  notesLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 3,
  },
  notesText: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 20,
    marginBottom: 10,
  },
  timestampText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
});
