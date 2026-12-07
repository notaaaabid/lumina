// ============================================================================
// LUMINA NOTIFICATION SERVICE
// In-App Notification Center, category filtering, and deep link navigation
// ============================================================================

import { NotificationItem, NotificationCategory } from '../../types';
import { Colors } from '../../constants/theme';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_1',
    category: 'TEACHERS',
    title: 'Upcoming Video Session at 3:00 PM',
    message: 'Your math session with Sarah Jenkins begins in 2 hours. Tap to view notes.',
    timestamp: '2 hours ago',
    read: false,
    deepLinkRoute: '/(student)/sessions/call/sess_today_01',
    icon: 'videocam',
    color: Colors.blue,
  },
  {
    id: 'notif_2',
    category: 'ACHIEVEMENTS',
    title: 'Achievement Unlocked: Steady Flame! 🔥',
    message: 'You reached a 5-day calm learning streak. Keep moving at your own pace.',
    timestamp: 'Yesterday',
    read: false,
    deepLinkRoute: '/(student)/progress',
    icon: 'flame',
    color: Colors.orange,
  },
  {
    id: 'notif_3',
    category: 'LEARNING',
    title: 'Teacher Assignment: Visual Addition',
    message: 'Sarah assigned "Visual Addition Patterns" for you to practice with blocks.',
    timestamp: '1 day ago',
    read: true,
    deepLinkRoute: '/(student)/lesson/lesson_math_2',
    icon: 'document-text',
    color: Colors.purple,
  },
  {
    id: 'notif_4',
    category: 'ACCOUNT',
    title: 'Welcome to Lumina! 🌱',
    message: 'Explore subjects, personalize your accessibility settings, and learn comfortably.',
    timestamp: '5 days ago',
    read: true,
    deepLinkRoute: '/(student)/profile',
    icon: 'sparkles',
    color: Colors.primary,
  },
];

class NotificationService {
  private notifications: NotificationItem[] = INITIAL_NOTIFICATIONS;

  async getNotifications(category: NotificationCategory = 'ALL'): Promise<NotificationItem[]> {
    const saved = await getItem<NotificationItem[] | null>(StorageKeys.NOTIFICATIONS, null);
    if (saved) {
      this.notifications = saved;
    }
    if (category === 'ALL') {
      return this.notifications;
    }
    return this.notifications.filter((n) => n.category === category);
  }

  async markAsRead(id: string): Promise<void> {
    this.notifications = this.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    await setItem(StorageKeys.NOTIFICATIONS, this.notifications);
  }

  async markAllAsRead(): Promise<void> {
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    await setItem(StorageKeys.NOTIFICATIONS, this.notifications);
  }

  async getUnreadCount(): Promise<number> {
    const list = await this.getNotifications('ALL');
    return list.filter((n) => !n.read).length;
  }
}

export const notificationService = new NotificationService();
