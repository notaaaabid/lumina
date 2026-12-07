// ============================================================================
// LUMINA OFFLINE & SYNC SERVICE
// Offline queue, local progress caching, and automatic sync on reconnection
// ============================================================================

import { OfflineSyncStatus } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export interface PendingSyncItem {
  id: string;
  type: 'LESSON_COMPLETION' | 'ROUTINE_UPDATE' | 'SESSION_BOOKING' | 'MESSAGE';
  payload: any;
  timestamp: string;
}

class OfflineService {
  private status: OfflineSyncStatus = {
    isOffline: false,
    pendingSyncCount: 0,
    isSyncing: false,
    lastSyncTimestamp: new Date().toISOString(),
  };

  private listeners: ((status: OfflineSyncStatus) => void)[] = [];

  getStatus(): OfflineSyncStatus {
    return this.status;
  }

  setOfflineState(isOffline: boolean) {
    this.status.isOffline = isOffline;
    this.notify();
    if (!isOffline && this.status.pendingSyncCount > 0) {
      this.syncPendingData();
    }
  }

  async queuePendingItem(item: Omit<PendingSyncItem, 'id' | 'timestamp'>): Promise<void> {
    const queue = await getItem<PendingSyncItem[]>(StorageKeys.OFFLINE_QUEUE, []);
    const newItem: PendingSyncItem = {
      ...item,
      id: 'queue_' + Date.now(),
      timestamp: new Date().toISOString(),
    };
    const updated = [...queue, newItem];
    await setItem(StorageKeys.OFFLINE_QUEUE, updated);
    this.status.pendingSyncCount = updated.length;
    this.notify();
  }

  async syncPendingData(): Promise<boolean> {
    if (this.status.isSyncing) return true;
    this.status.isSyncing = true;
    this.notify();

    await new Promise((r) => setTimeout(r, 1200));

    await setItem(StorageKeys.OFFLINE_QUEUE, []);
    this.status.isSyncing = false;
    this.status.pendingSyncCount = 0;
    this.status.lastSyncTimestamp = new Date().toISOString();
    this.notify();
    return true;
  }

  subscribe(listener: (status: OfflineSyncStatus) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    for (const l of this.listeners) {
      l(this.status);
    }
  }
}

export const offlineService = new OfflineService();
