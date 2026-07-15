"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import type { ReturnCommand } from "../domain/tax-return";
import {
  createBrowserReturnStore,
  RETURN_STORAGE_KEY,
  type ReturnStore,
} from "./return-store";
import {
  getBrowserReturnWriterLockManager,
  requestReturnWriterLease,
} from "./return-writer-lock";

const ReturnStoreContext = createContext<ReturnStore | null>(null);
const subscribeToHydration = () => () => undefined;
const getServerWriteStatus = () => "read_only" as const;

export function ReturnStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createBrowserReturnStore());

  useEffect(() => {
    function syncAcrossTabs(event: StorageEvent) {
      if (event.key === RETURN_STORAGE_KEY || event.key === null) {
        store.syncFromStorage();
      }
    }

    window.addEventListener("storage", syncAcrossTabs);
    return () => window.removeEventListener("storage", syncAcrossTabs);
  }, [store]);

  useEffect(() => {
    const lockManager = getBrowserReturnWriterLockManager();
    if (!lockManager) {
      store.setWriteStatus("unsupported");
      return;
    }

    store.setWriteStatus("read_only");
    const lease = requestReturnWriterLease({
      lockManager,
      onAcquired() {
        // Reconcile any changes made while this request waited in the queue
        // before enabling controls in this tab.
        store.syncFromStorage();
        store.setWriteStatus("writable");
      },
      onReleased() {
        store.setWriteStatus("read_only");
      },
      onError() {
        store.setWriteStatus("unsupported");
      },
    });

    return () => lease.release();
  }, [store]);

  return (
    <ReturnStoreContext.Provider value={store}>
      {children}
    </ReturnStoreContext.Provider>
  );
}

export function useReturnStore() {
  const context = useContext(ReturnStoreContext);
  if (!context) {
    throw new Error("useReturnStore must be used inside ReturnStoreProvider.");
  }

  const store = context;
  const workspace = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const writeStatus = useSyncExternalStore(
    store.subscribe,
    store.getWriteStatus,
    getServerWriteStatus,
  );
  const dispatch = useCallback(
    (command: ReturnCommand) => store.dispatch(command),
    [store],
  );
  const reset = useCallback(() => store.reset(), [store]);
  const exportJson = useCallback(() => store.exportJson(), [store]);

  return {
    workspace,
    hydrated,
    diagnostics: store.getDiagnostics(),
    writeStatus,
    dispatch,
    reset,
    exportJson,
    exportRecoveryJson: store.exportRecoveryJson,
  };
}
