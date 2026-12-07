import React from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useNotifications } from '../../context/NotificationContext';
import { useOffline } from '../../context/OfflineContext';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  showNotificationBell?: boolean;
  style?: ViewStyle;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightAction,
  showNotificationBell = false,
  style,
}) => {
  const { settings } = useAccessibility();
  const { unreadCount } = useNotifications();
  const { status: offlineStatus, syncNow } = useOffline();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(student)/home');
    }
  };

  return (
    <View style={[styles.wrapper, style]}>
      {/* Offline Alert Ribbon */}
      {offlineStatus.isOffline ? (
        <View style={styles.offlineRibbon}>
          <Ionicons name="cloud-offline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.offlineText}>
            You're learning offline • Progress is saved safely
          </Text>
        </View>
      ) : offlineStatus.isSyncing ? (
        <View style={[styles.offlineRibbon, { backgroundColor: Colors.blue }]}>
          <Ionicons name="sync" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.offlineText}>Syncing your progress with Lumina...</Text>
        </View>
      ) : null}

      <View style={styles.headerRow}>
        <View style={styles.leftCol}>
          {showBack ? (
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backBtn}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
            </Pressable>
          ) : null}

          <View style={styles.titleCol}>
            <Text
              style={[
                styles.title,
                { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        </View>

        <View style={styles.rightCol}>
          {rightAction}

          {showNotificationBell ? (
            <Pressable
              onPress={() => router.push('/(student)/notifications')}
              accessibilityRole="button"
              accessibilityLabel={`Notifications. ${unreadCount} unread.`}
              style={styles.bellBtn}
            >
              <Ionicons name="notifications-outline" size={24} color={Colors.textPrimary} />
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.border,
  },
  offlineRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6B7280',
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  offlineText: {
    ...Typography.small,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 56,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: '#F3F4F6',
  },
  titleCol: {
    flex: 1,
  },
  title: {
    ...Typography.title,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: '#F3F4F6',
    marginLeft: 8,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: Colors.red,
    borderRadius: Radius.full,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    ...Typography.small,
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
