// ============================================================================
// LUMINA NOTIFICATION CONTEXT
// Reactive student-scoped notification sync, unread badge count & persistence
// ============================================================================

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { NotificationItem, NotificationCategory } from '../types';
import {
  notificationService,
  NotificationActionResult,
} from '../services/notifications/notificationService';
import { useAuth } from './AuthContext';

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  refresh: () => Promise<void>;
  markAsRead: (id: string) => Promise<NotificationActionResult>;
  markAllAsRead: () => Promise<NotificationActionResult>;
  clearNotification: (id: string) => Promise<NotificationActionResult>;
  filterCategory: (cat: NotificationCategory) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
  clearError: () => {},
  refresh: async () => {},
  markAsRead: async () => ({ success: false }),
  markAllAsRead: async () => ({ success: false }),
  clearNotification: async () => ({ success: false }),
  filterCategory: async () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isLoaded, isSignedIn, user, role } = useAuth();
  const userId = user?.id ?? null;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryRef = useRef<NotificationCategory>('ALL');
  const syncedUserIdRef = useRef<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const loadSnapshot = useCallback(async () => {
    if (!isSignedIn || !userId || role !== 'STUDENT') {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const [visibleList, allList] = await Promise.all([
      notificationService.getNotifications(categoryRef.current, userId),
      notificationService.getNotifications('ALL', userId),
    ]);
    setNotifications(visibleList);
    setUnreadCount(allList.filter((n) => !n.read).length);
  }, [isSignedIn, userId, role]);

  const refresh = useCallback(async () => {
    if (!isLoaded || !isSignedIn || !userId || role !== 'STUDENT') {
      await loadSnapshot();
      return;
    }

    setIsLoading(true);
    try {
      await notificationService.syncStudentNotifications(userId);
      setError(null);
      await loadSnapshot();
      const unread = await notificationService.getUnreadCount(userId);
      setUnreadCount(unread);
    } finally {
      setIsLoading(false);
    }
  }, [isLoaded, isSignedIn, userId, role, loadSnapshot]);

  // Sign-in / app-start check: runs once per signed-in student userId (never depends on Clerk objects)
  useEffect(() => {
    let active = true;

    const runSignInSync = async () => {
      if (!isLoaded) return;

      if (!isSignedIn || !userId || role !== 'STUDENT') {
        syncedUserIdRef.current = null;
        if (active) {
          setError(null);
          await loadSnapshot();
        }
        return;
      }

      if (syncedUserIdRef.current === userId) {
        return;
      }

      syncedUserIdRef.current = userId;
      setIsLoading(true);
      try {
        await notificationService.syncStudentNotifications(userId);
        if (!active) return;
        setError(null);
        await loadSnapshot();
        const count = await notificationService.getUnreadCount(userId);
        if (active) {
          setUnreadCount(count);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void runSignInSync();

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, userId, role, loadSnapshot]);

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      void loadSnapshot();
    });
    return unsub;
  }, [loadSnapshot]);

  const markAsRead = useCallback(
    async (id: string): Promise<NotificationActionResult> => {
      setIsLoading(true);
      try {
        const res = await notificationService.markAsRead(id, userId ?? undefined);
        if (!res.success) {
          setError(res.error || 'Could not mark notification as read.');
        } else {
          setError(null);
        }
        await loadSnapshot();
        return res;
      } finally {
        setIsLoading(false);
      }
    },
    [userId, loadSnapshot]
  );

  const markAllAsRead = useCallback(async (): Promise<NotificationActionResult> => {
    setIsLoading(true);
    try {
      const res = await notificationService.markAllAsRead(userId ?? undefined);
      if (!res.success) {
        setError(res.error || 'Could not mark all notifications as read.');
      } else {
        setError(null);
      }
      await loadSnapshot();
      return res;
    } finally {
      setIsLoading(false);
    }
  }, [userId, loadSnapshot]);

  const clearNotification = useCallback(
    async (id: string): Promise<NotificationActionResult> => {
      setIsLoading(true);
      try {
        const res = await notificationService.clearNotification(id, userId ?? undefined);
        if (!res.success) {
          setError(res.error || 'Could not remove notification.');
        } else {
          setError(null);
        }
        await loadSnapshot();
        return res;
      } finally {
        setIsLoading(false);
      }
    },
    [userId, loadSnapshot]
  );

  const filterCategory = useCallback(
    async (cat: NotificationCategory): Promise<void> => {
      categoryRef.current = cat;
      await loadSnapshot();
    },
    [loadSnapshot]
  );

  const value = useMemo<NotificationContextType>(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      error,
      clearError,
      refresh,
      markAsRead,
      markAllAsRead,
      clearNotification,
      filterCategory,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      error,
      clearError,
      refresh,
      markAsRead,
      markAllAsRead,
      clearNotification,
      filterCategory,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
