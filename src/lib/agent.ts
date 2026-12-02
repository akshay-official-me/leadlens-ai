import { DEFAULT_RULES, type Lead, type Rules } from "./data";
import { enrich, scoreLead, type Enrichment, type Score, type Tier } from "./score";
import { buildRecord, type CrmRecord } from "./crm";
import { SAMPLE_TODAY } from "./data";

export type Source = "sample-data" | "rules" | "heuristic" | "llm";
export type Step = { n: number; tool: "enrich" | "score" | "draft_reply" | "crm_record"; input: string; output: string; source: Source; ok: boolean };
export type DraftCtx = { lead: Lead; enrichment: Enrichment; score: Score; first: string; variant?: number; sender?: string };
export type Draft = { text: string; source: Source };
export type Run = { leadId: string; mode: "demo" | "live"; enrichment: Enrichment; score: Score; steps: Step[]; reply: string | null; record: CrmRecord; replySource: Source };
export type Deps = { draft: (c: DraftCtx) => Promise<Draft> };

export const CAL = "[calendar link]";
export const firstName = (n: string) => (n.trim().split(/\s+/)[0].match(/^[\p{L}'-]{1,30}/u) ?? ["there"])[0];

/** Template reply used in demo mode. Not an LLM: fixed wording filled with lead details. Never states prices or promises results. */
export function templateReply(c: DraftCtx): string | null {
  const full = longReply(c);
  if (full === null || !((c.variant ?? 0) % 2)) return full;
  // Shorter variant: same facts and placeholder, fewer sentences.
  const t = c.score.tier, topic = c.lead.subject.replace(/\s+/g, " ").slice(0, 80);
  const ask = t === "Hot" ? `Could we do a 30-minute call soon? ${CAL}` : t === "Warm" ? `What is your main goal and monthly budget range? Then pick a time: ${CAL}` : "We may not be the best fit right now, but do reply if your plans change.";
  return `Hi ${c.first},\n\nThanks for your note about "${topic}". ${ask}\n\n${sign(c)}`;
}
const sign = (c: DraftCtx) => `Best,\n${c.sender ?? "Rhea Kapoor"}\nCalloway Growth Studio`;
function longReply(c: DraftCtx): string | null {
  const t: Tier = c.score.tier, co = c.enrichment.company?.name ?? c.lead.company, topic = c.lead.subject.replace(/\s+/g, " ").slice(0, 80);
  const hi = `Hi ${c.first},\n\nThanks for getting in touch about "${topic}"${co ? ` at ${co}` : ""}.`;
  if (t === "Hot") return `${hi} This looks like something we can help with, and I understand timing matters.\n\nCould we do a 30-minute discovery call in the next day or two? You can pick a time here: ${CAL}\n\nIf you can share your current channels and goals beforehand, I will come prepared.\n\n${sign(c)}`;
  if (t === "Warm") return `${hi}\n\nTo point you to the right service, two quick questions:\n1. What result matters most in the next quarter?\n2. Roughly what monthly budget range have you set aside?\n\nOnce I have those I will come back with a short recommendation and, if it fits, a call time: ${CAL}\n\n${sign(c)}`;
  if (t === "Cold") return `${hi}\n\nWe work mainly with growth-stage SaaS, e-commerce and fintech teams, so we may not be the best fit for this. If that changes, reply any time and we will take another look.\n\n${sign(c)}`;
  return null;
}
export const heuristicDeps: Deps = { draft: async (c) => ({ text: templateReply(c) ?? "", source: "heuristic" }) };

export type RunOpts = { rules?: Rules; at?: string; variant?: number; sender?: string };
/** Synchronous part of a run: enrichment, score, record and the trace, with the reply supplied by the caller. */
export function buildRun(lead: Lead, mode: "demo" | "live", draft: (c: DraftCtx) => Draft, o: RunOpts = {}): Run {
  const steps: Step[] = [];
  const add = (tool: Step["tool"], input: string, output: string, source: Source, ok = true) => steps.push({ n: steps.length + 1, tool, input, output, source, ok });
  const en = enrich(lead);
  add("enrich", `email domain ${en.domain || "(none)"}`, en.company ? `${en.company.name} · ${en.company.industry} · ${en.company.employees} staff · ${en.company.region} (SAMPLE data)` : en.kind === "personal" ? "personal mail domain, no company record" : "domain not in the sample table", "sample-data", !!en.company);
  const s = scoreLead(lead, en, o.rules ?? DEFAULT_RULES);
  add("score", "fit + intent + urgency rules", `${s.total}/100 · ${s.tier} (fit ${s.fit.points}, intent ${s.intent.points}, urgency ${s.urgency.points})${s.disqualified ? ` · ${s.disqualified}` : ""}`, "rules");
  const ctx: DraftCtx = { lead, enrichment: en, score: s, first: firstName(lead.name), variant: o.variant, sender: o.sender };
  let reply: string | null = null, source: Source = "heuristic";
  if (s.tier === "Not a lead") add("draft_reply", "tier Not a lead", "no reply drafted", "rules");
  else { const d = draft(ctx); reply = d.text; source = d.source; add("draft_reply", `tier ${s.tier}`, `${d.text.length} characters, held for approval`, d.source); }
  const record = buildRecord(lead, en, s, o.at ?? SAMPLE_TODAY);
  add("crm_record", `lead ${lead.id}`, `${record.stage} · next: ${record.nextStep} (held for approval)`, "rules");
  return { leadId: lead.id, mode, enrichment: en, score: s, steps, reply, record, replySource: source };
}
export const demoRun = (lead: Lead, o: RunOpts = {}) => buildRun(lead, "demo", (c) => ({ text: templateReply(c) ?? "", source: "heuristic" }), o);
export async function runAgent(lead: Lead, deps: Deps, mode: "demo" | "live", o: RunOpts = {}): Promise<Run> {
  const probe = demoRun(lead, o);
  if (probe.reply === null) return { ...probe, mode };
  const d = await deps.draft({ lead, enrichment: probe.enrichment, score: probe.score, first: firstName(lead.name), variant: o.variant, sender: o.sender });
  return buildRun(lead, mode, () => d, o);
}
