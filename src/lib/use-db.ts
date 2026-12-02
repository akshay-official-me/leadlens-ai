"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { KEY, parseState, type State } from "./db";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let memory: string | null = null; // fallback when storage is blocked

/** Workspace state in localStorage. Returns null until the browser has hydrated (render a skeleton). */
export function useDb(): [State | null, (f: (s: State) => State) => void] {
  const raw = useSyncExternalStore(subscribe, () => memory ?? read() ?? "", () => null);
  const state = useMemo(() => (raw === null ? null : parseState(raw || null)), [raw]);
  const update = useCallback((f: (s: State) => State) => {
    const next = JSON.stringify(f(parseState(memory ?? read())));
    try { localStorage.setItem(KEY, next); memory = null; } catch { memory = next; }
    listeners.forEach((l) => l());
  }, []);
  return [state, update];
}
export const resetDb = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } memory = null; listeners.forEach((l) => l()); };
