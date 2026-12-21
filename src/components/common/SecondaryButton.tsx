import React, { useState } from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface SecondaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  size?: 'small' | 'medium' | 'large';
  accessibilityLabel?: string;
  color?: string;
}

export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  icon,
  style,
  textStyle,
  size = 'medium',
  accessibilityLabel,
  color = Colors.ink,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const getHeight = () => {
    if (size === 'small') return 44;
    if (size === 'large') return 56;
    return 50;
  };

  const height = getHeight();

  const handlePressIn = () => {
    if (disabled || loading) return;
    setPressed(true);
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.button,
        {
          height,
          backgroundColor: '#FFFFFF',
          borderColor: disabled
            ? '#E8E6F0'
            : settings.highContrast
            ? Colors.highContrast.border
            : Colors.border,
          opacity: pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {icon ? <View style={styles.iconContainer}>{icon}</View> : null}
          <Text
            style={[
              styles.title,
              {
                color: disabled ? Colors.textMuted : color,
                fontSize: Typography.button.fontSize * settings.textScaleMultiplier,
              },
              textStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: Spacing.touchTargetMin,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    ...Shadows.subtle,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    marginRight: 8,
  },
  title: {
    ...Typography.button,
    fontWeight: '700',
  },
});
