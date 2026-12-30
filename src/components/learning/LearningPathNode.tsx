import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { LearningPathNode as PathNodeType } from '../../types';
import { useAccessibility } from '../../context/AccessibilityContext';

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
    if (isLocked) return { bg: '#EFEFF5', border: '#E2E0EC', text: Colors.textMuted };
    if (isCurrent) return { bg: Colors.ink, border: Colors.ink, text: '#FFFFFF' };
    if (isCompleted) return { bg: Colors.mint, border: Colors.ink, text: Colors.ink };
    return { bg: '#FFFFFF', border: Colors.border, text: Colors.ink };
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
  };

  return (
    <View style={styles.container}>
      {/* Node Row */}
      <View style={styles.row}>
        {/* Interactive Circle Button */}
        <View style={styles.circleOuter}>
          {isCurrent ? (
            <View
              style={[
                styles.glowRing,
                { borderColor: Colors.lavender },
              ]}
            />
          ) : null}

          <Pressable
            onPressIn={handlePressIn}
            onPressOut={() => setPressed(false)}
            onPress={isLocked ? undefined : onPress}
            disabled={isLocked}
            accessibilityRole="button"
            accessibilityState={{ disabled: isLocked }}
            accessibilityLabel={`${node.title}, ${isLocked ? 'Locked' : node.status}`}
            style={[
              styles.circleSurface,
              {
                backgroundColor: colors.bg,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : isLocked ? 0.78 : 1,
              },
            ]}
          >
            <Ionicons name={getNodeIcon()} size={24} color={colors.text} />
          </Pressable>
        </View>

        {/* Node Information Card */}
        <Pressable
          onPress={isLocked ? undefined : onPress}
          disabled={isLocked}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLocked }}
          style={[
            styles.infoCard,
            isCurrent && styles.infoCardActive,
            isLocked && { backgroundColor: '#FAF9FC', opacity: 0.78 },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.unitText}>LESSON {node.order}</Text>
            {node.isArchived ? (
              <View style={[styles.statusPill, { backgroundColor: Colors.surfaceMuted, marginRight: 6 }]}>
                <Text style={[styles.statusText, { color: Colors.textSecondary }]}>ARCHIVED</Text>
              </View>
            ) : node.isOptionalBonus ? (
              <View style={[styles.statusPill, { backgroundColor: Colors.butterLight, marginRight: 6 }]}>
                <Text style={[styles.statusText, { color: Colors.butterDark }]}>BONUS</Text>
              </View>
            ) : null}
            {isCompleted ? (
              <View style={styles.starsRow}>
                {[1, 2, 3].map((star) => (
                  <Ionicons
                    key={star}
                    name="star"
                    size={14}
                    color={star <= node.starsEarned ? Colors.yellow : '#E2E0EC'}
                  />
                ))}
              </View>
            ) : isLocked ? (
              <View style={[styles.statusPill, { backgroundColor: '#EFEFF5' }]}>
                <Text style={[styles.statusText, { color: Colors.textMuted }]}>LOCKED</Text>
              </View>
            ) : isCurrent ? (
              <View style={[styles.statusPill, { backgroundColor: Colors.lavenderLight }]}>
                <Text style={[styles.statusText, { color: Colors.lavenderDark }]}>ACTIVE</Text>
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
              { backgroundColor: isCompleted ? Colors.mint : '#E8E6F0' },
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
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginRight: 14,
  },
  glowRing: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    borderWidth: 2.5,
  },
  circleSurface: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    ...Shadows.subtle,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  infoCardActive: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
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
    borderRadius: Radius.full,
  },
  statusText: {
    ...Typography.small,
    fontWeight: '800',
    fontSize: 10,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    width: 64,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  connectorLine: {
    width: 4,
    height: '100%',
    borderRadius: Radius.full,
  },
});
