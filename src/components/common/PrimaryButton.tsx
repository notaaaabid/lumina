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

export interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'blue' | 'purple' | 'yellow' | 'orange' | 'red' | 'neutral';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  size?: 'small' | 'medium' | 'large';
  accessibilityLabel?: string;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  trailingIcon,
  style,
  textStyle,
  size = 'medium',
  accessibilityLabel,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const getColors = () => {
    if (disabled) {
      return {
        bg: '#E8E6F0',
        border: '#DDD9EB',
        text: '#9E9DAB',
      };
    }
    switch (variant) {
      case 'blue':
        return { bg: Colors.sky, border: Colors.ink, text: Colors.ink };
      case 'purple':
        return { bg: Colors.lavender, border: Colors.ink, text: Colors.ink };
      case 'yellow':
        return { bg: Colors.butter, border: Colors.ink, text: Colors.ink };
      case 'orange':
        return { bg: Colors.peach, border: Colors.ink, text: Colors.ink };
      case 'red':
        return { bg: Colors.red, border: Colors.redDark, text: '#FFFFFF' };
      case 'neutral':
        return { bg: '#FFFFFF', border: Colors.border, text: Colors.ink };
      case 'primary':
      default:
        return { bg: Colors.ink, border: Colors.ink, text: '#FFFFFF' };
    }
  };

  const getHeight = () => {
    if (size === 'small') return 44;
    if (size === 'large') return 56;
    return 50;
  };

  const colors = getColors();
  const height = getHeight();

  const handlePressIn = () => {
    if (disabled || loading) return;
    setPressed(true);
  };

  const handlePress = () => {
    if (disabled || loading) return;
    onPress();
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={() => setPressed(false)}
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.button,
        {
          height,
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: variant === 'neutral' || colors.border !== colors.bg ? 1.5 : 0,
          opacity: pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {icon ? <View style={styles.iconContainer}>{icon}</View> : null}
          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontSize: Typography.button.fontSize * settings.textScaleMultiplier,
              },
              textStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {trailingIcon ? <View style={styles.trailingContainer}>{trailingIcon}</View> : null}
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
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
  trailingContainer: {
    marginLeft: 10,
  },
  title: {
    ...Typography.button,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
