import { useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SubjectId, LearningActivitySession } from '../types';
import { sessionTimeService } from '../services/learning/sessionTimeService';

interface UseActiveLearningTrackerParams {
  enabled: boolean;
  userId?: string;
  activityType: LearningActivitySession['activityType'];
  referenceId: string;
  subjectId?: SubjectId;
  lessonId?: string;
  lessonTitle?: string;
  timezone?: string;
}

/**
 * Tracks active learning duration strictly while:
 * 1) `enabled` is true (e.g., lesson loaded & not on summary/locked screen)
 * 2) Screen is focused
 * 3) AppState is 'active' (foreground)
 * 4) User has interacted within the idle timeout window
 *
 * Focus lifecycle and prop updates are decoupled so loading lesson metadata
 * never triggers spurious blur/endSession races.
 */
export function useActiveLearningTracker({
  enabled,
  userId,
  activityType,
  referenceId,
  subjectId,
  lessonId,
  lessonTitle,
  timezone,
}: UseActiveLearningTrackerParams) {
  const isFocusedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const latestParamsRef = useRef({
    enabled,
    userId,
    activityType,
    referenceId,
    subjectId,
    lessonId,
    lessonTitle,
    timezone,
  });

  useEffect(() => {
    latestParamsRef.current = {
      enabled,
      userId,
      activityType,
      referenceId,
      subjectId,
      lessonId,
      lessonTitle,
      timezone,
    };
  }, [enabled, userId, activityType, referenceId, subjectId, lessonId, lessonTitle, timezone]);

  useEffect(() => {
    if (!userId) return;
    void sessionTimeService.retryUnsyncedOnceForAppStart(userId);
  }, [userId]);

  const syncTrackingState = useCallback(async () => {
    const p = latestParamsRef.current;
    const shouldBeActive =
      p.enabled &&
      Boolean(p.userId) &&
      Boolean(p.referenceId) &&
      isFocusedRef.current &&
      appStateRef.current === 'active';

    if (shouldBeActive) {
      await sessionTimeService.startActiveSession({
        userId: p.userId,
        activityType: p.activityType,
        referenceId: p.referenceId,
        subjectId: p.subjectId,
        lessonId: p.lessonId,
        lessonTitle: p.lessonTitle,
        timezone: p.timezone,
      });
    } else {
      await sessionTimeService.pauseActiveSession();
    }
  }, []);

  // Navigation focus lifecycle only — never re-runs on prop changes
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      syncTrackingState();

      return () => {
        isFocusedRef.current = false;
        sessionTimeService.endActiveSession();
      };
    }, [syncTrackingState])
  );

  // Sync whenever enabled, userId, or active activity identity changes while focused
  useEffect(() => {
    syncTrackingState();
  }, [
    enabled,
    userId,
    activityType,
    referenceId,
    subjectId,
    lessonId,
    lessonTitle,
    timezone,
    syncTrackingState,
  ]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
      syncTrackingState();
    });

    const intervalId = setInterval(() => {
      const p = latestParamsRef.current;
      if (p.enabled && isFocusedRef.current && appStateRef.current === 'active') {
        sessionTimeService.heartbeat();
      }
    }, 15000);

    return () => {
      sub.remove();
      clearInterval(intervalId);
    };
  }, [syncTrackingState]);

  const recordInteraction = useCallback(() => {
    const p = latestParamsRef.current;
    if (!p.enabled || !isFocusedRef.current || appStateRef.current !== 'active') return;
    if (!sessionTimeService.isSessionActive() && p.userId && p.referenceId) {
      sessionTimeService.startActiveSession({
        userId: p.userId,
        activityType: p.activityType,
        referenceId: p.referenceId,
        subjectId: p.subjectId,
        lessonId: p.lessonId,
        lessonTitle: p.lessonTitle,
        timezone: p.timezone,
      });
      return;
    }
    sessionTimeService.recordInteraction();
  }, []);

  return { recordInteraction };
}
