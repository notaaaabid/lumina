import React from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Achievement } from '../../types';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface AchievementBadgeProps {
  achievement: Achievement;
  onPress?: () => void;
  style?: ViewStyle;
}

export const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievement,
  onPress,
  style,
}) => {
  const { settings } = useAccessibility();

  if (!achievement.unlocked) {
    return null;
  }

  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, style]}
      accessibilityRole="button"
      accessibilityLabel={`${achievement.title}, Unlocked`}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: Colors.butterLight,
            borderColor: Colors.butter,
          },
        ]}
      >
        <Ionicons
          name={achievement.icon as any}
          size={24}
          color={achievement.color || Colors.ink}
        />
      </View>

      <Text
        style={[
          styles.title,
          { fontSize: Math.round(12 * settings.textScaleMultiplier) },
        ]}
        numberOfLines={2}
      >
        {achievement.title}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    paddingHorizontal: 8,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    ...Typography.small,
    color: Colors.ink,
    textAlign: 'center',
    lineHeight: 16,
  },
});
