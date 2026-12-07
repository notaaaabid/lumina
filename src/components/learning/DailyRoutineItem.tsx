import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { DailyRoutineItem as RoutineType } from '../../types';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface DailyRoutineItemProps {
  item: RoutineType;
  onStart: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

export const DailyRoutineItem: React.FC<DailyRoutineItemProps> = ({
  item,
  onStart,
  onComplete,
  onSkip,
}) => {
  const { settings } = useAccessibility();
  const isCompleted = item.status === 'COMPLETED';
  const isSkipped = item.status === 'SKIPPED';
  const isInProgress = item.status === 'IN_PROGRESS';

  const getStatusIcon = (): keyof typeof Ionicons.glyphMap => {
    if (isCompleted) return 'checkmark-circle';
    if (isSkipped) return 'remove-circle-outline';
    if (isInProgress) return 'arrow-forward-circle';
    return 'ellipse-outline';
  };

  const getStatusColor = () => {
    if (isCompleted) return Colors.primary;
    if (isSkipped) return Colors.textMuted;
    if (isInProgress) return Colors.blue;
    return Colors.textSecondary;
  };

  return (
    <View
      style={[
        styles.card,
        isCompleted && styles.completedCard,
        isInProgress && styles.inProgressCard,
      ]}
      accessibilityRole="text"
      accessibilityLabel={`${item.title}, ${item.status}`}
    >
      <View style={styles.contentRow}>
        <Ionicons name={getStatusIcon()} size={24} color={getStatusColor()} style={styles.icon} />
        <View style={styles.textWrap}>
          <Text
            style={[
              styles.title,
              { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
              isCompleted && styles.completedText,
            ]}
          >
            {item.title}
          </Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>
        </View>
      </View>

      <View style={styles.actionRow}>
        {!isCompleted && !isSkipped ? (
          <>
            <Pressable
              onPress={onStart}
              style={[
                styles.actionBtn,
                styles.startBtn,
                isInProgress && { backgroundColor: Colors.blue },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Start ${item.title}`}
            >
              <Text style={styles.startBtnText}>
                {isInProgress ? 'CONTINUE' : 'START'}
              </Text>
            </Pressable>

            <Pressable
              onPress={onComplete}
              style={[styles.actionBtn, styles.completeBtn]}
              accessibilityRole="button"
              accessibilityLabel={`Mark ${item.title} as completed`}
            >
              <Text style={styles.completeBtnText}>DONE ✓</Text>
            </Pressable>

            <Pressable
              onPress={onSkip}
              style={styles.skipBtn}
              accessibilityRole="button"
              accessibilityLabel={`Skip ${item.title}`}
            >
              <Text style={styles.skipBtnText}>Skip</Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.statusDonePill}>
            <Text style={styles.statusDoneText}>
              {isCompleted ? 'Finished today ✓' : 'Skipped for today'}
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
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 10,
    ...Shadows.subtle,
  },
  completedCard: {
    backgroundColor: '#F9FDF7',
    borderColor: '#D4EFC3',
  },
  inProgressCard: {
    borderColor: Colors.blue,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  icon: {
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  completedText: {
    textDecorationLine: 'line-through',
    color: Colors.textSecondary,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.full,
    marginRight: 8,
  },
  startBtn: {
    backgroundColor: Colors.primary,
  },
  startBtnText: {
    ...Typography.button,
    color: '#FFFFFF',
    fontSize: 13,
  },
  completeBtn: {
    backgroundColor: '#EBF8E3',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  completeBtnText: {
    ...Typography.button,
    color: Colors.primaryDark,
    fontSize: 13,
  },
  skipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  skipBtnText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  statusDonePill: {
    paddingVertical: 4,
  },
  statusDoneText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
});
