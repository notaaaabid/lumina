import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { FilterChips } from '../../../components/navigation/FilterChips';
import { EmptyState } from '../../../components/common/EmptyState';
import { useNotifications } from '../../../context/NotificationContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { NotificationCategory, NotificationItem } from '../../../types';

export default function NotificationsScreen() {
  const { notifications, markAsRead, markAllAsRead, filterCategory } = useNotifications();
  const [selectedCat, setSelectedCat] = useState<NotificationCategory>('ALL');
  const { settings } = useAccessibility();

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
    filterCategory(cat);
  };

  const handleNotificationPress = (item: NotificationItem) => {
    markAsRead(item.id);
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
          <Pressable
            onPress={markAllAsRead}
            style={styles.markAllBtn}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
          >
            <Text style={styles.markAllText}>Mark read</Text>
          </Pressable>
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
            title="All caught up!"
            message="No unread notifications in this category."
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
    backgroundColor: '#F7F7F7',
  },
  markAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#F3F4F6',
  },
  markAllText: {
    ...Typography.caption,
    color: Colors.blue,
    fontWeight: '700',
  },
  filterWrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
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
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.subtle,
  },
  notifCardUnread: {
    borderColor: Colors.primary,
    backgroundColor: '#FAFEF8',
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
    color: Colors.textPrimary,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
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
});
