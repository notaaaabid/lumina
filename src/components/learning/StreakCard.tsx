import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface StreakCardProps {
  streakDays: number;
  style?: ViewStyle;
}

export const StreakCard: React.FC<StreakCardProps> = ({ streakDays, style }) => {
  const { settings } = useAccessibility();

  return (
    <View
      style={[styles.card, style]}
      accessibilityLabel={`${streakDays} Day Peaceful Streak`}
    >
      <View style={styles.flameCircle}>
        <Ionicons name="flame" size={22} color={Colors.butterDark} />
      </View>
      <View style={styles.textColumn}>
        <Text
          style={[
            styles.streakNumber,
            { fontSize: Math.round(18 * settings.textScaleMultiplier) },
          ]}
        >
          {streakDays} Day Streak!
        </Text>
        <Text style={styles.subtitle}>Calm, steady rhythm 🌱</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    borderColor: Colors.butter,
    borderWidth: 1,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...Shadows.subtle,
  },
  flameCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textColumn: {
    flex: 1,
  },
  streakNumber: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.ink,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.butterDark,
    marginTop: 1,
  },
});
