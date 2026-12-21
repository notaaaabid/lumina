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
  avatar: string;
  level: string;
  streak: number;
  totalXP: number;
  recentTopic: string;
  supportArea: string;
  onViewProgress: () => void;
  onAssignLearning?: () => void;
}

export const StudentCard: React.FC<StudentCardProps> = ({
  name,
  avatar,
  level,
  streak,
  totalXP,
  recentTopic,
  supportArea,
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
              <Ionicons name="flame" size={13} color={Colors.butterDark} />
              <Text style={styles.statText}>{streak}d streak</Text>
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
        <Text style={styles.topicLabel}>RECENT ACTIVITY</Text>
        <Text style={styles.topicValue}>{recentTopic}</Text>
      </View>

      <View style={styles.supportBox}>
        <Ionicons name="heart" size={12} color={Colors.peachDark} style={{ marginRight: 4 }} />
        <Text style={styles.supportText}>Focus: {supportArea}</Text>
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
    borderWidth: 1.5,
    borderColor: Colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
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
  },
  name: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  levelBadge: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 9,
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
    marginTop: 4,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginLeft: 3,
  },
  statDot: {
    marginHorizontal: 6,
    color: Colors.textMuted,
  },
  topicBox: {
    backgroundColor: Colors.surfaceMuted,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 8,
  },
  topicLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
  },
  topicValue: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
    marginTop: 2,
  },
  supportBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  supportText: {
    ...Typography.small,
    color: Colors.peachDark,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
});
