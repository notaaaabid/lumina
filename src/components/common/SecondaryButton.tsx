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
  color = Colors.textPrimary,
}) => {
  const [pressed, setPressed] = useState(false);
  const { settings } = useAccessibility();

  const getHeight = () => {
    if (size === 'small') return 44;
    if (size === 'large') return 60;
    return 52;
  };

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

  return (
    <View style={[styles.outerContainer, { height }, style]}>
      {/* 3D Bottom Bevel Shadow */}
      <View
        style={[
          styles.bevel,
          {
            backgroundColor: disabled ? '#E5E5E5' : '#D0D0D0',
            borderRadius: Radius.lg,
          },
        ]}
      />
      {/* Interactive Surface */}
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        accessibilityState={{ disabled: disabled || loading }}
        style={[
          styles.surface,
          {
            backgroundColor: '#FFFFFF',
            borderColor: disabled ? '#E5E5E5' : '#E0E0E0',
            borderRadius: Radius.lg,
            height: height - Shadows.buttonBevel,
            transform: [{ translateY: pressed ? Shadows.buttonBevel : 0 }],
          },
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
                  color: disabled ? '#AFAFAF' : color,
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
    borderWidth: 2,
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
  },
});
