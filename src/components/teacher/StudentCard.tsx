import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { PrimaryButton } from '../common/PrimaryButton';
import { SecondaryButton } from '../common/SecondaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface StudentCardProps {
  id: string;
  name: string;
  avatar?: string;
  level: string;
  totalXP: number;
  completedLessonsCount: number;
  upcomingBookingsCount: number;
  pendingAssignmentsCount: number;
  onViewProgress: () => void;
  onAssignLearning?: () => void;
}

export const StudentCard: React.FC<StudentCardProps> = ({
  name,
  avatar = '🌱',
  level,
  totalXP,
  completedLessonsCount,
  upcomingBookingsCount,
  pendingAssignmentsCount,
  onViewProgress,
  onAssignLearning,
}) => {
  const { settings } = useAccessibility();

  return (
    <Pressable
      onPress={onViewProgress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Student ${name}, Level ${level}.`}
    >
      <View style={styles.topRow}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarText}>{avatar}</Text>
        </View>

        <View style={styles.infoCol}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.name,
                { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
              ]}
            >
              {name}
            </Text>
            <View style={styles.levelBadge}>
              <Text style={styles.levelText}>{level}</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="checkmark-circle-outline" size={13} color={Colors.primaryDark} />
              <Text style={styles.statText}>{completedLessonsCount} lessons</Text>
            </View>
            <Text style={styles.statDot}>•</Text>
            <View style={styles.statItem}>
              <Ionicons name="flash" size={13} color={Colors.lavenderDark} />
              <Text style={styles.statText}>{totalXP} XP</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.topicBox}>
        <Text style={styles.topicLabel}>RELATIONSHIP SUMMARY</Text>
        <Text style={styles.topicValue}>
          {upcomingBookingsCount} upcoming session{upcomingBookingsCount === 1 ? '' : 's'} •{' '}
          {pendingAssignmentsCount} pending assignment{pendingAssignmentsCount === 1 ? '' : 's'}
        </Text>
      </View>

      <View style={styles.actionRow}>
        <SecondaryButton
          title="View Student"
          onPress={onViewProgress}
          size="small"
          style={{ flex: 1, marginRight: 8 }}
        />
        {onAssignLearning ? (
          <PrimaryButton
            title="Assign Task"
            onPress={onAssignLearning}
            size="small"
            style={{ flex: 1 }}
          />
        ) : null}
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarWrap: {
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: Colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: Colors.mint,
  },
  avatarText: {
    fontSize: 26,
  },
  infoCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  name: {
    ...Typography.subtitle,
    color: Colors.ink,
    flex: 1,
  },
  levelBadge: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  levelText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.lavenderDark,
    fontSize: 10,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  statDot: {
    marginHorizontal: 8,
    color: Colors.textMuted,
  },
  topicBox: {
    backgroundColor: Colors.surfaceMuted,
    padding: 10,
    borderRadius: Radius.lg,
    marginBottom: 12,
  },
  topicLabel: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 2,
  },
  topicValue: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
});
