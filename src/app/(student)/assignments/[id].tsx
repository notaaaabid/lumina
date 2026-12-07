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
import { useToast } from '../../../context/ToastContext';
import { assignmentService, INITIAL_ASSIGNMENTS } from '../../../services/assignments/assignmentService';
import { StudentAssignment } from '../../../types';

export default function AssignmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const assignmentId = id || 'asg_01';

  const [assignment, setAssignment] = useState<StudentAssignment>(INITIAL_ASSIGNMENTS[0]);
  const [submitting, setSubmitting] = useState(false);
  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    assignmentService.getAssignmentById(assignmentId).then((a) => {
      if (a) setAssignment(a);
    });
  }, [assignmentId]);

  const handleSubmitAssignment = async () => {
    setSubmitting(true);
    try {
      const updated = await assignmentService.updateAssignmentStatus(assignment.id, 'SUBMITTED');
      if (updated) setAssignment(updated);
      setSubmitting(false);
      showSuccess('Assignment Submitted! 🌟', 'Sent to your teacher for gentle review.');
    } catch {
      setSubmitting(false);
      showError('Could not submit. Your progress is saved.');
    }
  };

  const isCompletedOrSubmitted =
    assignment.status === 'COMPLETED' ||
    assignment.status === 'SUBMITTED' ||
    assignment.status === 'REVIEWED';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Assignment Details" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <StatusBadge status={assignment.status} />
            <View style={styles.xpPill}>
              <Ionicons name="flash" size={14} color="#B58300" />
              <Text style={styles.xpText}>+{assignment.xpReward} XP</Text>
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
          <Text style={styles.descriptionText}>{assignment.description}</Text>

          {/* Teacher Feedback Notes (if reviewed) */}
          {assignment.teacherFeedbackNotes ? (
            <View style={styles.feedbackCard}>
              <View style={styles.feedbackHeader}>
                <Ionicons name="chatbubbles" size={18} color={Colors.tealDark} style={{ marginRight: 6 }} />
                <Text style={styles.feedbackTitle}>Teacher Feedback</Text>
              </View>
              <Text style={styles.feedbackText}>"{assignment.teacherFeedbackNotes}"</Text>
            </View>
          ) : null}

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            <PrimaryButton
              title="OPEN LESSON ACTIVITY"
              onPress={() => router.push(`/(student)/lesson/${assignment.lessonId}` as any)}
              size="large"
              style={{ marginTop: 20 }}
            />

            {!isCompletedOrSubmitted ? (
              <SecondaryButton
                title="Mark as Finished & Submit"
                onPress={handleSubmitAssignment}
                loading={submitting}
                size="large"
                style={{ marginTop: 10 }}
              />
            ) : (
              <View style={styles.submittedBanner}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.primary} style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.submittedTitle}>
                    {assignment.status === 'SUBMITTED' ? 'Submitted for Teacher Review' : 'Task Completed ✓'}
                  </Text>
                  <Text style={styles.submittedSub}>
                    {assignment.status === 'SUBMITTED'
                      ? 'Your teacher will provide feedback soon.'
                      : 'Great effort on completing your assignment!'}
                  </Text>
                </View>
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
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
    backgroundColor: '#FFF8D9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  xpText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#8A6200',
    marginLeft: 4,
  },
  title: {
    ...Typography.heading,
    color: Colors.textPrimary,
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
    backgroundColor: '#F3F4F6',
    padding: 12,
    borderRadius: Radius.lg,
    marginBottom: 16,
  },
  dueDateText: {
    ...Typography.body,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  sectionHeader: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  descriptionText: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  feedbackCard: {
    backgroundColor: Colors.tealLight,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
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
    color: Colors.tealDark,
  },
  feedbackText: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  actionContainer: {
    marginTop: 10,
  },
  submittedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9ED',
    borderRadius: Radius.lg,
    padding: 14,
    marginTop: 12,
  },
  submittedTitle: {
    ...Typography.subtitle,
    color: Colors.primaryDark,
  },
  submittedSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
