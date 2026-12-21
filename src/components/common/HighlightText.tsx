import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Colors, Radius, FontFamily } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface HighlightTextProps {
  prefix?: string;
  highlight: string;
  suffix?: string;
  highlightColor?: string;
  fontSize?: number;
  align?: 'left' | 'center';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

/**
 * Signature display headline with a soft pastel pill highlight behind the keyword,
 * matching the reference visual language while staying legible and ASD-friendly.
 */
export const HighlightText: React.FC<HighlightTextProps> = ({
  prefix = '',
  highlight,
  suffix = '',
  highlightColor = Colors.lavender,
  fontSize = 28,
  align = 'left',
  style,
  textStyle,
}) => {
  const { settings } = useAccessibility();
  const scaledSize = Math.round(fontSize * settings.textScaleMultiplier);
  const lineHeight = Math.round(scaledSize * 1.24);
  const textColor = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const pillBg = settings.highContrast ? '#FFE37D' : highlightColor;

  return (
    <View
      style={[
        styles.wrap,
        align === 'center' && styles.wrapCenter,
        style,
      ]}
    >
      {prefix ? (
        <Text
          style={[
            styles.word,
            { fontSize: scaledSize, lineHeight, color: textColor },
            textStyle,
          ]}
        >
          {prefix}
        </Text>
      ) : null}

      <View style={[styles.pill, { backgroundColor: pillBg }]}>
        <Text
          style={[
            styles.word,
            { fontSize: scaledSize, lineHeight, color: textColor },
            textStyle,
          ]}
        >
          {highlight}
        </Text>
      </View>

      {suffix ? (
        <Text
          style={[
            styles.word,
            { fontSize: scaledSize, lineHeight, color: textColor },
            textStyle,
          ]}
        >
          {suffix}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  wrapCenter: {
    justifyContent: 'center',
  },
  word: {
    fontFamily: FontFamily.extrabold,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 1,
    borderRadius: Radius.sm,
  },
});
