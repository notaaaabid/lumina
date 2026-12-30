import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { assignmentService, isAssignmentVerifiedCompleted } from '../../../services/assignments/assignmentService';
import { XP_REWARD_RULES } from '../../../services/rewards/xpService';
import { feedbackService } from '../../../services/feedback/feedbackService';
import { StudentAssignment } from '../../../types';
import { formatDisplayDayTime } from '../../../utils/dateTime';

export default function AssignmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const assignmentId = id || '';
  const isOnline = useIsOnline();

  const [assignment, setAssignment] = useState<StudentAssignment | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    let active = true;
    if (!assignmentId) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    assignmentService
      .getAssignmentById(assignmentId)
      .then((a) => {
        if (!active) return;
        setAssignment(a || null);
        if (a?.submissionText) {
          setSubmissionText(a.submissionText);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assignmentId]);

  const handleSubmitAssignment = async () => {
    if (!assignment) return;
    const textToSubmit =
      submissionText.trim() || 'Completed the assigned lesson activity.';
    setSubmitting(true);
    try {
      const res = await assignmentService.submitAssignment(assignment.id, {
        submissionText: textToSubmit,
      });
      setAssignment(res.assignment);
      setSubmitting(false);
      void feedbackService.trigger('ASSIGNMENT_SUBMITTED');
      if (res.queuedOffline) {
        showSuccess(
          'Saved on This Device',
          'Your assignment submission is saved and will sync automatically when you are back online.'
        );
      } else {
        showSuccess(
          'Assignment Submitted!',
          'Sent for teacher/admin verification. 30 XP will be awarded once verified.'
        );
      }
    } catch (e: any) {
      setSubmitting(false);
      showError(e?.message || 'Could not submit right now. Please try again.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Assignment Details" showBack />
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={styles.descriptionText}>Loading assignment...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!assignment) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Assignment Details" showBack />
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={styles.title}>Assignment not found</Text>
          <Text style={styles.descriptionText}>
            This assignment may not belong to your account or has been removed.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const isVerifiedCompleted = isAssignmentVerifiedCompleted(assignment);
  const isSubmittedPendingVerification =
    assignment.status === 'SUBMITTED' ||
    assignment.status === 'REVIEWED' ||
    (assignment.status === 'COMPLETED' && !assignment.adminVerified);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Assignment Details" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <StatusBadge
              status={assignment.status}
              customLabel={
                isVerifiedCompleted
                  ? 'Verified'
                  : isSubmittedPendingVerification
                  ? 'Pending Verification'
                  : assignment.status === 'REJECTED'
                  ? 'Needs Revision'
                  : undefined
              }
            />
            <View style={styles.xpPill}>
              <Ionicons name="flash" size={14} color="#B58300" />
              <Text style={styles.xpText}>
                +{assignment.xpReward || XP_REWARD_RULES.ASSIGNMENT_VERIFIED} XP on verification
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.title,
              { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
            ]}
          >
            {assignment.title}
          </Text>

          <View style={styles.teacherMeta}>
            <Ionicons name="person-circle-outline" size={18} color={Colors.textSecondary} />
            <Text style={styles.teacherText}>Assigned by {assignment.teacherName}</Text>
          </View>

          <View style={styles.dueDateBadge}>
            <Ionicons name="calendar-outline" size={16} color={Colors.textPrimary} style={{ marginRight: 6 }} />
            <Text style={styles.dueDateText}>Due: {assignment.dueDate}</Text>
          </View>

          <Text style={styles.sectionHeader}>Instructions & Guidance</Text>
          <Text style={styles.descriptionText}>{assignment.instructions || assignment.description}</Text>

          {!isOnline ? (
            <OfflineNoticeBar
              message="You're offline — You can still submit your assignment. It will be saved and synced automatically when online."
              style={{ marginTop: 14 }}
            />
          ) : null}

          {/* Teacher Feedback Notes (if reviewed / rejected) */}
          {assignment.feedback || assignment.rejectionReason || assignment.teacherFeedbackNotes ? (
            <View style={styles.feedbackCard}>
              <View style={styles.feedbackHeader}>
                <Ionicons name="chatbubbles" size={18} color={Colors.tealDark} style={{ marginRight: 6 }} />
                <Text style={styles.feedbackTitle}>Educator Feedback</Text>
              </View>
              <Text style={styles.feedbackText}>
                &ldquo;{assignment.feedback || assignment.rejectionReason || assignment.teacherFeedbackNotes}&rdquo;
              </Text>
            </View>
          ) : null}

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            {assignment.lessonId ? (
              <PrimaryButton
                title="OPEN LESSON ACTIVITY"
                onPress={() => router.push(`/(student)/lesson/${assignment.lessonId}` as any)}
                size="large"
                style={{ marginTop: 20 }}
              />
            ) : null}

            {isVerifiedCompleted ? (
              <View style={styles.submittedBanner}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.primary} style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.submittedTitle}>Verified & Completed (+30 XP) ✓</Text>
                  <Text style={styles.submittedSub}>
                    Verification confirmed
                    {assignment.reviewedDay
                      ? ` on ${formatDisplayDayTime({ day: assignment.reviewedDay, time: assignment.reviewedAt })} IST.`
                      : '.'}
                  </Text>
                </View>
              </View>
            ) : isSubmittedPendingVerification ? (
              <View style={[styles.submittedBanner, { backgroundColor: Colors.butterLight, borderColor: Colors.butter }]}>
                <Ionicons name="time-outline" size={24} color={Colors.butterDark} style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.submittedTitle, { color: Colors.butterDark }]}>
                    {assignment.offlinePendingSync
                      ? 'Saved Offline — Will Submit Automatically'
                      : 'Submitted — Pending Verification'}
                  </Text>
                  <Text style={styles.submittedSub}>
                    {assignment.submittedDay
                      ? `Submitted ${formatDisplayDayTime({ day: assignment.submittedDay, time: assignment.submittedAt })} IST. `
                      : ''}
                    30 XP will be credited once verified.
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Input
                  label="Your Submission Note"
                  placeholder="Write a brief note or answer about your completed work..."
                  value={submissionText}
                  onChangeText={setSubmissionText}
                  multiline
                  numberOfLines={3}
                  style={{ height: 80, textAlignVertical: 'top' }}
                />
                <SecondaryButton
                  title={
                    assignment.status === 'REJECTED'
                      ? 'Revise & Resubmit'
                      : 'Mark as Finished & Submit'
                  }
                  onPress={handleSubmitAssignment}
                  loading={submitting}
                  size="large"
                  style={{ marginTop: 6 }}
                />
              </View>
            )}
          </View>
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  xpText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.butterDark,
    marginLeft: 4,
  },
  title: {
    ...Typography.heading,
    color: Colors.ink,
    marginBottom: 8,
  },
  teacherMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  teacherText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: 6,
  },
  dueDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    padding: 12,
    borderRadius: Radius.lg,
    marginBottom: 16,
  },
  dueDateText: {
    ...Typography.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  sectionHeader: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 8,
  },
  descriptionText: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  feedbackCard: {
    backgroundColor: Colors.lavenderLight,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.lavender,
    padding: 14,
    marginTop: 16,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  feedbackTitle: {
    ...Typography.subtitle,
    color: Colors.lavenderDark,
  },
  feedbackText: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  actionContainer: {
    marginTop: 10,
  },
  submittedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.mintLight,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.mint,
    padding: 14,
    marginTop: 12,
  },
  submittedTitle: {
    ...Typography.subtitle,
    color: Colors.mintDark,
  },
  submittedSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
