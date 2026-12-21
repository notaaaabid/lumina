import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { PrimaryButton } from './PrimaryButton';
import { SecondaryButton } from './SecondaryButton';
import { Ionicons } from '@expo/vector-icons';

export interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'red' | 'blue' | 'yellow' | 'orange' | 'neutral' | 'purple';
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  confirmStyle?: ViewStyle;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  icon = 'help-circle-outline',
  iconColor = Colors.lavenderDark,
  onConfirm,
  onCancel,
  loading = false,
  confirmStyle,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onCancel} />
        <View style={styles.card}>
          <View style={[styles.iconCircle, { backgroundColor: iconColor + '1F' }]}>
            <Ionicons name={icon} size={30} color={iconColor} />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actionRow}>
            <SecondaryButton
              title={cancelLabel}
              onPress={onCancel}
              style={{ flex: 1, marginRight: 6 }}
              disabled={loading}
            />
            <PrimaryButton
              title={confirmLabel}
              onPress={onConfirm}
              variant={confirmVariant}
              style={confirmStyle ? { flex: 1, marginLeft: 6, ...confirmStyle } : { flex: 1, marginLeft: 6 }}
              loading={loading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 24, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    ...Shadows.medium,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.title,
    color: Colors.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  actionRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
