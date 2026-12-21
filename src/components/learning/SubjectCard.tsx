import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Subject } from '../../types';
import { ProgressBar } from './ProgressBar';
import { useAccessibility } from '../../context/AccessibilityContext';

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

  const getPastel = () => {
    switch (subject.id) {
      case 'math':
        return { bg: Colors.skyLight, badge: Colors.sky, text: Colors.skyDark };
      case 'english':
        return { bg: Colors.lavenderLight, badge: Colors.lavender, text: Colors.lavenderDark };
      case 'general':
        return { bg: Colors.butterLight, badge: Colors.butter, text: Colors.butterDark };
      case 'lifeskills':
      default:
        return { bg: Colors.peachLight, badge: Colors.peach, text: Colors.peachDark };
    }
  };

  const pastel = getPastel();

  const handlePressIn = () => {
    setPressed(true);
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${subject.name}, Level ${subject.currentLevel}, ${subject.progressPercent}% completed. Tap to continue learning.`}
      style={[
        styles.card,
        { opacity: pressed ? 0.92 : 1 },
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconWrap, { backgroundColor: pastel.bg }]}>
          <Ionicons name={getSubjectIcon()} size={22} color={Colors.ink} />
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
        <View style={[styles.levelBadge, { backgroundColor: pastel.bg }]}>
          <Text style={[styles.levelText, { color: pastel.text }]}>
            LVL {subject.currentLevel}
          </Text>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressRow}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <ProgressBar
            progressPercent={subject.progressPercent}
            color={pastel.badge}
            height={8}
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
        <View style={styles.arrowCircle}>
          <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    marginVertical: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconWrap: {
    width: 46,
    height: 46,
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
    color: Colors.ink,
  },
  tagline: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  levelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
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
    fontWeight: '800',
    color: Colors.ink,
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
    color: Colors.ink,
    marginTop: 1,
  },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
