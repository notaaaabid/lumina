import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../../constants/theme';

export interface OfflineNoticeBarProps {
  message?: string;
  style?: ViewStyle;
}

/**
 * Calm inline notice for network-required features.
 * Uses soft neutral/pastel styling (no red colors, no alert dialog, no sound).
 */
export const OfflineNoticeBar: React.FC<OfflineNoticeBarProps> = ({
  message = 'Booking needs an internet connection. Connect to book your session.',
  style,
}) => {
  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="text"
      accessibilityLabel={message}
    >
      <Ionicons
        name="cloud-offline-outline"
        size={18}
        color={Colors.lavenderDark}
        style={styles.icon}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    borderWidth: 1,
    borderColor: Colors.lavender,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  icon: {
    marginRight: 10,
  },
  text: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '600',
    flex: 1,
    lineHeight: 19,
  },
});
