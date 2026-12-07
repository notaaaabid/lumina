import React from 'react';
import { ScrollView, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import * as Haptics from 'expo-haptics';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface FilterChipOption {
  id: string;
  label: string;
  icon?: string;
}

export interface FilterChipsProps {
  options: FilterChipOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  style?: ViewStyle;
}

export const FilterChips: React.FC<FilterChipsProps> = ({
  options,
  selectedId,
  onSelect,
  style,
}) => {
  const { settings } = useAccessibility();

  const handleSelect = (id: string) => {
    if (settings.hapticFeedback) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onSelect(id);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, style]}
    >
      {options.map((opt) => {
        const isSelected = opt.id === selectedId;
        return (
          <Pressable
            key={opt.id}
            onPress={() => handleSelect(opt.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            style={[
              styles.chip,
              isSelected ? styles.chipSelected : styles.chipUnselected,
            ]}
          >
            <Text
              style={[
                styles.label,
                isSelected ? styles.labelSelected : styles.labelUnselected,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radius.full,
    marginRight: 8,
    borderWidth: 1.5,
    ...Shadows.subtle,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  chipUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: Colors.border,
  },
  label: {
    ...Typography.caption,
    fontWeight: '700',
  },
  labelSelected: {
    color: '#FFFFFF',
  },
  labelUnselected: {
    color: Colors.textPrimary,
  },
});
