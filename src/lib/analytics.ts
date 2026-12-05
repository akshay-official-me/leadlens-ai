import { SAMPLE_TODAY } from "./data";
import type { State } from "./db";
import { TARGET_H, receivedMs, slaOf, statusOf } from "./queue";

export const TIERS = ["Hot", "Warm", "Cold", "Not a lead"] as const;
function funnelOf(all: State["leads"][string][]) {
  const real = all.filter((l) => l.run.score.tier !== "Not a lead");
  const worth = real.filter((l) => l.run.score.tier === "Hot" || l.run.score.tier === "Warm");
  const replied = worth.filter((l) => l.reply?.status === "approved");
  const crm = replied.filter((l) => l.crm?.status === "approved");
  return [["Inbound", all.length], ["Real leads", real.length], ["Hot or Warm", worth.length], ["Reply approved", replied.length], ["CRM record approved", crm.length]].map(([label, n]) => ({ label: label as string, n: n as number }));
}
export function analytics(s: State, now: number, days = 15) {
  const all = s.order.map((i) => s.leads[i]);
  const end = Date.parse(`${SAMPLE_TODAY}T00:00:00Z`);
  const lastDay = Math.max(end, ...all.map((l) => Math.floor(receivedMs(l) / 86_400_000) * 86_400_000));
  const series = Array.from({ length: days }, (_, i) => {
    const x = new Date(lastDay - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const on = all.filter((l) => l.received.startsWith(x));
    return { x, a: on.length, b: on.filter((l) => l.run.score.tier === "Hot" || l.run.score.tier === "Warm").length };
  });
  const count = (f: (l: (typeof all)[number]) => boolean) => all.filter(f).length;
  const replied = all.filter((l) => l.reply?.status === "approved");
  const hours = replied.map((l) => (Date.parse(l.reply!.at) - receivedMs(l)) / 3_600_000).sort((a, b) => a - b);
  const mid = Math.floor(hours.length / 2);
  return {
    total: all.length,
    open: count((l) => statusOf(l) === "New" || statusOf(l) === "In review"),
    hotOpen: count((l) => l.run.score.tier === "Hot" && !l.reply && !l.archived),
    overdue: count((l) => slaOf(l, now).label.startsWith("Overdue")),
    approvedReplies: replied.length,
    rejectedReplies: count((l) => l.reply?.status === "rejected"),
    crm: count((l) => l.crm?.status === "approved"),
    medianReplyH: hours.length ? (hours.length % 2 ? hours[mid] : (hours[mid - 1] + hours[mid]) / 2) : null,
    inTarget: replied.length ? Math.round((replied.filter((l) => slaOf(l, now).label === "Replied in target").length / replied.length) * 100) : null,
    series,
    // Each step is a subset of the one above it, so the funnel can only narrow.
    funnel: funnelOf(all),
    replyTimes: (["Hot", "Warm", "Cold"] as const).map((tier) => ({
      tier, targetH: TARGET_H[tier],
      replies: replied.filter((l) => l.run.score.tier === tier).map((l) => ({ id: l.id, name: l.name, hours: Math.max(0, (Date.parse(l.reply!.at) - receivedMs(l)) / 3_600_000) })),
      waiting: count((l) => l.run.score.tier === tier && !l.reply && !l.archived && l.run.reply !== null),
      overdue: count((l) => l.run.score.tier === tier && slaOf(l, now).label.startsWith("Overdue")),
    })),
    tiers: TIERS.map((t) => ({ label: t, n: count((l) => l.run.score.tier === t) })),
    channels: [{ label: "Web form", n: count((l) => l.channel === "form") }, { label: "Email", n: count((l) => l.channel === "email") }],
    owners: ["Unassigned", ...s.members.filter((m) => m.role !== "viewer").map((m) => m.name)].map((o) => ({ label: o, n: count((l) => l.owner === o && (statusOf(l) === "New" || statusOf(l) === "In review")) })),
  };
}
