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
/** Fit, intent and urgency as one stacked bar out of 100. */
export function ScoreBar({ s, className = "" }: { s: Score; className?: string }) {
  return (
    <div className={`flex h-1.5 overflow-hidden rounded-sm bg-muted ${className}`} role="img" aria-label={`fit ${s.fit.points}, intent ${s.intent.points}, urgency ${s.urgency.points}`}>
      <i style={{ width: `${s.fit.points}%`, background: "var(--primary)" }} /><i style={{ width: `${s.intent.points}%`, background: "var(--accent)" }} /><i style={{ width: `${s.urgency.points}%`, background: "var(--warm)" }} />
    </div>
  );
}
export const BarKey = () => <p className="num flex flex-wrap gap-x-4 text-[11px] text-muted-foreground"><span><b className="text-primary">■</b> fit</span><span><b className="text-accent">■</b> intent</span><span><b className="text-warm">■</b> urgency</span></p>;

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
