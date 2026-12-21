import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useNotifications } from '../../context/NotificationContext';
import { useOffline } from '../../context/OfflineContext';

export interface HomeHeaderProps {
  studentName?: string;
  avatar?: string;
  subtitle?: string;
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  studentName,
  avatar = '🌱',
  subtitle = 'Student',
}) => {
  const { settings } = useAccessibility();
  const { unreadCount } = useNotifications();
  const { status: offlineStatus } = useOffline();

  const firstName = studentName?.trim() ? studentName.trim().split(' ')[0] : 'Learner';

  const bgColor = settings.highContrast ? Colors.highContrast.background : Colors.background;
  const textPrimary = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const textSecondary = settings.highContrast
    ? Colors.highContrast.textSecondary
    : Colors.textSecondary;
  const borderColor = settings.highContrast ? Colors.highContrast.border : Colors.border;

  return (
    <View style={[styles.wrapper, { backgroundColor: bgColor }]}>
      {offlineStatus.isOffline ? (
        <View style={styles.offlineRibbon}>
          <Ionicons name="cloud-offline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.offlineText}>
            You're learning offline • Progress is saved safely
          </Text>
        </View>
      ) : offlineStatus.isSyncing ? (
        <View style={[styles.offlineRibbon, { backgroundColor: Colors.lavenderDark }]}>
          <Ionicons name="sync" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.offlineText}>Syncing your progress with Lumina...</Text>
        </View>
      ) : null}

      <View style={styles.row}>
        {/* Left: Avatar + Hey, Name + Role/Level */}
        <Pressable
          onPress={() => router.push('/(student)/profile')}
          accessibilityRole="button"
          accessibilityLabel={`Profile for ${firstName}`}
          style={styles.userCluster}
        >
          <View style={[styles.avatarCircle, { borderColor }]}>
            <Text style={styles.avatarEmoji}>{avatar}</Text>
          </View>
          <View style={styles.nameCol}>
            <Text
              style={[
                styles.greetingText,
                {
                  color: textPrimary,
                  fontSize: Math.round(16 * settings.textScaleMultiplier),
                },
              ]}
              numberOfLines={1}
            >
              Hey, {firstName}
            </Text>
            <Text
              style={[
                styles.subtitle,
                {
                  color: textSecondary,
                  fontSize: Math.round(12 * settings.textScaleMultiplier),
                },
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          </View>
        </Pressable>

        {/* Right: Notification Bell */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => router.push('/(student)/notifications')}
            accessibilityRole="button"
            accessibilityLabel={`Notifications. ${unreadCount} unread.`}
            style={[styles.iconCircleBtn, { borderColor }]}
          >
            <Ionicons name="notifications-outline" size={20} color={textPrimary} />
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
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
    backgroundColor: Colors.inkSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  offlineText: {
    ...Typography.small,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 12,
  },
  userCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  nameCol: {
    flex: 1,
  },
  greetingText: {
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 1,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.butter,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radius.full,
    ...Shadows.subtle,
  },
  streakText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.ink,
  },
  iconCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Shadows.subtle,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: Colors.red,
    borderRadius: Radius.full,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
});
