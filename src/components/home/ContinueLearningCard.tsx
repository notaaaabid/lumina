import React from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Shadows } from '../../constants/theme';
import { SubjectId } from '../../types';
import { ProgressBar } from '../learning/ProgressBar';
import { SubjectIllustration } from './SubjectIllustration';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface ContinueLearningItem {
  id: string;
  lessonId: string;
  subjectId: SubjectId;
  subjectLabel: string;
  levelLabel: string;
  title: string;
  description: string;
  progressPercent: number;
  estimatedMinutes?: number;
  isRecommended?: boolean;
  recommendationReason?: string;
}

interface ContinueLearningCardProps {
  item: ContinueLearningItem;
  onPress: () => void;
  onPressWhyThis?: () => void;
  style?: ViewStyle;
}

export const ContinueLearningCard: React.FC<ContinueLearningCardProps> = ({
  item,
  onPress,
  onPressWhyThis,
  style,
}) => {
  const { settings } = useAccessibility();

  const handlePress = () => {
    onPress();
  };

  const getHeroTint = () => {
    if (settings.highContrast) return '#FFFFFF';
    switch (item.subjectId) {
      case 'math':
        return Colors.orchidLight;
      case 'english':
        return Colors.lavenderLight;
      case 'general':
        return Colors.butterLight;
      case 'lifeskills':
        return Colors.mintLight;
      default:
        return Colors.orchidLight;
    }
  };

  const cardBg = settings.highContrast ? '#FFFFFF' : getHeroTint();
  const borderColor = settings.highContrast ? Colors.highContrast.border : 'rgba(20,20,24,0.08)';
  const textPrimary = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const textSecondary = settings.highContrast
    ? Colors.highContrast.textSecondary
    : '#4D4B59';

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${item.subjectLabel}: ${item.title}. Progress ${item.progressPercent}%. Tap to continue learning.`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor,
          opacity: pressed ? 0.95 : 1,
        },
        style,
      ]}
    >
      {/* Subtle decorative curve matching reference */}
      <View style={styles.decorCurve} />

      <View style={styles.topRow}>
        <View style={styles.eyebrowPill}>
          <Text style={styles.eyebrowText}>
            {item.subjectLabel.toUpperCase()} • {item.levelLabel.toUpperCase()}
          </Text>
        </View>

        {item.isRecommended && item.recommendationReason && onPressWhyThis ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onPressWhyThis();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Why was this recommended?"
            style={styles.whyBtn}
          >
            <Ionicons name="sparkles" size={11} color={Colors.ink} />
            <Text style={styles.whyText}>For you</Text>
          </Pressable>
        ) : item.estimatedMinutes ? (
          <View style={styles.timePill}>
            <Text style={styles.timeText}>{item.estimatedMinutes} min</Text>
          </View>
        ) : null}
      </View>

      {/* Main horizontal layout: Text + CTA on left, Illustration on right (reference Screen 2!) */}
      <View style={styles.bodyRow}>
        <View style={styles.leftCol}>
          <Text
            style={[
              styles.title,
              {
                color: textPrimary,
                fontSize: Math.round(20 * settings.textScaleMultiplier),
                lineHeight: Math.round(25 * settings.textScaleMultiplier),
              },
            ]}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          <Text
            style={[
              styles.description,
              {
                color: textSecondary,
                fontSize: Math.round(13 * settings.textScaleMultiplier),
              },
            ]}
            numberOfLines={2}
          >
            {item.description}
          </Text>

          <View style={styles.progressWrap}>
            <ProgressBar
              progressPercent={item.progressPercent}
              color={Colors.ink}
              height={6}
              style={{ flex: 1, marginRight: 8 }}
            />
            <Text style={[styles.progressLabel, { color: textPrimary }]}>
              {item.progressPercent}%
            </Text>
          </View>

          <Pressable
            onPress={handlePress}
            accessibilityRole="button"
            accessibilityLabel={
              item.isRecommended ? `Start ${item.title}` : `Continue ${item.title}`
            }
            style={({ pressed }) => [
              styles.ctaPill,
              { opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Text style={styles.ctaText}>
              {item.isRecommended ? 'Start' : 'Continue'}
            </Text>
            <View style={styles.ctaArrowCircle}>
              <Ionicons name="arrow-forward" size={14} color={Colors.ink} />
            </View>
          </Pressable>
        </View>

        <SubjectIllustration subjectId={item.subjectId} size="hero" />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1.5,
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.card,
  },
  decorCurve: {
    position: 'absolute',
    right: -35,
    top: -35,
    width: 170,
    height: 170,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  eyebrowPill: {
    backgroundColor: 'rgba(255,255,255,0.86)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  eyebrowText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: 0.4,
  },
  whyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
    gap: 4,
  },
  whyText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ink,
  },
  timePill: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ink,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leftCol: {
    flex: 1,
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  description: {
    lineHeight: 18,
    marginBottom: 10,
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  ctaPill: {
    alignSelf: 'flex-start',
    height: 44,
    backgroundColor: Colors.ink,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: 5,
    gap: 10,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  ctaArrowCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
