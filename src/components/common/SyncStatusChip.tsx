import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../../constants/theme';
import { useOffline } from '../../context/OfflineContext';
import { useIsOnline } from '../../hooks/useIsOnline';

export interface SyncStatusChipProps {
  compact?: boolean;
  showFailedRetry?: boolean;
}

const OFFLINE_MESSAGE =
  "You're offline. Your progress is saved and will sync when you're back online.";

/**
 * Calm, non-alarmist offline & sync status indicator.
 * Shows the offline notice only when offline, and shows an unobtrusive retry
 * action on the Profile screen only when online with permanently failed ops.
 * Never displays pending counts or sync chips while online.
 */
export const SyncStatusChip: React.FC<SyncStatusChipProps> = ({
  compact = false,
  showFailedRetry = false,
}) => {
  const isOnline = useIsOnline();
  const { status, retryFailed } = useOffline();

  if (!isOnline) {
    return (
      <View
        style={[styles.chip, styles.offlineChip, compact && styles.chipCompact]}
        accessibilityRole="text"
        accessibilityLabel={OFFLINE_MESSAGE}
      >
        <Ionicons
          name="cloud-offline-outline"
          size={14}
          color={Colors.textSecondary}
          style={styles.icon}
        />
        <Text style={[styles.label, { color: Colors.textSecondary }]}>
          {OFFLINE_MESSAGE}
        </Text>
      </View>
    );
  }

  if (showFailedRetry && status.failedPermanentCount > 0) {
    return (
      <Pressable
        onPress={() => {
          void retryFailed();
        }}
        accessibilityRole="button"
        accessibilityLabel="Couldn't sync some items. Try again."
        style={[styles.chip, styles.attentionChip, compact && styles.chipCompact]}
      >
        <Ionicons
          name="refresh-outline"
          size={14}
          color={Colors.textSecondary}
          style={styles.icon}
        />
        <Text style={[styles.label, { color: Colors.textSecondary }]}>
          Couldn&apos;t sync some items. Try again
        </Text>
      </Pressable>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    gap: 6,
  },
  chipCompact: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  icon: {
    marginRight: 1,
  },
  label: {
    ...Typography.small,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  offlineChip: {
    backgroundColor: Colors.surfaceMuted,
    borderColor: Colors.border,
  },
  attentionChip: {
    backgroundColor: Colors.surfaceMuted,
    borderColor: Colors.border,
  },
});
