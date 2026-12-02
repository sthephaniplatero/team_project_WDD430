"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, TICK_MS);
  return () => clearInterval(timer);
}

/**
 * The current time in ms, refreshed every 30 s so time-based buttons (reschedule, cancel,
 * complete) disappear or appear on their own while the page stays open.
 * The value is rounded to the tick, so React sees a stable snapshot between ticks.
 * During server rendering and hydration it returns `serverNow`, so there is no mismatch.
 */
export function useNow(serverNow: number): number {
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / TICK_MS) * TICK_MS,
    () => serverNow,
  );
}
