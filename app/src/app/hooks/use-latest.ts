"use client";

/*
 * A ref that always holds the newest value.
 * It updates after render, before any effect or event handler reads it.
 */

import { useLayoutEffect, useRef } from "react";

export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
