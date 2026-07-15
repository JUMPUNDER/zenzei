export const RETURN_WRITER_LOCK_NAME =
  "zenzei:return-workspace:2025:writer";

export interface ReturnWriterLockManager {
  request(
    name: string,
    options: {
      mode: "exclusive";
      signal: AbortSignal;
    },
    callback: (lock: Lock | null) => Promise<void> | void,
  ): Promise<void>;
}

export interface ReturnWriterLease {
  /** Resolves after the request is cancelled or the held lock is released. */
  readonly completion: Promise<void>;
  release(): void;
}

export interface RequestReturnWriterLeaseOptions {
  lockManager: ReturnWriterLockManager;
  onAcquired(): void | Promise<void>;
  onReleased?(): void;
  onError?(error: Error): void;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === "AbortError"
      : error instanceof Error && error.name === "AbortError"
  );
}

function toError(value: unknown): Error {
  return value instanceof Error
    ? value
    : new Error("The browser writer lock request failed.", { cause: value });
}

/**
 * Request one lifetime writer lease. Requests wait in the browser's lock queue,
 * so a viewing tab automatically becomes editable after the current writer
 * closes or navigates away.
 */
export function requestReturnWriterLease(
  options: RequestReturnWriterLeaseOptions,
): ReturnWriterLease {
  const controller = new AbortController();
  let acquired = false;
  let releaseRequested = false;
  let resolveHold: (() => void) | undefined;
  const hold = new Promise<void>((resolve) => {
    resolveHold = resolve;
  });

  const completion = options.lockManager
    .request(
      RETURN_WRITER_LOCK_NAME,
      { mode: "exclusive", signal: controller.signal },
      async (lock) => {
        if (!lock || releaseRequested) {
          return;
        }

        acquired = true;
        try {
          await options.onAcquired();
          if (!releaseRequested) {
            await hold;
          }
        } finally {
          options.onReleased?.();
        }
      },
    )
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        options.onError?.(toError(error));
      }
    });

  return {
    completion,
    release() {
      if (releaseRequested) {
        return;
      }

      releaseRequested = true;
      if (acquired) {
        resolveHold?.();
      } else {
        controller.abort();
      }
    },
  };
}

/** Return the native lock manager only when this browser can coordinate tabs. */
export function getBrowserReturnWriterLockManager(): ReturnWriterLockManager | null {
  if (typeof navigator === "undefined") {
    return null;
  }

  try {
    if (!("locks" in navigator) || !navigator.locks) {
      return null;
    }
    return navigator.locks as ReturnWriterLockManager;
  } catch {
    return null;
  }
}
