// ============================================================================
// LUMINA OFFLINE CONTEXT
// Connectivity state, offline banner, and sync trigger
// ============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { OfflineSyncStatus } from '../types';
import { syncEngine, SyncStatusSnapshot } from '../services/sync/syncEngine';

export interface ExtendedOfflineSyncStatus extends OfflineSyncStatus {
  failedPermanentCount: number;
}

interface OfflineContextType {
  status: ExtendedOfflineSyncStatus;
  toggleOfflineForTesting: () => void;
  syncNow: () => Promise<void>;
  retryFailed: () => Promise<void>;
}

function mapSnapshotToStatus(snapshot: SyncStatusSnapshot): ExtendedOfflineSyncStatus {
  return {
    isOffline: snapshot.isOffline,
    pendingSyncCount: snapshot.pendingCount,
    failedPermanentCount: snapshot.failedPermanentCount,
    isSyncing: snapshot.isSyncing,
    lastSyncTimestamp: snapshot.lastSyncedAt || '',
  };
}

const DEFAULT_STATUS: ExtendedOfflineSyncStatus = {
  isOffline: false,
  pendingSyncCount: 0,
  failedPermanentCount: 0,
  isSyncing: false,
  lastSyncTimestamp: '',
};

const OfflineContext = createContext<OfflineContextType>({
  status: DEFAULT_STATUS,
  toggleOfflineForTesting: () => {},
  syncNow: async () => {},
  retryFailed: async () => {},
});

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<ExtendedOfflineSyncStatus>(DEFAULT_STATUS);

  useEffect(() => {
    const unsubscribe = syncEngine.subscribe((snapshot) => {
      setStatus(mapSnapshotToStatus(snapshot));
    });
    return unsubscribe;
  }, []);

  const toggleOfflineForTesting = useCallback(() => {
    // Real connectivity is observed via NetInfo + syncEngine
  }, []);

  const syncNow = useCallback(async () => {
    await syncEngine.syncNow({ pull: true, trigger: 'manual' });
  }, []);

  const retryFailed = useCallback(async () => {
    await syncEngine.retryFailedOps();
  }, []);

  const value = useMemo(
    () => ({
      status,
      toggleOfflineForTesting,
      syncNow,
      retryFailed,
    }),
    [status, toggleOfflineForTesting, syncNow, retryFailed]
  );

  return (
    <OfflineContext.Provider value={value}>
      {children}
    </OfflineContext.Provider>
  );
};

export const useOffline = () => useContext(OfflineContext);
