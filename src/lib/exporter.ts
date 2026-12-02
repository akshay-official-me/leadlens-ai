import { safeCell } from "./crm";
import type { AuditEntry, LeadRec } from "./db";
import { statusOf } from "./queue";

const csv = (head: string[], rows: (string | number)[][]) => [head.join(","), ...rows.map((r) => r.map(safeCell).join(","))].join("\n");
export const queueCsv = (ls: LeadRec[]) => csv(["leadId", "received", "name", "email", "company", "score", "tier", "status", "owner", "dataNote"],
  ls.map((l) => [l.id, l.received, l.name, l.email, l.company, l.run.score.total, l.run.score.tier, statusOf(l), l.owner, "SAMPLE or user-entered demo data"]));
export const auditCsv = (a: AuditEntry[]) => csv(["time", "actor", "ref", "event", "detail"], a.map((x) => [x.at, x.actor, x.ref, x.event, x.detail]));
export function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
