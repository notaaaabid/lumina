// ============================================================================
// LUMINA OFFLINE CONTEXT
// Connectivity state, offline banner, and sync trigger
// ============================================================================

import React, { createContext, useContext, useState, useEffect } from 'react';
import { OfflineSyncStatus } from '../types';
import { offlineService } from '../services/offline/offlineService';

interface OfflineContextType {
  status: OfflineSyncStatus;
  toggleOfflineForTesting: () => void;
  syncNow: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType>({
  status: offlineService.getStatus(),
  toggleOfflineForTesting: () => {},
  syncNow: async () => {},
});

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<OfflineSyncStatus>(offlineService.getStatus());

  useEffect(() => {
    const unsubscribe = offlineService.subscribe((newStatus) => {
      setStatus({ ...newStatus });
    });
    return unsubscribe;
  }, []);

  const toggleOfflineForTesting = () => {
    offlineService.setOfflineState(!status.isOffline);
  };

  const syncNow = async () => {
    await offlineService.syncPendingData();
  };

  return (
    <OfflineContext.Provider value={{ status, toggleOfflineForTesting, syncNow }}>
      {children}
    </OfflineContext.Provider>
  );
};

export const useOffline = () => useContext(OfflineContext);
