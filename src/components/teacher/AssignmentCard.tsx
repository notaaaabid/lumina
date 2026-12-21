import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { StudentAssignment } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { PrimaryButton } from '../common/PrimaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface AssignmentCardProps {
  assignment: StudentAssignment;
  onPress: () => void;
  onStartActivity?: () => void;
}

export const AssignmentCard: React.FC<AssignmentCardProps> = ({
  assignment,
  onPress,
  onStartActivity,
}) => {
  const { settings } = useAccessibility();
  const isCompleted = assignment.status === 'COMPLETED';

  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Assignment ${assignment.title}. Due ${assignment.dueDate}.`}
    >
      <View style={styles.headerRow}>
        <StatusBadge status={assignment.status} />
        <View style={styles.xpPill}>
          <Ionicons name="flash" size={12} color={Colors.butterDark} />
          <Text style={styles.xpText}>+{assignment.xpReward} XP</Text>
        </View>
      </View>

      <Text
        style={[
          styles.title,
          { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
        ]}
      >
        {assignment.title}
      </Text>

      <Text style={styles.description} numberOfLines={2}>
        {assignment.description}
      </Text>

      <View style={styles.teacherRow}>
        <Ionicons name="person-circle-outline" size={16} color={Colors.textSecondary} />
        <Text style={styles.teacherName}>Assigned by {assignment.teacherName}</Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.dueDateWrap}>
          <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.dueDateText}>Due: {assignment.dueDate}</Text>
        </View>

        {!isCompleted && onStartActivity ? (
          <PrimaryButton
            title="Start Activity"
            onPress={onStartActivity}
            size="small"
            style={styles.startBtn}
          />
        ) : (
          <View style={styles.doneWrap}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.mintDark} />
            <Text style={styles.doneText}>Completed</Text>
          </View>
        )}
      </View>
    </Pressable>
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
    marginBottom: 10,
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
    marginLeft: 3,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 4,
  },
  description: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  teacherName: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  dueDateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dueDateText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginLeft: 4,
  },
  startBtn: {
    width: 136,
  },
  doneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doneText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.mintDark,
    marginLeft: 4,
  },
});
