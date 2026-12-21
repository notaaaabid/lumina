import React, { useState } from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radius, Shadows } from '../../constants/theme';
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
  size = 44,
  backgroundColor = '#FFFFFF',
  borderColor = Colors.border,
  disabled = false,
  style,
  accessibilityLabel,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const handlePressIn = () => {
    if (disabled) return;
    setPressed(true);
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={() => setPressed(false)}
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
          borderColor: settings.highContrast ? Colors.highContrast.border : borderColor,
          borderRadius: Radius.full,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  surface: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    ...Shadows.subtle,
  },
});
