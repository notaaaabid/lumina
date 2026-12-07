import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface XPIndicatorProps {
  xp: number;
  compact?: boolean;
  style?: ViewStyle;
}

export const XPIndicator: React.FC<XPIndicatorProps> = ({ xp, compact = false, style }) => {
  const { settings } = useAccessibility();

  return (
    <View
      style={[
        styles.badge,
        compact ? styles.compactBadge : styles.fullBadge,
        style,
      ]}
      accessibilityLabel={`${xp} Experience Points`}
    >
      <View style={styles.iconCircle}>
        <Ionicons name="flash" size={compact ? 13 : 16} color="#FFB800" />
      </View>
      <Text
        style={[
          styles.text,
          compact ? styles.compactText : styles.fullText,
          { fontSize: (compact ? 13 : 15) * settings.textScaleMultiplier },
        ]}
      >
        {xp} {compact ? 'XP' : 'XP Earned'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E5',
    borderColor: '#FFE58F',
    borderWidth: 1.5,
    borderRadius: Radius.full,
    ...Shadows.subtle,
  },
  compactBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  fullBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  iconCircle: {
    marginRight: 4,
  },
  text: {
    fontWeight: '800',
    color: '#996B00',
  },
  compactText: {
    ...Typography.small,
    fontWeight: '800',
  },
  fullText: {
    ...Typography.subtitle,
    fontWeight: '800',
  },
});
