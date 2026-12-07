import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { LearningPathNode as PathNodeType, SubjectId } from '../../types';
import { useAccessibility } from '../../context/AccessibilityContext';
import * as Haptics from 'expo-haptics';

export interface LearningPathNodeProps {
  node: PathNodeType;
  subjectColor: string;
  darkColor: string;
  onPress: () => void;
  isLast?: boolean;
}

export const LearningPathNode: React.FC<LearningPathNodeProps> = ({
  node,
  subjectColor,
  darkColor,
  onPress,
  isLast = false,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const isLocked = node.status === 'LOCKED';
  const isCurrent = node.status === 'CURRENT' || node.status === 'IN_PROGRESS';
  const isCompleted = node.status === 'COMPLETED';

  const getNodeColor = () => {
    if (isLocked) return { bg: '#E5E5E5', bevel: '#CECECE', text: '#AFAFAF' };
    if (isCurrent) return { bg: subjectColor, bevel: darkColor, text: '#FFFFFF' };
    if (isCompleted) return { bg: Colors.primary, bevel: Colors.primaryDark, text: '#FFFFFF' };
    return { bg: '#FFFFFF', bevel: '#D5D5D5', text: Colors.textPrimary };
  };

  const colors = getNodeColor();

  const getNodeIcon = (): keyof typeof Ionicons.glyphMap => {
    if (isLocked) return 'lock-closed';
    if (isCompleted) return 'checkmark';
    if (isCurrent) return 'play';
    return 'book-outline';
  };

  const handlePressIn = () => {
    if (isLocked) return;
    setPressed(true);
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  return (
    <View style={styles.container}>
      {/* Node Row */}
      <View style={styles.row}>
        {/* Interactive Circle Button */}
        <View style={styles.circleOuter}>
          {/* Active Glow Ring for Current Node */}
          {isCurrent ? (
            <View
              style={[
                styles.glowRing,
                { borderColor: subjectColor + '60' },
              ]}
            />
          ) : null}

          {/* 3D Bevel */}
          <View
            style={[
              styles.bevel,
              { backgroundColor: colors.bevel },
            ]}
          />

          <Pressable
            onPressIn={handlePressIn}
            onPressOut={() => setPressed(false)}
            onPress={isLocked ? undefined : onPress}
            accessibilityRole="button"
            accessibilityLabel={`${node.title}, ${node.status}, ${node.starsEarned} stars.`}
            style={[
              styles.circleSurface,
              {
                backgroundColor: colors.bg,
                borderColor: isLocked ? '#D5D5D5' : colors.bevel,
                transform: [{ translateY: pressed ? 4 : 0 }],
              },
            ]}
          >
            <Ionicons name={getNodeIcon()} size={28} color={colors.text} />
          </Pressable>
        </View>

        {/* Node Information Card */}
        <Pressable
          onPress={isLocked ? undefined : onPress}
          style={[
            styles.infoCard,
            isCurrent && { borderColor: subjectColor, borderWidth: 2 },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.unitText}>LESSON {node.order}</Text>
            {isCompleted ? (
              <View style={styles.starsRow}>
                {[1, 2, 3].map((star) => (
                  <Ionicons
                    key={star}
                    name="star"
                    size={14}
                    color={star <= node.starsEarned ? Colors.yellow : '#E0E0E0'}
                  />
                ))}
              </View>
            ) : isCurrent ? (
              <View style={[styles.statusPill, { backgroundColor: subjectColor + '20' }]}>
                <Text style={[styles.statusText, { color: darkColor }]}>READY</Text>
              </View>
            ) : null}
          </View>

          <Text
            style={[
              styles.title,
              { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
              isLocked && { color: Colors.textMuted },
            ]}
          >
            {node.title}
          </Text>

          <Text
            style={[styles.description, isLocked && { color: Colors.textMuted }]}
            numberOfLines={2}
          >
            {node.description}
          </Text>

          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.timeText}>{node.estimatedMinutes} mins</Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.difficultyText}>{node.difficulty}</Text>
          </View>
        </Pressable>
      </View>

      {/* Vertical Path Connecting Line */}
      {!isLast ? (
        <View style={styles.connectorWrap}>
          <View
            style={[
              styles.connectorLine,
              { backgroundColor: isCompleted ? Colors.primary : '#E5E5E5' },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 4,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  circleOuter: {
    width: 66,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginRight: 16,
  },
  glowRing: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: Radius.full,
    borderWidth: 3,
  },
  bevel: {
    position: 'absolute',
    width: 66,
    height: 66,
    borderRadius: Radius.full,
    top: 4,
  },
  circleSurface: {
    width: 66,
    height: 66,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  unitText: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
  },
  starsRow: {
    flexDirection: 'row',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  statusText: {
    ...Typography.small,
    fontWeight: '800',
    fontSize: 10,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  description: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  timeText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginLeft: 4,
  },
  dot: {
    marginHorizontal: 6,
    color: Colors.textMuted,
  },
  difficultyText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  connectorWrap: {
    width: 66,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  connectorLine: {
    width: 6,
    height: '100%',
    borderRadius: Radius.full,
  },
});
