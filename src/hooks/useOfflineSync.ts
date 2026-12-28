import { useState, useEffect, useCallback } from 'react';

interface PendingAction {
  id: string;
  type: 'insert' | 'update' | 'delete';
  table: string;
  data: Record<string, unknown>;
  timestamp: number;
}

const DB_NAME = 'instucrm-offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_actions';

export const useOfflineSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  // Initialize IndexedDB
  const openDB = useCallback((): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
    });
  }, []);

  // Count pending actions
  const countPending = useCallback(async () => {
    try {
      const db = await openDB();
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.count();

      request.onsuccess = () => {
        setPendingCount(request.result);
      };
    } catch (error) {
      console.error('Error counting pending actions:', error);
    }
  }, [openDB]);

  // Add action to queue
  const queueAction = useCallback(
    async (type: 'insert' | 'update' | 'delete', table: string, data: Record<string, unknown>) => {
      const action: PendingAction = {
        id: crypto.randomUUID(),
        type,
        table,
        data,
        timestamp: Date.now(),
      };

      try {
        const db = await openDB();
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.add(action);

        transaction.oncomplete = () => {
          countPending();
        };
      } catch (error) {
        console.error('Error queuing action:', error);
      }
    },
    [openDB, countPending]
  );

  // Get all pending actions
  const getPendingActions = useCallback(async (): Promise<PendingAction[]> => {
    try {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Error getting pending actions:', error);
      return [];
    }
  }, [openDB]);

  // Remove action from queue
  const removeAction = useCallback(
    async (id: string) => {
      try {
        const db = await openDB();
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.delete(id);

        transaction.oncomplete = () => {
          countPending();
        };
      } catch (error) {
        console.error('Error removing action:', error);
      }
    },
    [openDB, countPending]
  );

  // Clear all pending actions
  const clearPending = useCallback(async () => {
    try {
      const db = await openDB();
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.clear();

      transaction.oncomplete = () => {
        setPendingCount(0);
      };
    } catch (error) {
      console.error('Error clearing pending actions:', error);
    }
  }, [openDB]);

  // Online/offline event handlers
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial count
    countPending();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [countPending]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    setIsSyncing,
    queueAction,
    getPendingActions,
    removeAction,
    clearPending,
  };
};
