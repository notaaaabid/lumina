import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radius } from '../../constants/theme';

export interface ProgressBarProps {
  progressPercent: number; // 0 to 100
  color?: string;
  height?: number;
  style?: ViewStyle;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progressPercent,
  color = Colors.primary,
  height = 12,
  style,
}) => {
  const clamped = Math.min(100, Math.max(0, progressPercent));

  return (
    <View
      style={[
        styles.track,
        { height, borderRadius: Radius.full },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${clamped}%`,
            backgroundColor: color,
            borderRadius: Radius.full,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    backgroundColor: '#EBEBEB',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
