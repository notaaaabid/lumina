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
        <Ionicons name="flash" size={compact ? 13 : 15} color={Colors.butterDark} />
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
    backgroundColor: Colors.butterLight,
    borderColor: Colors.butter,
    borderWidth: 1,
    borderRadius: Radius.full,
    ...Shadows.subtle,
  },
  compactBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  fullBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  iconCircle: {
    marginRight: 4,
  },
  text: {
    fontWeight: '800',
    color: Colors.ink,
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
