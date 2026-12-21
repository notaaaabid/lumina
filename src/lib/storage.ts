import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKeys = {
  AUTH_SESSION: '@lumina_auth_session',
  USER_PROFILE: '@lumina_user_profile',
  STUDENT_PROFILE: '@lumina_student_profile',
  TEACHER_PROFILE: '@lumina_teacher_profile',
  ACCESSIBILITY: '@lumina_accessibility_settings',
  DAILY_ROUTINE: '@lumina_daily_routine',
  COMPLETED_LESSONS: '@lumina_completed_lessons',
  UNLOCKED_LESSONS: '@lumina_unlocked_lessons',
  RECENT_LESSONS: '@lumina_recent_lessons',
  ONBOARDING_ASSESSMENT: '@lumina_onboarding_assessment',
  XP_TRANSACTIONS: '@lumina_xp_transactions',
  ACHIEVEMENTS: '@lumina_achievements',
  BOOKED_SESSIONS: '@lumina_booked_sessions',
  NOTIFICATIONS: '@lumina_notifications',
  OFFLINE_QUEUE: '@lumina_offline_queue',
  TEACHERS: '@lumina_teachers',
  TEACHER_APPLICATIONS: '@lumina_teacher_applications',
  CONVERSATIONS: '@lumina_conversations',
  ASSIGNMENTS: '@lumina_assignments',
  LEARNING_SESSIONS: '@lumina_learning_sessions',
  ACTIVE_LEARNING_CHECKPOINT: '@lumina_active_learning_checkpoint',
} as const;

export async function getItem<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`[Storage] Failed to read key "${key}":`, error);
    return fallback;
  }
}

export async function setItem<T>(key: string, value: T): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`[Storage] Failed to write key "${key}":`, error);
    return false;
  }
}

export async function removeItem(key: string): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`[Storage] Failed to remove key "${key}":`, error);
    return false;
  }
}

export async function clearAll(): Promise<void> {
  try {
    await AsyncStorage.clear();
  } catch (error) {
    console.warn('[Storage] Failed to clear storage:', error);
  }
}
