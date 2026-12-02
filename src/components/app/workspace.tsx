"use client";
import { createContext, useCallback, useContext } from "react";
import type { Result } from "@/lib/actions";
import type { State } from "@/lib/db";
import { useToast } from "@/components/kit/toast";

export type Workspace = { s: State; update: (f: (s: State) => State) => void; now: number; setCrumb: (c: string | null) => void };
export const WorkspaceCtx = createContext<Workspace | null>(null);
export function useWorkspace() {
  const v = useContext(WorkspaceCtx);
  if (!v) throw new Error("useWorkspace outside the app shell");
  return v;
}

/** Runs a state action against the latest saved state, shows its error or success, and offers undo when asked. */
export function useAct() {
  const { s, update } = useWorkspace();
  const toast = useToast();
  return useCallback((fn: (s: State) => Result, ok?: string, undoable?: boolean): boolean => {
    const r = fn(s);
    if (r.error) { toast(r.error, { tone: "bad" }); return false; }
    update((x) => fn(x).s);
    if (ok) toast(ok, undoable ? { undo: () => update(() => s) } : undefined);
    return true;
  }, [s, update, toast]);
}
