// ============================================================================
// LUMINA NOTIFICATION CONTEXT
// Reactive student-scoped unread badge count, category filtering, & persistence
// ============================================================================

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { NotificationItem, NotificationCategory } from '../types';
import { notificationService } from '../services/notifications/notificationService';
import { useAuth } from './AuthContext';

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  refresh: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearNotification: (id: string) => Promise<void>;
  filterCategory: (cat: NotificationCategory) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  refresh: async () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  clearNotification: async () => {},
  filterCategory: async () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, role } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const categoryRef = useRef<NotificationCategory>('ALL');

  const loadSnapshot = useCallback(async () => {
    if (!user?.id || role !== 'STUDENT') {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const [visibleList, allList] = await Promise.all([
      notificationService.getNotifications(categoryRef.current, user.id),
      notificationService.getNotifications('ALL', user.id),
    ]);
    setNotifications(visibleList);
    setUnreadCount(allList.filter((n) => !n.read).length);
  }, [user?.id, role]);

  const refresh = useCallback(async () => {
    if (!user?.id || role !== 'STUDENT') {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    await notificationService.syncStudentNotifications(user.id);
    await loadSnapshot();
  }, [user?.id, role, loadSnapshot]);

  useEffect(() => {
    refresh();
    const unsub = notificationService.subscribe(() => {
      void loadSnapshot();
    });
    return unsub;
  }, [refresh, loadSnapshot]);

  const markAsRead = async (id: string) => {
    await notificationService.markAsRead(id, user?.id);
    await loadSnapshot();
  };

  const markAllAsRead = async () => {
    await notificationService.markAllAsRead(user?.id);
    await loadSnapshot();
  };

  const clearNotification = async (id: string) => {
    await notificationService.clearNotification(id, user?.id);
    await loadSnapshot();
  };

  const filterCategory = async (cat: NotificationCategory) => {
    categoryRef.current = cat;
    await loadSnapshot();
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        refresh,
        markAsRead,
        markAllAsRead,
        clearNotification,
        filterCategory,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
