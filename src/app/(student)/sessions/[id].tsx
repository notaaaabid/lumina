import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { sessionService, INITIAL_SESSIONS } from '../../../services/sessions/sessionService';
import { TeacherSession } from '../../../types';

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = id || 'sess_today_01';

  const [session, setSession] = useState<TeacherSession>(INITIAL_SESSIONS[0]);
  const { settings } = useAccessibility();

  useEffect(() => {
    sessionService.getSessionById(sessionId).then((s) => {
      if (s) setSession(s);
    });
  }, [sessionId]);

  const feedback = session.feedback;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Session Details" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Summary Card */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <StatusBadge status={session.status === 'UPCOMING' ? 'ACTIVE' : 'COMPLETED'} />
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
            <View>
              <Text style={styles.teacherName}>{session.teacherName}</Text>
              <Text style={styles.subLabel}>Subject: {session.subjectId.toUpperCase()}</Text>
            </View>
          </View>

          {session.status === 'UPCOMING' ? (
            <PrimaryButton
              title="JOIN VIDEO CALL NOW"
              onPress={() => router.push(`/(student)/sessions/call/${session.id}` as any)}
              size="large"
              icon={<Ionicons name="videocam" size={20} color="#FFFFFF" />}
              style={{ marginTop: 14 }}
            />
          ) : null}
        </View>

        {/* Teacher Feedback Section */}
        {feedback ? (
          <View style={[styles.card, { borderColor: Colors.purple }]}>
            <View style={styles.feedbackHeader}>
              <Ionicons name="star" size={22} color={Colors.yellowDark} style={{ marginRight: 8 }} />
              <Text style={styles.feedbackTitle}>Teacher Feedback & Notes</Text>
            </View>

            <View style={styles.ratingsRow}>
              <View style={styles.ratingCol}>
                <Text style={styles.ratingLabel}>UNDERSTANDING</Text>
                <View style={[styles.ratingPill, { backgroundColor: '#E5F9D3' }]}>
                  <Text style={[styles.ratingPillText, { color: Colors.primaryDark }]}>
                    {feedback.understandingLevel.replace('_', ' ')}
                  </Text>
                </View>
              </View>

              <View style={styles.ratingCol}>
                <Text style={styles.ratingLabel}>DIFFICULTY</Text>
                <View style={[styles.ratingPill, { backgroundColor: '#EAF6FF' }]}>
                  <Text style={[styles.ratingPillText, { color: Colors.blueDark }]}>
                    {feedback.difficultyPerceived}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.feedbackSectionLabel}>STUDENT FEEDBACK:</Text>
            <Text style={styles.notesText}>{feedback.studentVisibleNotes}</Text>

            <View style={styles.recommendedBox}>
              <Text style={styles.recommendedLabel}>RECOMMENDED PRACTICE TOPIC:</Text>
              <Text style={styles.recommendedTopic}>{feedback.recommendedTopic}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.pendingCard}>
            <Ionicons name="time-outline" size={28} color={Colors.textMuted} />
            <Text style={styles.pendingText}>
              Teacher feedback will be shared here after your consultation.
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dateText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  topicTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: '#EDF5FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarEmoji: {
    fontSize: 24,
  },
  teacherName: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  subLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  feedbackTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  ratingsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  ratingCol: {
    flex: 1,
  },
  ratingLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 9,
    marginBottom: 4,
  },
  ratingPill: {
    paddingVertical: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  ratingPillText: {
    ...Typography.caption,
    fontWeight: '800',
  },
  feedbackSectionLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
    marginBottom: 4,
  },
  notesText: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 22,
    marginBottom: 14,
  },
  recommendedBox: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recommendedLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 9,
  },
  recommendedTopic: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.primaryDark,
    marginTop: 2,
  },
  pendingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  pendingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
