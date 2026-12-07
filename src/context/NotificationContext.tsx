// ============================================================================
// LUMINA NOTIFICATION CONTEXT
// Reactive unread notification badge count and list updates
// ============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { NotificationItem, NotificationCategory } from '../types';
import { notificationService } from '../services/notifications/notificationService';

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  refresh: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  filterCategory: (cat: NotificationCategory) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  refresh: async () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  filterCategory: async () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(async () => {
    const list = await notificationService.getNotifications('ALL');
    setNotifications(list);
    const count = await notificationService.getUnreadCount();
    setUnreadCount(count);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const markAsRead = async (id: string) => {
    await notificationService.markAsRead(id);
    await refresh();
  };

  const markAllAsRead = async () => {
    await notificationService.markAllAsRead();
    await refresh();
  };

  const filterCategory = async (cat: NotificationCategory) => {
    const list = await notificationService.getNotifications(cat);
    setNotifications(list);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        refresh,
        markAsRead,
        markAllAsRead,
        filterCategory,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
