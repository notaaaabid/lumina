// ============================================================================
// LUMINA ACCESSIBILITY CONTEXT
// Neurodiversity-first accessibility settings & font scaling support
// ============================================================================

import React, { createContext, useContext, useState, useEffect } from 'react';
import { AccessibilitySettings } from '../types';
import { getItem, setItem, StorageKeys } from '../lib/storage';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  textSize: 'STANDARD',
  textScaleMultiplier: 1.0,
  simpleInterface: false,
  reducedAnimation: false,
  highContrast: false,
  soundEffects: true,
  audioInstructionsAutoplay: false,
  hapticFeedback: true,
};

interface AccessibilityContextType {
  settings: AccessibilitySettings;
  updateSettings: (updates: Partial<AccessibilitySettings>) => Promise<void>;
  setTextSize: (size: 'STANDARD' | 'LARGE' | 'EXTRA_LARGE') => Promise<void>;
  toggleSimpleInterface: () => Promise<void>;
  toggleHighContrast: () => Promise<void>;
  toggleReducedAnimation: () => Promise<void>;
  toggleSoundEffects: () => Promise<void>;
}

const AccessibilityContext = createContext<AccessibilityContextType>({
  settings: DEFAULT_SETTINGS,
  updateSettings: async () => {},
  setTextSize: async () => {},
  toggleSimpleInterface: async () => {},
  toggleHighContrast: async () => {},
  toggleReducedAnimation: async () => {},
  toggleSoundEffects: async () => {},
});

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    getItem<AccessibilitySettings>(StorageKeys.ACCESSIBILITY, DEFAULT_SETTINGS).then(
      (loaded) => setSettings(loaded)
    );
  }, []);

  const updateSettings = async (updates: Partial<AccessibilitySettings>) => {
    const updated = { ...settings, ...updates };
    setSettings(updated);
    await setItem(StorageKeys.ACCESSIBILITY, updated);
  };

  const setTextSize = async (size: 'STANDARD' | 'LARGE' | 'EXTRA_LARGE') => {
    let multiplier = 1.0;
    if (size === 'LARGE') multiplier = 1.18;
    if (size === 'EXTRA_LARGE') multiplier = 1.35;
    await updateSettings({ textSize: size, textScaleMultiplier: multiplier });
  };

  const toggleSimpleInterface = async () => {
    await updateSettings({ simpleInterface: !settings.simpleInterface });
  };

  const toggleHighContrast = async () => {
    await updateSettings({ highContrast: !settings.highContrast });
  };

  const toggleReducedAnimation = async () => {
    await updateSettings({ reducedAnimation: !settings.reducedAnimation });
  };

  const toggleSoundEffects = async () => {
    await updateSettings({ soundEffects: !settings.soundEffects });
  };

  return (
    <AccessibilityContext.Provider
      value={{
        settings,
        updateSettings,
        setTextSize,
        toggleSimpleInterface,
        toggleHighContrast,
        toggleReducedAnimation,
        toggleSoundEffects,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = () => useContext(AccessibilityContext);
