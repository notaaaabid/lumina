import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export const FloatingAiButton: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { settings } = useAccessibility();

  const bottomOffset = Math.max(insets.bottom, 10) + 84;

  const handlePress = () => {
    router.push('/(student)/ai/assistant');
  };

  return (
    <View pointerEvents="box-none" style={[styles.container, { bottom: bottomOffset }]}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Ask Lumina AI Doubt Assistant"
        accessibilityHint="Opens the educational AI chat assistant for step-by-step help"
        style={({ pressed }) => [
          styles.button,
          settings.highContrast && styles.buttonHighContrast,
          pressed && {
            opacity: 0.9,
            transform: settings.reducedAnimation ? [] : [{ scale: 0.96 }],
          },
        ]}
      >
        <Ionicons name="sparkles" size={24} color={Colors.lavender} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 16,
    zIndex: 50,
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.lavender,
    ...Shadows.medium,
  },
  buttonHighContrast: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
});
