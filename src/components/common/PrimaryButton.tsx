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
import * as Haptics from 'expo-haptics';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'blue' | 'purple' | 'yellow' | 'orange' | 'red' | 'neutral';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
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
        bg: '#E5E5E5',
        bevel: '#CECECE',
        text: '#AFAFAF',
      };
    }
    switch (variant) {
      case 'blue':
        return { bg: Colors.blue, bevel: Colors.blueDark, text: '#FFFFFF' };
      case 'purple':
        return { bg: Colors.purple, bevel: Colors.purpleDark, text: '#FFFFFF' };
      case 'yellow':
        return { bg: Colors.yellow, bevel: Colors.yellowDark, text: '#3C3C3C' };
      case 'orange':
        return { bg: Colors.orange, bevel: Colors.orangeDark, text: '#FFFFFF' };
      case 'red':
        return { bg: Colors.red, bevel: Colors.redDark, text: '#FFFFFF' };
      case 'neutral':
        return { bg: '#FFFFFF', bevel: '#D5D5D5', text: Colors.textPrimary };
      case 'primary':
      default:
        return { bg: Colors.primary, bevel: Colors.primaryDark, text: '#FFFFFF' };
    }
  };

  const getHeight = () => {
    if (size === 'small') return 44;
    if (size === 'large') return 60;
    return 52;
  };

  const colors = getColors();
  const height = getHeight();

  const handlePressIn = () => {
    if (disabled || loading) return;
    setPressed(true);
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  const handlePress = () => {
    if (disabled || loading) return;
    onPress();
  };

  return (
    <View style={[styles.outerContainer, { height }, style]}>
      {/* 3D Bottom Bevel Shadow */}
      <View
        style={[
          styles.bevel,
          {
            backgroundColor: colors.bevel,
            borderRadius: Radius.lg,
          },
        ]}
      />
      {/* Interactive Top Surface */}
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        accessibilityState={{ disabled: disabled || loading }}
        style={[
          styles.surface,
          {
            backgroundColor: colors.bg,
            borderRadius: Radius.lg,
            height: height - Shadows.buttonBevel,
            transform: [{ translateY: pressed ? Shadows.buttonBevel : 0 }],
          },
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
            >
              {title}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    position: 'relative',
    minHeight: Spacing.touchTargetMin,
  },
  bevel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: Shadows.buttonBevel,
  },
  surface: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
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
    letterSpacing: 0.2,
  },
});
