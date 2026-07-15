import {
  applyReturnCommand,
  type ReturnCommand,
} from "../domain/tax-return/commands";
import {
  createEmptyReturnWorkspace,
  type DomainFactoryDependencies,
} from "../domain/tax-return/factory";
import {
  deserializeReturnWorkspace,
  serializeReturnWorkspace,
  WorkspaceMigrationError,
} from "../domain/tax-return/migrations";
import {
  ReturnWorkspaceSchema,
  type ReturnWorkspace,
} from "../domain/tax-return/model";
import {
  getBrowserReturnWriterLockManager,
  type ReturnWriterLockManager,
} from "./return-writer-lock";

export const RETURN_STORAGE_KEY = "zenzei:return-workspace:2025";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ReturnStorePersistenceStatus =
  | "ready"
  | "memory_only"
  | "recovered"
  | "unavailable";

export interface ReturnStoreDiagnostics {
  status: ReturnStorePersistenceStatus;
  error: Error | null;
}

export type ReturnStoreWriteStatus =
  | "writable"
  | "read_only"
  | "unsupported";

export class ReturnStoreReadOnlyError extends Error {
  readonly code = "return_store_read_only";

  constructor(readonly writeStatus: Exclude<ReturnStoreWriteStatus, "writable">) {
    super(
      writeStatus === "unsupported"
        ? "Editing is unavailable because this browser cannot safely coordinate return tabs."
        : "This return is currently read-only because another tab holds the editing lease.",
    );
    this.name = "ReturnStoreReadOnlyError";
  }
}

export class ReturnStoreConflictError extends Error {
  readonly code = "return_store_conflict";

  constructor() {
    super(
      "The saved return changed before this edit. The latest saved return has been loaded; review it before trying again.",
    );
    this.name = "ReturnStoreConflictError";
  }
}

export class ReturnStoreRecoveryRequiredError extends Error {
  readonly code = "return_store_recovery_required";

  constructor() {
    super(
      "The saved return must be downloaded or cleared before editing can continue.",
    );
    this.name = "ReturnStoreRecoveryRequiredError";
  }
}

export interface CreateReturnStoreOptions extends DomainFactoryDependencies {
  storage?: StorageLike | null;
  storageKey?: string;
  initialWorkspace?: ReturnWorkspace;
  serverSnapshot?: ReturnWorkspace;
  writeStatus?: ReturnStoreWriteStatus;
}

export interface ReturnStore {
  getSnapshot(): ReturnWorkspace;
  getServerSnapshot(): ReturnWorkspace;
  subscribe(listener: () => void): () => void;
  dispatch(command: ReturnCommand): ReturnWorkspace;
  reset(): ReturnWorkspace;
  syncFromStorage(): ReturnWorkspace;
  exportJson(): string;
  exportRecoveryJson(): string | null;
  getDiagnostics(): ReturnStoreDiagnostics;
  getWriteStatus(): ReturnStoreWriteStatus;
  setWriteStatus(status: ReturnStoreWriteStatus): void;
}

function toError(value: unknown, message: string): Error {
  return value instanceof Error ? value : new Error(message, { cause: value });
}

