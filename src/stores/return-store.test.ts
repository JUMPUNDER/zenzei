import { describe, expect, it, vi } from "vitest";

import {
  createReturnStore,
  ReturnStoreConflictError,
  ReturnStoreReadOnlyError,
  ReturnStoreRecoveryRequiredError,
  RETURN_STORAGE_KEY,
  type StorageLike,
} from "./return-store";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  setItemCalls = 0;

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.setItemCalls += 1;
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function dependencies() {
  let sequence = 0;
  return {
    now: () => "2026-07-15T00:00:00.000Z",
    idFactory: (kind: string) => `${kind}_${++sequence}`,
  };
}

describe("return store", () => {
  it("persists commands and reloads the serialized workspace", () => {
    const storage = new MemoryStorage();
    const deps = dependencies();
    const first = createReturnStore({ storage, ...deps });
    first.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });

    const second = createReturnStore({ storage, ...deps });
    expect(second.getSnapshot()).toEqual(first.getSnapshot());
    expect(second.getSnapshot().return.revision).toBe(1);
    expect(JSON.parse(second.exportJson())).toEqual(first.getSnapshot());
  });

  it("recovers from invalid stored JSON without throwing", () => {
    const storage = new MemoryStorage();
    storage.setItem(RETURN_STORAGE_KEY, "{broken");

    const store = createReturnStore({ storage, ...dependencies() });

    expect(store.getSnapshot().return.revision).toBe(0);
    expect(store.getDiagnostics().status).toBe("recovered");
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBe("{broken");
    expect(store.exportRecoveryJson()).toBe("{broken");

    expect(() =>
      store.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      }),
    ).toThrow(ReturnStoreRecoveryRequiredError);
    expect(store.getSnapshot().return.revision).toBe(0);
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBe("{broken");
    expect(store.exportRecoveryJson()).toBe("{broken");

    store.reset();
    expect(store.exportRecoveryJson()).toBeNull();
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBeNull();
  });

  it("does not rewrite a migrated representation during hydration", () => {
    const storage = new MemoryStorage();
    const seed = createReturnStore({ storage: null, ...dependencies() });
    const migratedBytes = JSON.stringify(seed.getSnapshot().return);
    storage.setItem(RETURN_STORAGE_KEY, migratedBytes);
    storage.setItemCalls = 0;

    const store = createReturnStore({ storage, ...dependencies() });

    expect(store.getSnapshot().return).toEqual(seed.getSnapshot().return);
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBe(migratedBytes);
    expect(storage.setItemCalls).toBe(0);
  });

  it("adopts newer authoritative bytes and rejects a stale write", () => {
    const storage = new MemoryStorage();
    const first = createReturnStore({ storage, ...dependencies() });
    const stale = createReturnStore({ storage, ...dependencies() });
    const staleReset = createReturnStore({ storage, ...dependencies() });

    first.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });
    const authoritativeBytes = storage.getItem(RETURN_STORAGE_KEY);

    expect(() =>
      stale.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "married_filing_jointly",
      }),
    ).toThrow(ReturnStoreConflictError);
    expect(stale.getSnapshot()).toEqual(first.getSnapshot());
    expect(stale.getSnapshot().return.household.filingStatus).toBe("single");
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBe(authoritativeBytes);

    expect(() => staleReset.reset()).toThrow(ReturnStoreConflictError);
    expect(staleReset.getSnapshot()).toEqual(first.getSnapshot());
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBe(authoritativeBytes);
  });

  it("guards writes while read-only and remains writable by default", () => {
    const readOnly = createReturnStore({
      storage: null,
      writeStatus: "read_only",
      ...dependencies(),
    });

    expect(() =>
      readOnly.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      }),
    ).toThrow(ReturnStoreReadOnlyError);
    expect(readOnly.getSnapshot().return.revision).toBe(0);

    const writable = createReturnStore({ storage: null, ...dependencies() });
    expect(writable.getWriteStatus()).toBe("writable");
    expect(
      writable.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      }).return.revision,
    ).toBe(1);
  });

  it("synchronizes storage updates while the tab is read-only", () => {
    const storage = new MemoryStorage();
    const writer = createReturnStore({ storage, ...dependencies() });
    const reader = createReturnStore({
      storage,
      writeStatus: "read_only",
      ...dependencies(),
    });

    writer.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });

    expect(reader.getSnapshot().return.revision).toBe(0);
    reader.syncFromStorage();
    expect(reader.getSnapshot()).toEqual(writer.getSnapshot());
    expect(reader.getWriteStatus()).toBe("read_only");
  });

  it("notifies active subscribers once and supports reset", () => {
    const storage = new MemoryStorage();
    const store = createReturnStore({ storage, ...dependencies() });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });
    expect(listener).toHaveBeenCalledTimes(1);

    store.dispatch({
      type: "set_filing_status",
      expectedRevision: 1,
      filingStatus: "single",
    });
    expect(listener).toHaveBeenCalledTimes(1);

    const reset = store.reset();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(reset.return.revision).toBe(0);
    expect(reset.return.household.filingStatus).toBeNull();
    expect(storage.getItem(RETURN_STORAGE_KEY)).toBeNull();

    unsubscribe();
    store.reset();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("keeps both client and server snapshots referentially stable", () => {
    const store = createReturnStore({ storage: null, ...dependencies() });
    const client = store.getSnapshot();
    const server = store.getServerSnapshot();

    expect(store.getSnapshot()).toBe(client);
    expect(store.getServerSnapshot()).toBe(server);

    store.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });
    expect(store.getSnapshot()).not.toBe(client);
    expect(store.getServerSnapshot()).toBe(server);
  });

  it("preserves in-memory work when storage writes fail", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota exceeded");
      },
      removeItem: () => undefined,
    };
    const store = createReturnStore({ storage, ...dependencies() });

    expect(() =>
      store.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      }),
    ).not.toThrow();
    expect(store.getSnapshot().return.household.filingStatus).toBe("single");
    expect(store.getDiagnostics().status).toBe("unavailable");
  });

  it("treats cross-tab storage deletion as a reset", () => {
    const storage = new MemoryStorage();
    const deps = dependencies();
    const store = createReturnStore({ storage, ...deps });
    store.dispatch({
      type: "set_filing_status",
      expectedRevision: 0,
      filingStatus: "single",
    });
    storage.removeItem(RETURN_STORAGE_KEY);

    const reset = store.syncFromStorage();
    expect(reset.return.revision).toBe(0);
    expect(reset.return.household.filingStatus).toBeNull();
  });
});
