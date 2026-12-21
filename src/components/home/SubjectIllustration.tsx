import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '../../constants/theme';
import { SubjectId } from '../../types';

export interface SubjectVisualConfig {
  primary: string;
  pastel: string;
  light: string;
  dark: string;
  border: string;
  textOnLight: string;
  iconBg: string;
  iconColor: string;
  mainIcon: keyof typeof Ionicons.glyphMap;
  accentIcon: keyof typeof Ionicons.glyphMap;
  secondaryIcon: keyof typeof Ionicons.glyphMap;
  shortName: string;
}

export const SUBJECT_VISUALS: Record<SubjectId, SubjectVisualConfig> = {
  math: {
    primary: Colors.sky,
    pastel: Colors.sky,
    light: Colors.skyLight,
    dark: Colors.skyDark,
    border: '#A9DAFF',
    textOnLight: Colors.skyDark,
    iconBg: '#FFFFFF',
    iconColor: Colors.ink,
    mainIcon: 'calculator-outline',
    accentIcon: 'shapes-outline',
    secondaryIcon: 'add-circle-outline',
    shortName: 'Mathematics',
  },
  english: {
    primary: Colors.lavender,
    pastel: Colors.lavender,
    light: Colors.lavenderLight,
    dark: Colors.lavenderDark,
    border: '#B9A3FF',
    textOnLight: Colors.lavenderDark,
    iconBg: '#FFFFFF',
    iconColor: Colors.ink,
    mainIcon: 'book-outline',
    accentIcon: 'chatbubble-ellipses-outline',
    secondaryIcon: 'sparkles-outline',
    shortName: 'English',
  },
  general: {
    primary: Colors.butter,
    pastel: Colors.butter,
    light: Colors.butterLight,
    dark: Colors.butterDark,
    border: '#F2CF5E',
    textOnLight: Colors.butterDark,
    iconBg: '#FFFFFF',
    iconColor: Colors.ink,
    mainIcon: 'compass-outline',
    accentIcon: 'planet-outline',
    secondaryIcon: 'leaf-outline',
    shortName: 'General Knowledge',
  },
  lifeskills: {
    primary: Colors.peach,
    pastel: Colors.peach,
    light: Colors.peachLight,
    dark: Colors.peachDark,
    border: '#F7BC96',
    textOnLight: Colors.peachDark,
    iconBg: '#FFFFFF',
    iconColor: Colors.ink,
    mainIcon: 'heart-outline',
    accentIcon: 'sunny-outline',
    secondaryIcon: 'checkmark-circle-outline',
    shortName: 'Life Skills',
  },
};

interface SubjectIllustrationProps {
  subjectId: SubjectId;
  size?: 'hero' | 'compact';
  style?: ViewStyle;
}

/**
 * Clean pastel educational illustration badge matching the unified Lumina design system.
 */
export const SubjectIllustration: React.FC<SubjectIllustrationProps> = ({
  subjectId,
  size = 'hero',
  style,
}) => {
  const theme = SUBJECT_VISUALS[subjectId] || SUBJECT_VISUALS.math;

  if (size === 'compact') {
    return (
      <View
        style={[
          styles.compactBox,
          { backgroundColor: theme.iconBg },
          style,
        ]}
      >
        <Ionicons name={theme.mainIcon} size={20} color={theme.iconColor} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.heroBox,
        {
          backgroundColor: 'rgba(255,255,255,0.72)',
          borderColor: 'rgba(20,20,24,0.12)',
        },
        style,
      ]}
    >
      <View style={[styles.backdropCircle, { backgroundColor: theme.pastel }]} />

      <View style={styles.accentFloating}>
        <Ionicons name={theme.accentIcon} size={13} color={Colors.ink} />
      </View>

      <View style={styles.centerBadge}>
        <Ionicons name={theme.mainIcon} size={28} color={Colors.ink} />
      </View>

      <View style={styles.secondaryFloating}>
        <Ionicons name={theme.secondaryIcon} size={12} color={Colors.ink} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  compactBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBox: {
    width: 96,
    height: 112,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  backdropCircle: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: Radius.full,
    opacity: 0.45,
  },
  centerBadge: {
    width: 54,
    height: 54,
    borderRadius: Radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentFloating: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryFloating: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
