"use client";
import { useRouter } from "next/navigation";
import { Button, Dialog } from "@/components/kit/ui";
import { resetDb } from "@/lib/use-db";
import type { Score } from "@/lib/score";
import { Badge } from "@/components/kit/ui";
import { me, allowed } from "@/lib/db";
import type { LeadRec } from "@/lib/db";
import { slaOf, statusOf } from "@/lib/queue";
import { useWorkspace } from "./workspace";

export const tierTone = (t: string) => (t === "Hot" ? "ok" : t === "Warm" ? "warn" : t === "Cold" ? "info" : "neutral") as "ok" | "warn" | "info" | "neutral";
export const TierBadge = ({ tier, total }: { tier: string; total?: number }) => <Badge tone={tierTone(tier)}>{tier}{total === undefined ? "" : <span className="num"> {total}</span>}</Badge>;
export const StatusBadge = ({ l }: { l: LeadRec }) => { const s = statusOf(l); return <Badge tone={s === "Done" ? "ok" : s === "In review" ? "accent" : "neutral"}>{s}</Badge>; };
export function SlaBadge({ l }: { l: LeadRec }) {
  const { now } = useWorkspace();
  const x = slaOf(l, now);
  return <Badge tone={x.tone}>{x.label}</Badge>;
}
export const PARTS = [["fit", "var(--s-fit)"], ["intent", "var(--s-int)"], ["urgency", "var(--s-urg)"]] as const;
/** Fit, intent and urgency as one stacked bar out of 100. */
export function ScoreBar({ s, className = "" }: { s: Score; className?: string }) {
  return (
    <span className={`score-track flex h-2 gap-px overflow-hidden rounded-sm ${className}`} role="img" aria-label={`fit ${s.fit.points}, intent ${s.intent.points}, urgency ${s.urgency.points}`}>
      {PARTS.map(([k, c]) => <i key={k} style={{ width: `${s[k].points}%`, background: c }} />)}
    </span>
  );
}
export const BarKey = () => <p className="num score-track inline-flex flex-wrap gap-x-3 rounded-sm px-2 py-1 text-[11px] text-[#e8eff2]">{PARTS.map(([k, c]) => <span key={k}><b aria-hidden style={{ color: c }}>■</b> {k}</span>)}</p>;
/** One part of the score as ten instrument segments. */
export function Segments({ name, points, max, color }: { name: string; points: number; max: number; color: string }) {
  return <div role="img" aria-label={`${name} ${points} out of ${max}`} className="segments score-track mt-1.5 h-2.5 overflow-hidden"><div className="meter h-full" style={{ width: `${max ? (Math.max(0, points) / max) * 100 : 0}%`, background: color }} /></div>;
}

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Dialog open={open} onClose={onClose} title="Reset the demo workspace?">
      <p className="text-sm">This cannot be undone.</p>
      <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={() => { resetDb(); router.replace("/signin/"); }}>Reset</Button></div>
    </Dialog>
  );
}
export function RoleNote({ need }: { need: "edit" | "admin" }) {
  const { s } = useWorkspace();
  const ok = need === "admin" ? me(s)?.role === "admin" : allowed(s, "edit");
  if (ok) return null;
  return <p role="status" className="mb-3 rounded-md border border-border bg-muted px-3 py-2 text-sm">{need === "admin" ? "Only an admin can change this." : "You are signed in as a viewer, so this is read-only."} Sign out and pick another sample role to try it.</p>;
}
