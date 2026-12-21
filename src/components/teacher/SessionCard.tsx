import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { TeacherSession } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { PrimaryButton } from '../common/PrimaryButton';
import { SecondaryButton } from '../common/SecondaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface SessionCardProps {
  session: TeacherSession;
  onJoin: () => void;
  onCancel?: () => void;
  onViewFeedback?: () => void;
  isTeacherRole?: boolean;
}

export const SessionCard: React.FC<SessionCardProps> = ({
  session,
  onJoin,
  onCancel,
  onViewFeedback,
  isTeacherRole = false,
}) => {
  const { settings } = useAccessibility();
  const isUpcoming = session.status === 'UPCOMING' || session.status === 'CONFIRMED';
  const isCompleted = session.status === 'COMPLETED';
  const isCancelled = session.status === 'CANCELLED';

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <StatusBadge
          status={
            isUpcoming
              ? 'ACTIVE'
              : isCompleted
              ? 'COMPLETED'
              : 'REJECTED'
          }
          customLabel={session.status}
        />
        <View style={styles.timeTag}>
          <Ionicons name="calendar-outline" size={13} color={Colors.textSecondary} />
          <Text style={styles.timeTagText}>{session.date}</Text>
        </View>
      </View>

      {/* Participant Info */}
      <View style={styles.personRow}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarEmoji}>
            {isTeacherRole ? session.studentAvatar : session.teacherAvatar}
          </Text>
        </View>
        <View style={styles.personInfo}>
          <Text
            style={[
              styles.personName,
              { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
            ]}
          >
            {isTeacherRole ? session.studentName : session.teacherName}
          </Text>
          <Text style={styles.topicText}>{session.topic}</Text>
        </View>
      </View>

      {session.notes ? (
        <View style={styles.notesBox}>
          <Ionicons name="bulb-outline" size={14} color={Colors.lavenderDark} style={{ marginRight: 6 }} />
          <Text style={styles.notesText} numberOfLines={2}>
            {session.notes}
          </Text>
        </View>
      ) : null}

      {/* Action Row */}
      <View style={styles.actionRow}>
        {isUpcoming ? (
          <>
            <PrimaryButton
              title="Join Video Call"
              onPress={onJoin}
              size="small"
              icon={<Ionicons name="videocam" size={18} color="#FFFFFF" />}
              style={{ flex: 1, marginRight: 8 }}
            />
            {onCancel ? (
              <SecondaryButton
                title="Cancel"
                onPress={onCancel}
                size="small"
                style={{ width: 96 }}
              />
            ) : null}
          </>
        ) : isCompleted && onViewFeedback ? (
          <PrimaryButton
            title={session.feedback ? 'View Teacher Feedback' : 'View Session Details'}
            onPress={onViewFeedback}
            size="small"
            variant="purple"
            icon={<Ionicons name="document-text-outline" size={16} color={Colors.ink} />}
          />
        ) : (
          <View style={styles.finishedTag}>
            <Text style={styles.finishedText}>
              {isCancelled ? 'Session Cancelled' : isCompleted ? 'Session Completed' : 'Session Archived'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  timeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  timeTagText: {
    ...Typography.small,
    color: Colors.ink,
    marginLeft: 4,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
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
  personInfo: {
    flex: 1,
  },
  personName: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  topicText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  notesBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.lavenderSoft,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 14,
  },
  notesText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  finishedTag: {
    paddingVertical: 4,
  },
  finishedText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
});
