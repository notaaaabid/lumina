import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { FilterChips } from '../../../components/navigation/FilterChips';
import { EmptyState } from '../../../components/common/EmptyState';
import { useNotifications } from '../../../context/NotificationContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { NotificationCategory, NotificationItem } from '../../../types';

export default function NotificationsScreen() {
  const {
    notifications,
    unreadCount,
    isLoading,
    refresh,
    markAsRead,
    markAllAsRead,
    clearNotification,
    filterCategory,
  } = useNotifications();
  const [selectedCat, setSelectedCat] = useState<NotificationCategory>('ALL');
  const { settings } = useAccessibility();

  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => {});
    }, [refresh])
  );

  const categoryOptions = [
    { id: 'ALL', label: 'All' },
    { id: 'TEACHERS', label: '👩‍🏫 Teachers' },
    { id: 'LEARNING', label: '📚 Learning' },
    { id: 'ACHIEVEMENTS', label: '🏆 Milestones' },
    { id: 'ACCOUNT', label: '👤 Account' },
  ];

  const handleSelectCategory = (catId: string) => {
    const cat = catId as NotificationCategory;
    setSelectedCat(cat);
    void filterCategory(cat);
  };

  const handleMarkAsRead = async (id: string) => {
    const res = await markAsRead(id);
    return res.success;
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
  };

  const handleClearNotification = async (id: string) => {
    await clearNotification(id);
  };

  const handleNotificationPress = async (item: NotificationItem) => {
    if (!item.read) {
      const ok = await handleMarkAsRead(item.id);
      if (!ok) return;
    }
    if (item.deepLinkRoute) {
      router.push(item.deepLinkRoute as any);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Notifications"
        showBack
        rightAction={
          unreadCount > 0 ? (
            <Pressable
              onPress={() => {
                void handleMarkAllAsRead();
              }}
              disabled={isLoading}
              style={styles.markAllBtn}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <Text style={styles.markAllText}>Mark All Read</Text>
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.filterWrap}>
        <FilterChips
          options={categoryOptions}
          selectedId={selectedCat}
          onSelect={handleSelectCategory}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications yet"
            message={
              selectedCat === 'ALL'
                ? 'Updates for your assignments, unlocked achievements, milestones, and teacher sessions will appear here.'
                : 'No notifications in this category right now.'
            }
          />
        ) : (
          notifications.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => handleNotificationPress(item)}
              style={[
                styles.notifCard,
                !item.read && styles.notifCardUnread,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. ${item.read ? 'Read' : 'Unread'}.`}
            >
              <View style={[styles.iconCircle, { backgroundColor: item.color + '20' }]}>
                <Ionicons name={item.icon as any} size={22} color={item.color} />
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.titleRow}>
                  <Text
                    style={[
                      styles.title,
                      !item.read && { fontWeight: '800' },
                      { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
                    ]}
                  >
                    {item.title}
                  </Text>
                  {!item.read ? <View style={styles.unreadDot} /> : null}
                </View>

                <Text style={styles.messageText}>{item.message}</Text>
                <Text style={styles.timestamp}>{item.timestamp}</Text>

                <View style={styles.actionsRow}>
                  {!item.read ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        void handleMarkAsRead(item.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark "${item.title}" as read`}
                      style={styles.actionPill}
                    >
                      <Ionicons name="checkmark-outline" size={14} color={Colors.ink} />
                      <Text style={styles.actionPillText}>Mark as Read</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      void handleClearNotification(item.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Clear "${item.title}"`}
                    style={[styles.actionPill, styles.clearPill]}
                  >
                    <Ionicons name="close-outline" size={14} color={Colors.textSecondary} />
                    <Text style={[styles.actionPillText, { color: Colors.textSecondary }]}>
                      Clear
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  markAllBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  markAllText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '700',
  },
  filterWrap: {
    paddingVertical: 4,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  notifCardUnread: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
    backgroundColor: Colors.lavenderSoft,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...Typography.subtitle,
    color: Colors.ink,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderDark,
    marginLeft: 6,
  },
  messageText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  timestamp: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  clearPill: {
    backgroundColor: Colors.surfaceMuted,
  },
  actionPillText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '700',
    fontSize: 11,
  },
});
