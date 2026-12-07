import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Achievement } from '../../types';
import { ProgressBar } from './ProgressBar';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface AchievementBadgeProps {
  achievement: Achievement;
  onPress?: () => void;
}

export const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievement,
  onPress,
}) => {
  const { settings } = useAccessibility();
  const isUnlocked = achievement.unlocked;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.card,
        isUnlocked ? styles.unlockedCard : styles.lockedCard,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${achievement.title}, ${
        isUnlocked ? 'Unlocked' : `${achievement.progress}% in progress`
      }`}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: isUnlocked ? achievement.color + '22' : '#F0F0F0',
            borderColor: isUnlocked ? achievement.color : '#E0E0E0',
          },
        ]}
      >
        <Ionicons
          name={achievement.icon as any}
          size={28}
          color={isUnlocked ? achievement.color : '#AFAFAF'}
        />
        {isUnlocked ? (
          <View style={styles.checkBadge}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
          </View>
        ) : null}
      </View>

      <Text
        style={[
          styles.title,
          { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
          !isUnlocked && { color: Colors.textMuted },
        ]}
      >
        {achievement.title}
      </Text>

      <Text
        style={[styles.description, !isUnlocked && { color: Colors.textMuted }]}
        numberOfLines={2}
      >
        {achievement.description}
      </Text>

      {!isUnlocked ? (
        <View style={styles.progressWrap}>
          <ProgressBar
            progressPercent={achievement.progress}
            color={Colors.primary}
            height={6}
          />
          <Text style={styles.countText}>
            {achievement.currentCount} / {achievement.totalNeeded}
          </Text>
        </View>
      ) : (
        <Text style={styles.unlockedDate}>Unlocked • Well done! 🎉</Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
    marginBottom: 12,
    alignItems: 'center',
    ...Shadows.subtle,
  },
  unlockedCard: {
    borderColor: '#E2E8F0',
  },
  lockedCard: {
    borderColor: '#ECECEC',
    backgroundColor: '#FBFBFB',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 10,
  },
  checkBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.primary,
    borderRadius: Radius.full,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  title: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  description: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 8,
  },
  progressWrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  countText: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 4,
  },
  unlockedDate: {
    ...Typography.small,
    color: Colors.primaryDark,
    fontWeight: '700',
    marginTop: 4,
  },
});
