import { describe, expect, it } from "vitest";

import {
  createReturnStore,
  getInitialBrowserWriteStatus,
  ReturnStoreReadOnlyError,
} from "./return-store";
import {
  requestReturnWriterLease,
  RETURN_WRITER_LOCK_NAME,
  type ReturnWriterLockManager,
} from "./return-writer-lock";

interface PendingRequest {
  callback: (lock: Lock | null) => Promise<void> | void;
  reject(error: unknown): void;
  resolve(): void;
  signal: AbortSignal;
  started: boolean;
}

class QueuedLockManager implements ReturnWriterLockManager {
  private held = false;
  private readonly queue: PendingRequest[] = [];
  readonly requestedNames: string[] = [];

  request(
    name: string,
    options: { mode: "exclusive"; signal: AbortSignal },
    callback: (lock: Lock | null) => Promise<void> | void,
  ): Promise<void> {
    this.requestedNames.push(name);
    return new Promise<void>((resolve, reject) => {
      const request: PendingRequest = {
        callback,
        reject,
        resolve,
        signal: options.signal,
        started: false,
      };
      options.signal.addEventListener(
        "abort",
        () => {
          if (request.started) {
            return;
          }
          const index = this.queue.indexOf(request);
          if (index >= 0) {
            this.queue.splice(index, 1);
          }
          reject(new DOMException("The lock request was aborted.", "AbortError"));
        },
        { once: true },
      );
      this.queue.push(request);
      this.drain();
    });
  }

  private drain(): void {
    if (this.held) {
      return;
    }
    const request = this.queue.shift();
    if (!request) {
      return;
    }
    if (request.signal.aborted) {
      request.reject(
        new DOMException("The lock request was aborted.", "AbortError"),
      );
      this.drain();
      return;
    }

    this.held = true;
    request.started = true;
    void Promise.resolve(
      request.callback({
        name: RETURN_WRITER_LOCK_NAME,
        mode: "exclusive",
      } as Lock),
    ).then(
      () => request.resolve(),
      (error: unknown) => request.reject(error),
    ).finally(() => {
      this.held = false;
      this.drain();
    });
  }
}

function dependencies() {
  let sequence = 0;
  return {
    now: () => "2026-07-15T00:00:00.000Z",
    idFactory: (kind: string) => `${kind}_${++sequence}`,
  };
}

async function flushLockQueue(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("return writer lease", () => {
  it("allows one writer and hands editing to the next tab after release", async () => {
    const lockManager = new QueuedLockManager();
    const first = createReturnStore({
      storage: null,
      writeStatus: "read_only",
      ...dependencies(),
    });
    const second = createReturnStore({
      storage: null,
      writeStatus: "read_only",
      ...dependencies(),
    });

    const firstLease = requestReturnWriterLease({
      lockManager,
      onAcquired: () => first.setWriteStatus("writable"),
      onReleased: () => first.setWriteStatus("read_only"),
    });
    const secondLease = requestReturnWriterLease({
      lockManager,
      onAcquired: () => second.setWriteStatus("writable"),
      onReleased: () => second.setWriteStatus("read_only"),
    });
    await flushLockQueue();

    expect(lockManager.requestedNames).toEqual([
      RETURN_WRITER_LOCK_NAME,
      RETURN_WRITER_LOCK_NAME,
    ]);
    expect(first.getWriteStatus()).toBe("writable");
    expect(second.getWriteStatus()).toBe("read_only");
    expect(() => second.reset()).toThrow(ReturnStoreReadOnlyError);

    firstLease.release();
    await firstLease.completion;
    await flushLockQueue();

    expect(first.getWriteStatus()).toBe("read_only");
    expect(second.getWriteStatus()).toBe("writable");
    expect(
      second.dispatch({
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      }).return.revision,
    ).toBe(1);

    secondLease.release();
    await secondLease.completion;
  });

  it("fails closed when the browser has no Web Locks manager", () => {
    const writeStatus = getInitialBrowserWriteStatus(null);
    const store = createReturnStore({
      storage: null,
      writeStatus,
      ...dependencies(),
    });

    expect(writeStatus).toBe("unsupported");
    expect(() => store.reset()).toThrowError(
      expect.objectContaining({
        name: "ReturnStoreReadOnlyError",
        writeStatus: "unsupported",
      }),
    );
  });
});
