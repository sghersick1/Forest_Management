"use client";

/*
 * One ordered queue of background writes.
 * A write starts after the one before it settles, so a later delete waits for an earlier insert.
 * A failed write is logged and reported. It never blocks the writes behind it.
 */

import { useState } from "react";

export type WriteQueue = {
  // Runs the write after every earlier write. The promise settles when this write does, and never rejects.
  enqueue: (write: () => Promise<unknown>) => Promise<void>;
  // Resolves once every write queued so far, including ones queued while waiting, has settled.
  idle: () => Promise<void>;
};

export function createWriteQueue(onError?: (error: unknown) => void): WriteQueue {
  let tail: Promise<void> = Promise.resolve();

  return {
    enqueue(write) {
      tail = tail.then(write).then(
        () => undefined,
        (error: unknown) => {
          console.error(error);
          onError?.(error);
        },
      );
      return tail;
    },
    async idle() {
      let seen: Promise<void>;
      do {
        seen = tail;
        await seen;
      } while (seen !== tail);
    },
  };
}

// One queue for the life of the component. Pass an onError with a stable identity.
export function useWriteQueue(onError?: (error: unknown) => void): WriteQueue {
  const [queue] = useState(() => createWriteQueue(onError));
  return queue;
}
