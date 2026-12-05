import type { LeadRec, State } from "./db";

export type Status = "New" | "In review" | "Done" | "Archived";
export function statusOf(l: LeadRec): Status {
  if (l.archived) return "Archived";
  if (l.crm && (l.reply || l.run.reply === null)) return "Done";
  return l.crm || l.reply ? "In review" : "New";
}
export const receivedMs = (l: Pick<LeadRec, "received">) => Date.parse(`${l.received.replace(" ", "T")}:00Z`) || 0;
/** Sample reply targets in hours, by tier. */
export const TARGET_H: Record<string, number> = { Hot: 4, Warm: 24, Cold: 72 };
export type Sla = { label: string; tone: "ok" | "warn" | "bad" | "neutral" };
export function span(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  return m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d`;
}
export function slaOf(l: LeadRec, now: number): Sla {
  const h = TARGET_H[l.run.score.tier];
  if (!h || l.run.reply === null) return { label: "No reply needed", tone: "neutral" };
  const due = receivedMs(l) + h * 3_600_000;
  if (l.reply) {
    if (l.reply.status === "rejected") return { label: "Reply rejected", tone: "neutral" };
    return Date.parse(l.reply.at) <= due ? { label: "Replied in target", tone: "ok" } : { label: "Replied late", tone: "warn" };
  }
  if (l.archived) return { label: "Archived", tone: "neutral" };
  return now > due ? { label: `Overdue ${span(now - due)}`, tone: "bad" } : { label: `Due in ${span(due - now)}`, tone: due - now < 3_600_000 * 2 ? "warn" : "neutral" };
}

export type Filters = { q: string; tier: string; status: string; owner: string; channel: string; sort: "score" | "newest" | "due"; starred: boolean };
export const defaultFilters = (): Filters => ({ q: "", tier: "All", status: "Open", owner: "All", channel: "All", sort: "score", starred: false });
export function filterLeads(s: State, f: Filters): LeadRec[] {
  const q = f.q.trim().toLowerCase();
  const due = (l: LeadRec) => (l.reply || l.run.reply === null ? Infinity : receivedMs(l) + (TARGET_H[l.run.score.tier] ?? 1e6) * 3_600_000);
  return s.order.map((i) => s.leads[i]).filter((l) => {
    const st = statusOf(l);
    if (f.status === "Open" ? st !== "New" && st !== "In review" : f.status !== "All" && st !== f.status) return false;
    if (f.tier !== "All" && l.run.score.tier !== f.tier) return false;
    if (f.owner !== "All" && l.owner !== f.owner) return false;
    if (f.channel !== "All" && l.channel !== f.channel) return false;
    if (f.starred && !l.starred) return false;
    return !q || `${l.id} ${l.name} ${l.company} ${l.email} ${l.subject} ${l.body}`.toLowerCase().includes(q);
  }).sort((a, b) => (f.sort === "newest" ? receivedMs(b) - receivedMs(a) : f.sort === "due" ? due(a) - due(b) : b.run.score.total - a.run.score.total || due(a) - due(b)) || receivedMs(b) - receivedMs(a));
}
