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
        <Ionicons name="flame" size={24} color="#FF7A00" />
      </View>
      <View style={styles.textColumn}>
        <View style={styles.numberRow}>
          <Text
            style={[
              styles.streakNumber,
              { fontSize: 20 * settings.textScaleMultiplier },
            ]}
          >
            {streakDays} Day Streak!
          </Text>
        </View>
        <Text style={styles.subtitle}>Calm, steady learning rhythm 🌱</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF4E8',
    borderColor: '#FFD7B0',
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Shadows.subtle,
  },
  flameCircle: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: '#FFE3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textColumn: {
    flex: 1,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakNumber: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: '#B54708',
  },
  subtitle: {
    ...Typography.caption,
    color: '#8A4B1A',
    marginTop: 1,
  },
});
