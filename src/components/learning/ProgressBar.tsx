import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radius } from '../../constants/theme';

export interface ProgressBarProps {
  progressPercent: number; // 0 to 100
  color?: string;
  height?: number;
  showThumb?: boolean;
  style?: ViewStyle;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progressPercent,
  color = Colors.lavender,
  height = 10,
  showThumb = false,
  style,
}) => {
  const clamped = Math.min(100, Math.max(0, progressPercent));

  return (
    <View
      style={[
        styles.wrapper,
        { height: showThumb ? Math.max(height, 18) : height },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <View
        style={[
          styles.track,
          { height, borderRadius: Radius.full },
        ]}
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

      {showThumb ? (
        <View
          style={[
            styles.thumb,
            {
              left: `${clamped}%`,
              marginLeft: -9,
            },
          ]}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    width: '100%',
    backgroundColor: '#EDEBF5',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  thumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: Colors.ink,
  },
});
