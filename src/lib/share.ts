// Read-only share links. The summary travels inside the link itself: no server, no email address, no message body.
import type { LeadRec } from "./db";

export type Shared = { v: 1; ref: string; company: string; tier: string; total: number; reply: string; crm: string; parts: { name: string; points: number; max: number; items: { points: number; reason: string }[] }[] };
export const gateLabel = (d: { status: string } | undefined, none = false) => (none ? "not needed" : d ? d.status : "NOT APPROVED");
export function summaryOf(l: LeadRec): Shared {
  const s = l.run.score;
  return {
    v: 1, ref: l.id, company: l.run.enrichment.company?.name ?? l.company, tier: s.tier, total: s.total, reply: gateLabel(l.reply, l.run.reply === null), crm: gateLabel(l.crm),
    parts: ([["Fit", s.fit], ["Intent", s.intent], ["Urgency", s.urgency]] as const).map(([name, p]) => ({ name, points: p.points, max: p.max, items: p.items.map((i) => ({ points: i.points, reason: i.reason.slice(0, 200) })) })),
  };
}
const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
export const encodeShare = (x: Shared) => toB64(JSON.stringify(x));
const str = (v: unknown, n: number): v is string => typeof v === "string" && v.length <= n;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= -100 && v <= 100;
/** The link is untrusted input: anything unexpected returns null. */
export function decodeShare(raw: string): Shared | null {
  if (!raw || raw.length > 8000) return null;
  try {
    const j = JSON.parse(fromB64(raw)) as Shared;
    const ok = j?.v === 1 && str(j.ref, 12) && str(j.company, 80) && str(j.tier, 12) && num(j.total) && str(j.reply, 16) && str(j.crm, 16) && Array.isArray(j.parts) && j.parts.length <= 3 &&
      j.parts.every((p) => str(p?.name, 12) && num(p.points) && num(p.max) && Array.isArray(p.items) && p.items.length <= 8 && p.items.every((i) => num(i?.points) && str(i.reason, 200)));
    return ok ? j : null;
  } catch { return null; }
}
