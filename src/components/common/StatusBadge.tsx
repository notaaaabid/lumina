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
      case 'REVIEWED':
      case 'EXCELLENT':
        return {
          bg: '#E5F9D3',
          border: Colors.primary,
          text: Colors.primaryDark,
          icon: 'checkmark-circle' as const,
          label: customLabel || (status === 'REVIEWED' ? 'Reviewed' : 'Completed'),
        };
      case 'PENDING':
      case 'IN_PROGRESS':
        return {
          bg: '#FFF8D9',
          border: Colors.yellowDark,
          text: '#8A6200',
          icon: 'time' as const,
          label: customLabel || 'In Progress',
        };
      case 'SUBMITTED':
        return {
          bg: Colors.tealLight,
          border: Colors.teal,
          text: Colors.tealDark,
          icon: 'send' as const,
          label: customLabel || 'Submitted',
        };
      case 'REJECTED':
      case 'OVERDUE':
        return {
          bg: '#FFECEC',
          border: Colors.red,
          text: Colors.redDark,
          icon: 'alert-circle' as const,
          label: customLabel || 'Needs Attention',
        };
      case 'NEEDS_SUPPORT':
        return {
          bg: '#FFF0D9',
          border: Colors.orange,
          text: Colors.orangeDark,
          icon: 'hand-left' as const,
          label: customLabel || 'Needs Support',
        };
      case 'ASSIGNED':
      case 'DRAFT':
      default:
        return {
          bg: '#DDF4FE',
          border: Colors.blue,
          text: Colors.blueDark,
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
    borderWidth: 1.5,
    alignSelf: 'flex-start',
  },
  icon: {
    marginRight: 4,
  },
  text: {
    ...Typography.small,
    letterSpacing: 0.3,
  },
});
