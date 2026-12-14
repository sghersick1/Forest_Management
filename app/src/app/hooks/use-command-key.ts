"use client";

import { useSyncExternalStore } from "react";

// Cmd on Apple devices, Ctrl everywhere else.
export function isApplePlatform() {
  return /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
}

// True when the platform command key is down alone, with no Shift or Alt.
export function isCommandShortcut(event: KeyboardEvent) {
  if (event.shiftKey || event.altKey) return false;
  return isApplePlatform() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

function subscribe() {
  return () => {};
}

// Server and first client render use Ctrl, then Apple devices switch to Cmd.
export function useIsApplePlatform() {
  return useSyncExternalStore(subscribe, isApplePlatform, () => false);
}
