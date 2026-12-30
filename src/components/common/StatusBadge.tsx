import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../../constants/theme';

export interface StatusBadgeProps {
  status:
    | 'APPROVED'
    | 'PENDING'
    | 'REJECTED'
    | 'DRAFT'
    | 'ACTIVE'
    | 'COMPLETED'
    | 'VERIFIED'
    | 'IN_PROGRESS'
    | 'ASSIGNED'
    | 'SUBMITTED'
    | 'REVIEWED'
    | 'OVERDUE'
    | 'NEEDS_SUPPORT'
    | 'EXCELLENT';
  customLabel?: string;
  style?: ViewStyle;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, customLabel, style }) => {
  const getBadgeConfig = () => {
    switch (status) {
      case 'APPROVED':
      case 'ACTIVE':
      case 'COMPLETED':
      case 'VERIFIED':
      case 'REVIEWED':
      case 'EXCELLENT':
        return {
          bg: Colors.mintLight,
          border: Colors.mint,
          text: Colors.mintDark,
          icon: 'checkmark-circle' as const,
          label:
            customLabel ||
            (status === 'REVIEWED'
              ? 'Reviewed'
              : status === 'VERIFIED'
                ? 'Verified'
                : 'Completed'),
        };
      case 'PENDING':
      case 'IN_PROGRESS':
        return {
          bg: Colors.butterLight,
          border: Colors.butter,
          text: Colors.butterDark,
          icon: 'time' as const,
          label: customLabel || 'In Progress',
        };
      case 'SUBMITTED':
        return {
          bg: Colors.lavenderLight,
          border: Colors.lavender,
          text: Colors.lavenderDark,
          icon: 'send' as const,
          label: customLabel || 'Submitted',
        };
      case 'REJECTED':
      case 'OVERDUE':
        return {
          bg: Colors.redLight,
          border: '#F9C6CA',
          text: Colors.redDark,
          icon: 'alert-circle' as const,
          label: customLabel || 'Needs Attention',
        };
      case 'NEEDS_SUPPORT':
        return {
          bg: Colors.peachLight,
          border: Colors.peach,
          text: Colors.peachDark,
          icon: 'hand-left' as const,
          label: customLabel || 'Needs Support',
        };
      case 'ASSIGNED':
      case 'DRAFT':
      default:
        return {
          bg: Colors.skyLight,
          border: Colors.sky,
          text: Colors.skyDark,
          icon: 'document-text' as const,
          label: customLabel || 'Assigned',
        };
    }
  };

  const config = getBadgeConfig();

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg, borderColor: config.border },
        style,
      ]}
    >
      <Ionicons name={config.icon} size={13} color={config.text} style={styles.icon} />
      <Text style={[styles.text, { color: config.text }]}>{config.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  icon: {
    marginRight: 4,
  },
  text: {
    ...Typography.small,
    letterSpacing: 0.2,
  },
});
