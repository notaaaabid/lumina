import React, { useState } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Radius, Shadows, Spacing } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface IconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  size?: number;
  backgroundColor?: string;
  borderColor?: string;
  bevelColor?: string;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onPress,
  size = 48,
  backgroundColor = '#FFFFFF',
  borderColor = '#E5E5E5',
  bevelColor = '#D5D5D5',
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const handlePressIn = () => {
    if (disabled) return;
    setPressed(true);
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  return (
    <View style={[{ width: size, height: size + Shadows.buttonBevel }, style]}>
      {/* Bevel */}
      <View
        style={[
          styles.bevel,
          {
            backgroundColor: bevelColor,
            borderRadius: Radius.full,
          },
        ]}
      />
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        style={[
          styles.surface,
          {
            width: size,
            height: size,
            backgroundColor,
            borderColor,
            borderRadius: Radius.full,
            transform: [{ translateY: pressed ? Shadows.buttonBevel : 0 }],
          },
        ]}
      >
        {icon}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  bevel: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: Shadows.buttonBevel,
    bottom: 0,
  },
  surface: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
});
