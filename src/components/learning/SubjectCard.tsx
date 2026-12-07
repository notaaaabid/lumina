import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Subject } from '../../types';
import { ProgressBar } from './ProgressBar';
import { useAccessibility } from '../../context/AccessibilityContext';
import * as Haptics from 'expo-haptics';

export interface SubjectCardProps {
  subject: Subject;
  onPress: () => void;
  style?: ViewStyle;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({ subject, onPress, style }) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const getSubjectIcon = (): keyof typeof Ionicons.glyphMap => {
    switch (subject.id) {
      case 'math':
        return 'calculator';
      case 'english':
        return 'book';
      case 'general':
        return 'compass';
      case 'lifeskills':
        return 'heart';
      default:
        return 'star';
    }
  };

  const handlePressIn = () => {
    setPressed(true);
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  return (
    <View style={[styles.outerContainer, style]}>
      {/* 3D Bevel Shadow */}
      <View
        style={[
          styles.bevel,
          {
            backgroundColor: subject.darkColor,
            borderRadius: Radius.xl,
          },
        ]}
      />
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={() => setPressed(false)}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${subject.name}, Level ${subject.currentLevel}, ${subject.progressPercent}% completed. Tap to continue learning.`}
        style={[
          styles.card,
          {
            borderColor: subject.color,
            borderRadius: Radius.xl,
            transform: [{ translateY: pressed ? Shadows.cardBevel : 0 }],
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={[styles.iconWrap, { backgroundColor: subject.color }]}>
            <Ionicons name={getSubjectIcon()} size={24} color="#FFFFFF" />
          </View>
          <View style={styles.titleCol}>
            <Text
              style={[
                styles.name,
                { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
              ]}
            >
              {subject.name}
            </Text>
            <Text style={styles.tagline}>{subject.tagline}</Text>
          </View>
          <View style={[styles.levelBadge, { backgroundColor: subject.color + '20' }]}>
            <Text style={[styles.levelText, { color: subject.darkColor }]}>
              LVL {subject.currentLevel}
            </Text>
          </View>
        </View>

        {/* Progress */}
        <View style={styles.progressRow}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <ProgressBar
              progressPercent={subject.progressPercent}
              color={subject.color}
              height={10}
            />
          </View>
          <Text style={styles.percentText}>{subject.progressPercent}%</Text>
        </View>

        {/* Recommended Next Topic Footer */}
        <View style={styles.footerRow}>
          <View style={styles.nextTopicWrap}>
            <Text style={styles.nextLabel}>NEXT TOPIC:</Text>
            <Text style={styles.topicName} numberOfLines={1}>
              {subject.recommendedTopic}
            </Text>
          </View>
          <View style={[styles.arrowCircle, { backgroundColor: subject.color }]}>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </View>
        </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    position: 'relative',
    marginVertical: 8,
  },
  bevel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: Shadows.cardBevel,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    padding: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleCol: {
    flex: 1,
  },
  name: {
    ...Typography.title,
    color: Colors.textPrimary,
  },
  tagline: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  levelText: {
    ...Typography.small,
    fontWeight: '800',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  percentText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  nextTopicWrap: {
    flex: 1,
    marginRight: 10,
  },
  nextLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
  },
  topicName: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 1,
  },
  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
