import { useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

let sharedIsOnline = true;
let initializedNetInfo = false;
const listeners = new Set<(online: boolean) => void>();

function evaluateOnline(state: NetInfoState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

function updateSharedState(state: NetInfoState): void {
  const next = evaluateOnline(state);
  if (next !== sharedIsOnline) {
    sharedIsOnline = next;
    for (const listener of listeners) {
      try {
        listener(next);
      } catch {
        // Ignore subscriber errors
      }
    }
  }
}

function ensureNetInfoSubscribed(): void {
  if (initializedNetInfo) return;
  initializedNetInfo = true;

  void NetInfo.fetch()
    .then(updateSharedState)
    .catch(() => {});

  NetInfo.addEventListener(updateSharedState);
}

/**
 * Shared React hook backed by NetInfo so every screen reads the exact same
 * live online/offline state.
 */
export function useIsOnline(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    ensureNetInfoSubscribed();
    return sharedIsOnline;
  });

  useEffect(() => {
    ensureNetInfoSubscribed();

    const listener = (online: boolean) => {
      setIsOnline(online);
    };
    listeners.add(listener);

    void NetInfo.fetch()
      .then((state) => {
        const current = evaluateOnline(state);
        sharedIsOnline = current;
        setIsOnline(current);
      })
      .catch(() => {});

    return () => {
      listeners.delete(listener);
    };
  }, []);

  return isOnline;
}
