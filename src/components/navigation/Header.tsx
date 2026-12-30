import React from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useNotifications } from '../../context/NotificationContext';
import { useIsOnline } from '../../hooks/useIsOnline';

export interface HeaderProps {
  title: string;
  titleBadge?: React.ReactNode;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  showNotificationBell?: boolean;
  style?: ViewStyle;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  titleBadge,
  subtitle,
  showBack = false,
  onBack,
  rightAction,
  showNotificationBell = false,
  style,
}) => {
  const { settings } = useAccessibility();
  const { unreadCount } = useNotifications();
  const isOnline = useIsOnline();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(student)/home');
    }
  };

  const bgColor = settings.highContrast ? Colors.highContrast.background : Colors.background;
  const textPrimary = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const textSecondary = settings.highContrast ? Colors.highContrast.textSecondary : Colors.textSecondary;
  const borderColor = settings.highContrast ? Colors.highContrast.border : Colors.border;

  return (
    <View style={[styles.wrapper, { backgroundColor: bgColor }, style]}>
      {/* Calm Offline Notice */}
      {!isOnline ? (
        <View style={styles.offlineRibbon}>
          <Ionicons
            name="cloud-offline-outline"
            size={14}
            color={Colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={styles.offlineText}>
            You&apos;re offline. Your progress is saved and will sync when you&apos;re back online.
          </Text>
        </View>
      ) : null}

      <View style={styles.headerRow}>
        <View style={styles.leftCol}>
          {showBack ? (
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={[styles.circleBtn, { borderColor, marginRight: 12 }]}
            >
              <Ionicons name="chevron-back" size={22} color={textPrimary} />
            </Pressable>
          ) : null}

          <View style={styles.titleCol}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.title,
                  {
                    color: textPrimary,
                    fontSize: Math.round(Typography.heading.fontSize * settings.textScaleMultiplier),
                  },
                ]}
                numberOfLines={1}
              >
                {title}
              </Text>
              {titleBadge}
            </View>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: textSecondary }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.rightCol}>
          {rightAction}

          {showNotificationBell ? (
            <Pressable
              onPress={() => router.push('/(student)/notifications')}
              accessibilityRole="button"
              accessibilityLabel={`Notifications. ${unreadCount} unread.`}
              style={[styles.circleBtn, { borderColor, marginLeft: 8 }]}
            >
              <Ionicons name="notifications-outline" size={21} color={textPrimary} />
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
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
    backgroundColor: Colors.background,
  },
  offlineRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  offlineText: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontWeight: '600',
    flexShrink: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    minHeight: 58,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  titleCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    ...Typography.heading,
    color: Colors.ink,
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
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: Colors.red,
    borderRadius: Radius.full,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
