import type { Enrichment, Score } from "./score";
import type { Lead } from "./data";

export const STAGES = ["Sales qualified", "Marketing qualified", "Nurture", "Disqualified"] as const;
export const OWNERS = ["Unassigned", "Rhea Kapoor", "Dan Whitaker"] as const; // fictional reps
export type CrmRecord = {
  leadId: string; name: string; email: string; company: string; title: string; industry: string; employees: number | null; region: string;
  source: string; score: number; tier: string; stage: string; owner: string; nextStep: string; notes: string; createdAt: string;
};

export function buildRecord(lead: Lead, en: Enrichment, s: Score, at: string): CrmRecord {
  const stage = s.tier === "Hot" ? "Sales qualified" : s.tier === "Warm" ? "Marketing qualified" : s.tier === "Cold" ? "Nurture" : "Disqualified";
  const nextStep = s.tier === "Hot" ? "Book a discovery call within 1 business day" : s.tier === "Warm" ? "Send qualifying questions, follow up in 3 days" : s.tier === "Cold" ? "Add to monthly newsletter, no outreach" : "Archive, no reply";
  const c = en.company;
  return {
    leadId: lead.id, name: lead.name, email: lead.email, company: c?.name ?? lead.company, title: lead.role, industry: c?.industry ?? "", employees: c?.employees ?? null, region: c?.region ?? "",
    source: lead.channel === "form" ? "Web form" : "Email", score: s.total, tier: s.tier, stage, owner: "Unassigned", nextStep,
    notes: (s.disqualified ?? `fit ${s.fit.points}/40, intent ${s.intent.points}/40, urgency ${s.urgency.points}/20. Enrichment: ${en.kind === "sample" ? "sample data" : en.kind}.`).slice(0, 300), createdAt: at,
  };
}

/** Prefix cells that a spreadsheet could read as formulas. */
export function safeCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  const t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const COLUMNS: (keyof CrmRecord)[] = ["leadId", "name", "email", "company", "title", "industry", "employees", "region", "source", "score", "tier", "stage", "owner", "nextStep", "notes", "createdAt"];
export const toCsv = (rs: CrmRecord[]) => [COLUMNS.join(","), ...rs.map((r) => COLUMNS.map((c) => safeCell(r[c])).join(","))].join("\n");
export const toJson = (rs: CrmRecord[]) => JSON.stringify(rs, null, 2);
