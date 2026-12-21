// ============================================================================
// LUMINA ACCESSIBILITY & SENSORY PREFERENCES CONTEXT
// Scopes independent `soundEnabled` and `hapticsEnabled` settings per student
// and keeps `feedbackService` synchronized immediately on every change.
// ============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AccessibilitySettings } from '../types';
import { getItem, setItem, StorageKeys } from '../lib/storage';
import { request } from '../lib/apiClient';
import { useAuth } from './AuthContext';
import { authService } from '../services/auth/authService';
import { feedbackService } from '../services/feedback/feedbackService';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  textSize: 'STANDARD',
  textScaleMultiplier: 1.0,
  simpleInterface: false,
  reducedAnimation: false,
  highContrast: false,
  soundEnabled: true,
  hapticsEnabled: true,
  soundEffects: true,
  audioInstructionsAutoplay: false,
  hapticFeedback: true,
};

interface ScopedAccessibilityStore {
  byUser?: Record<string, AccessibilitySettings>;
}

function normalizeSettings(raw?: Partial<AccessibilitySettings> | null): AccessibilitySettings {
  const soundOn =
    typeof raw?.soundEnabled === 'boolean'
      ? raw.soundEnabled
      : typeof raw?.soundEffects === 'boolean'
        ? raw.soundEffects
        : true;
  const hapticsOn =
    typeof raw?.hapticsEnabled === 'boolean'
      ? raw.hapticsEnabled
      : typeof raw?.hapticFeedback === 'boolean'
        ? raw.hapticFeedback
        : true;

  const textSize =
    raw?.textSize === 'LARGE' || raw?.textSize === 'EXTRA_LARGE' ? raw.textSize : 'STANDARD';
  const textScaleMultiplier =
    textSize === 'LARGE' ? 1.18 : textSize === 'EXTRA_LARGE' ? 1.35 : 1.0;

  return {
    textSize,
    textScaleMultiplier,
    // Obsolete UI toggles kept disabled so no legacy stored value traps users
    simpleInterface: false,
    reducedAnimation: false,
    highContrast: false,
    soundEnabled: soundOn,
    hapticsEnabled: hapticsOn,
    soundEffects: soundOn,
    hapticFeedback: hapticsOn,
    audioInstructionsAutoplay: Boolean(raw?.audioInstructionsAutoplay),
  };
}

interface AccessibilityContextType {
  settings: AccessibilitySettings;
  updateSettings: (updates: Partial<AccessibilitySettings>) => Promise<void>;
  setTextSize: (size: 'STANDARD' | 'LARGE' | 'EXTRA_LARGE') => Promise<void>;
  toggleSoundEffects: () => Promise<void>;
  toggleHapticFeedback: () => Promise<void>;
}

const AccessibilityContext = createContext<AccessibilityContextType>({
  settings: DEFAULT_SETTINGS,
  updateSettings: async () => {},
  setTextSize: async () => {},
  toggleSoundEffects: async () => {},
  toggleHapticFeedback: async () => {},
});

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, studentProfile } = useAuth();
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let active = true;
    const userId = user?.id;

    (async () => {
      const rawStore = await getItem<ScopedAccessibilityStore | Partial<AccessibilitySettings> | null>(
        StorageKeys.ACCESSIBILITY,
        null
      );

      let loadedRaw: Partial<AccessibilitySettings> | undefined;
      if (rawStore && 'byUser' in rawStore && rawStore.byUser && userId) {
        loadedRaw = rawStore.byUser[userId];
      } else if (rawStore && !('byUser' in rawStore)) {
        loadedRaw = rawStore as Partial<AccessibilitySettings>;
      }

      const resolved = normalizeSettings(
        loadedRaw || studentProfile?.accessibilitySettings || DEFAULT_SETTINGS
      );

      if (!active) return;
      setSettings(resolved);
      feedbackService.setPreferences({
        soundEnabled: resolved.soundEnabled,
        hapticsEnabled: resolved.hapticsEnabled,
      });
    })();

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    return () => {
      feedbackService.releaseResources();
    };
  }, []);

  const updateSettings = useCallback(
    async (updates: Partial<AccessibilitySettings>) => {
      const mergedInput: Partial<AccessibilitySettings> = {
        ...settings,
        ...updates,
      };

      // Keep independent sound & haptic fields synchronized cleanly
      if (updates.soundEnabled !== undefined) {
        mergedInput.soundEffects = updates.soundEnabled;
      } else if (updates.soundEffects !== undefined) {
        mergedInput.soundEnabled = updates.soundEffects;
      }

      if (updates.hapticsEnabled !== undefined) {
        mergedInput.hapticFeedback = updates.hapticsEnabled;
      } else if (updates.hapticFeedback !== undefined) {
        mergedInput.hapticsEnabled = updates.hapticFeedback;
      }

      const next = normalizeSettings(mergedInput);
      setSettings(next);
      feedbackService.setPreferences({
        soundEnabled: next.soundEnabled,
        hapticsEnabled: next.hapticsEnabled,
      });

      const userId = user?.id || authService.getCurrentUser()?.id;
      const existingStore = await getItem<ScopedAccessibilityStore | Partial<AccessibilitySettings> | null>(
        StorageKeys.ACCESSIBILITY,
        null
      );
      const existingByUser =
        existingStore && 'byUser' in existingStore && existingStore.byUser
          ? existingStore.byUser
          : {};

      const storeKey = userId || 'guest';
      await setItem(StorageKeys.ACCESSIBILITY, {
        byUser: {
          ...existingByUser,
          [storeKey]: next,
        },
      });

      if (userId) {
        await authService.updateStudentProfile({ accessibilitySettings: next });
        const token = authService.getCurrentSession()?.token;
        void request(`/students/${encodeURIComponent(userId)}/accessibility`, {
          method: 'PATCH',
          body: next,
          token,
          timeoutMs: 2500,
        }).catch(() => {});
      }
    },
    [settings, user?.id]
  );

  const setTextSize = useCallback(
    async (size: 'STANDARD' | 'LARGE' | 'EXTRA_LARGE') => {
      let multiplier = 1.0;
      if (size === 'LARGE') multiplier = 1.18;
      if (size === 'EXTRA_LARGE') multiplier = 1.35;
      await updateSettings({ textSize: size, textScaleMultiplier: multiplier });
    },
    [updateSettings]
  );

  const toggleSoundEffects = useCallback(async () => {
    await updateSettings({
      soundEnabled: !settings.soundEnabled,
      soundEffects: !settings.soundEnabled,
    });
  }, [settings.soundEnabled, updateSettings]);

  const toggleHapticFeedback = useCallback(async () => {
    await updateSettings({
      hapticsEnabled: !settings.hapticsEnabled,
      hapticFeedback: !settings.hapticsEnabled,
    });
  }, [settings.hapticsEnabled, updateSettings]);

  return (
    <AccessibilityContext.Provider
      value={{
        settings,
        updateSettings,
        setTextSize,
        toggleSoundEffects,
        toggleHapticFeedback,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = () => useContext(AccessibilityContext);
