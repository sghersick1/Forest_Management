"use client";

/*
 * State that a queued write can read right after it was set.
 * Every change goes through commit, so read() never lags behind the rendered value.
 */

import { useCallback, useRef, useState } from "react";

export function useLatestState<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const latest = useRef(value);

  const read = useCallback(() => latest.current, []);
  const commit = useCallback((next: T) => {
    latest.current = next;
    setValue(next);
  }, []);

  return [value, read, commit] as const;
}