/** Access browser storage only when a store is explicitly created in a browser. */
export function getBrowserLocalStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createReturnStore(
  options: CreateReturnStoreOptions = {},
): ReturnStore {
  const dependencies: DomainFactoryDependencies = {
    ...(options.now ? { now: options.now } : {}),
    ...(options.idFactory ? { idFactory: options.idFactory } : {}),
  };
  const storage = options.storage ?? null;
  const storageKey = options.storageKey ?? RETURN_STORAGE_KEY;
  const serverSnapshot = options.serverSnapshot
    ? ReturnWorkspaceSchema.parse(options.serverSnapshot)
    : createEmptyReturnWorkspace(dependencies);
  let snapshot = options.initialWorkspace
    ? ReturnWorkspaceSchema.parse(options.initialWorkspace)
    : serverSnapshot;
  let diagnostics: ReturnStoreDiagnostics = {
    status: storage ? "ready" : "memory_only",
    error: null,
  };
  let recoveryJson: string | null = null;
  let writeStatus = options.writeStatus ?? "writable";
  let lastKnownStorageValue: string | null = null;
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function persist(next: ReturnWorkspace): void {
    if (!storage) {
      diagnostics = { status: "memory_only", error: null };
      return;
    }

    if (recoveryJson !== null) {
      // Never overwrite bytes that failed validation. Reset is the explicit
      // acknowledgement that clears recovery data and resumes persistence.
      return;
    }

    try {
      const serialized = serializeReturnWorkspace(next);
      storage.setItem(storageKey, serialized);
      lastKnownStorageValue = serialized;
      diagnostics = { status: "ready", error: null };
    } catch (error) {
      diagnostics = {
        status: "unavailable",
        error: toError(error, "Return storage is unavailable."),
      };
    }
  }

  function recoverFromInvalidStorage(error: WorkspaceMigrationError): void {
    diagnostics = { status: "recovered", error };
    // Preserve the original bytes so the user can export or recover them.
  }

  function readStorageBytes():
    | { ok: true; serialized: string | null }
    | { ok: false } {
    if (!storage) {
      diagnostics = { status: "memory_only", error: null };
      return { ok: true, serialized: null };
    }

    try {
      return { ok: true, serialized: storage.getItem(storageKey) };
    } catch (error) {
      diagnostics = {
        status: "unavailable",
        error: toError(error, "Return storage is unavailable."),
      };
      return { ok: false };
    }
  }

  function decodeStorageValue(serialized: string | null): ReturnWorkspace | null {
    if (serialized === null) {
      recoveryJson = null;
      diagnostics = { status: "ready", error: null };
      return null;
    }

    try {
      const decoded = deserializeReturnWorkspace(serialized, dependencies);
      recoveryJson = null;
      // Hydration is read-only. A migrated representation is only replaced by
      // a later, explicit user edit that successfully persists.
      diagnostics = { status: "ready", error: null };
      return decoded.workspace;
    } catch (error) {
      recoveryJson = serialized;
      const migrationError =
        error instanceof WorkspaceMigrationError
          ? error
          : new WorkspaceMigrationError(
              "invalid_workspace",
              "Stored return data could not be recovered.",
              { cause: error },
            );
      recoverFromInvalidStorage(migrationError);
      return null;
    }
  }

  function readStorage(): ReturnWorkspace | null {
    if (!storage) {
      diagnostics = { status: "memory_only", error: null };
      lastKnownStorageValue = null;
      return null;
    }
    const read = readStorageBytes();
    if (!read.ok) {
      return null;
    }
    lastKnownStorageValue = read.serialized;
    return decodeStorageValue(read.serialized);
  }

  function assertWritable(): void {
    if (writeStatus !== "writable") {
      throw new ReturnStoreReadOnlyError(writeStatus);
    }
  }

  function assertRecoveryResolved(): void {
    if (recoveryJson !== null) {
      throw new ReturnStoreRecoveryRequiredError();
    }
  }

  function reconcileStorageBeforeWrite(): void {
    if (!storage) {
      return;
    }

    const read = readStorageBytes();
    if (!read.ok || read.serialized === lastKnownStorageValue) {
      return;
    }

    lastKnownStorageValue = read.serialized;
    const stored = decodeStorageValue(read.serialized);
    if (stored) {
      snapshot = stored;
    } else if (read.serialized === null) {
      snapshot = createEmptyReturnWorkspace(dependencies);
    }
    notify();
    throw new ReturnStoreConflictError();
  }

  if (!options.initialWorkspace) {
    snapshot = readStorage() ?? snapshot;
  } else {
    // An explicitly supplied snapshot is useful for tests and embedding. Still
    // establish the storage byte baseline so subsequent writes detect drift.
    if (storage) {
      const read = readStorageBytes();
      if (read.ok) {
        lastKnownStorageValue = read.serialized;
      }
    }
  }

  return {
    getSnapshot() {
      return snapshot;
    },

    getServerSnapshot() {
      return serverSnapshot;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    dispatch(command) {
      assertWritable();
      reconcileStorageBeforeWrite();
      assertRecoveryResolved();
      const next = applyReturnCommand(snapshot, command, dependencies);
      if (next === snapshot) {
        return snapshot;
      }
      snapshot = next;
      persist(next);
      notify();
      return snapshot;
    },

    reset() {
      assertWritable();
      reconcileStorageBeforeWrite();
      snapshot = createEmptyReturnWorkspace(dependencies);
      recoveryJson = null;
      if (storage) {
        try {
          storage.removeItem(storageKey);
          lastKnownStorageValue = null;
          diagnostics = { status: "ready", error: null };
        } catch (error) {
          diagnostics = {
            status: "unavailable",
            error: toError(error, "Return storage could not be reset."),
          };
        }
      } else {
        diagnostics = { status: "memory_only", error: null };
      }
      notify();
      return snapshot;
    },

    syncFromStorage() {
      if (!storage) {
        diagnostics = { status: "memory_only", error: null };
        return snapshot;
      }
      const serializedBefore = serializeReturnWorkspace(snapshot);
      const read = readStorageBytes();
      if (!read.ok) {
        return snapshot;
      }
      const storageChanged = read.serialized !== lastKnownStorageValue;
      lastKnownStorageValue = read.serialized;
      const stored = decodeStorageValue(read.serialized);
      if (
        stored &&
        serializeReturnWorkspace(stored) !== serializedBefore
      ) {
        snapshot = stored;
        notify();
      } else if (!stored && diagnostics.status === "ready") {
        const hasLocalWork =
          snapshot.return.revision > 0 ||
          snapshot.documents.length > 0 ||
          snapshot.proposals.length > 0 ||
          snapshot.auditEvents.length > 0;
        if (hasLocalWork) {
          snapshot = createEmptyReturnWorkspace(dependencies);
          notify();
        }
      } else if (storageChanged && diagnostics.status === "recovered") {
        notify();
      }
      return snapshot;
    },

    exportJson() {
      return serializeReturnWorkspace(snapshot);
    },

    exportRecoveryJson() {
      return recoveryJson;
    },

    getDiagnostics() {
      return diagnostics;
    },

    getWriteStatus() {
      return writeStatus;
    },

    setWriteStatus(status) {
      if (status === writeStatus) {
        return;
      }
      writeStatus = status;
      notify();
    },
  };
}

export function getInitialBrowserWriteStatus(
  lockManager: ReturnWriterLockManager | null,
): Exclude<ReturnStoreWriteStatus, "writable"> {
  return lockManager ? "read_only" : "unsupported";
}

export function createBrowserReturnStore(
  options: Omit<CreateReturnStoreOptions, "storage"> = {},
): ReturnStore {
  const lockManager = getBrowserReturnWriterLockManager();
  return createReturnStore({
    ...options,
    storage: getBrowserLocalStorage(),
    writeStatus:
      options.writeStatus ?? getInitialBrowserWriteStatus(lockManager),
  });
}
