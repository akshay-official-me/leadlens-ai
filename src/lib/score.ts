import { ENRICH, FREE_MAIL, ICP, type Company, type Lead } from "./data";

export type Item = { label: string; points: number; reason: string };
export type Part = { points: number; max: number; items: Item[] };
export type Tier = "Hot" | "Warm" | "Cold" | "Not a lead";
export type Score = { fit: Part; intent: Part; urgency: Part; total: number; tier: Tier; disqualified: string | null };
export type Enrichment = { kind: "sample" | "personal" | "unknown"; domain: string; company: Company | null };

export const domainOf = (email: string) => (email.split("@")[1] ?? "").trim().toLowerCase();

/** Looks the email domain up in the SAMPLE table. No network call, no scraping. */
export function enrich(lead: Pick<Lead, "email">): Enrichment {
  const domain = domainOf(lead.email);
  if (FREE_MAIL.includes(domain)) return { kind: "personal", domain, company: null };
  const company = ENRICH[domain] ?? null;
  return { kind: company ? "sample" : "unknown", domain, company };
}

const SPAM = /guaranteed|#1 ranking|backlinks?|cheap price|dear sir|link building|\bseo packages?\b/i;
const JOB = /internship|job openings?|looking for (a )?job|my cv\b|resum[eé]|\bstudent\b/i;
const STRONG = /\b(proposal|quote|pricing|rfp|demo|discovery call|case studies?|shortlist|retainer)\b/i;
const WEAK = /\b(how much|do you (do|offer)|interested|looking for|we need|need a)\b/i;
const SENIOR = /\b(vp|head|director|founder|ceo|cmo|chief|owner|president)\b/i;
const NOW = /\b(asap|urgent|this week|today|tomorrow)\b/i;
const SOON = /\b(by (monday|tuesday|wednesday|thursday|friday)|deadline|launch|decide by|end of (the )?(next )?(week|month)|timing is tight)\b/i;
const CALM = /\b(not urgent|no rush|planning for q\d|just looking|looking around)\b/i;

/** Monthly US$ budget from free text or a form field. Annual figures are divided by 12. Returns null if none is found. */
export function parseBudget(text: string): number | null {
  const m = text.match(/\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?/i);
  if (!m) return null;
  let v = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(v)) return null;
  if (m[2]) v *= 1000;
  if (/\b(per year|annual|a year|yearly)\b/i.test(text)) v /= 12;
  return Math.round(v);
}

const part = (items: Item[], max: number): Part => ({ items, max, points: Math.min(max, Math.max(0, items.reduce((s, i) => s + i.points, 0))) });

/** Explainable, deterministic score: fit 0-40, intent 0-40, urgency 0-20. Every point has a stated reason. */
export function scoreLead(lead: Lead, en: Enrichment): Score {
  const text = `${lead.subject} ${lead.body}`;
  const empty = (): Part => ({ points: 0, max: 0, items: [] });
  const dq = SPAM.test(text) ? "Looks like an unsolicited vendor pitch (guaranteed rankings / link building language)." : JOB.test(text) ? "Job or internship enquiry, not a sales lead." : null;
  if (dq) return { fit: { ...empty(), max: 40 }, intent: { ...empty(), max: 40 }, urgency: { ...empty(), max: 20 }, total: 0, tier: "Not a lead", disqualified: dq };

  const fit: Item[] = [];
  const c = en.company;
  if (c) {
    fit.push(ICP.industries.includes(c.industry) ? { label: "Industry", points: 15, reason: `${c.industry} is in our target industries.` } : { label: "Industry", points: 3, reason: `${c.industry} is outside our target industries (${ICP.industries.join(", ")}).` });
    fit.push(c.employees >= ICP.minEmployees && c.employees <= ICP.maxEmployees ? { label: "Company size", points: 15, reason: `${c.employees} employees is inside ${ICP.minEmployees}-${ICP.maxEmployees}.` }
      : c.employees < ICP.minEmployees ? { label: "Company size", points: 5, reason: `${c.employees} employees is below our ${ICP.minEmployees} minimum.` } : { label: "Company size", points: 8, reason: `${c.employees} employees is above our ${ICP.maxEmployees} maximum.` });
    fit.push(ICP.regions.includes(c.region) ? { label: "Region", points: 10, reason: `${c.region} is a target region.` } : { label: "Region", points: 0, reason: `${c.region} is not a target region.` });
  } else fit.push({ label: "Company", points: 0, reason: en.kind === "personal" ? "Personal email address: no company to check against the target profile." : "Company not found in the sample data: fit is unverified." });

  const intent: Item[] = [];
  if (STRONG.test(text)) intent.push({ label: "Buying language", points: 20, reason: `Asks for ${(text.match(STRONG) ?? [""])[0].toLowerCase()}.` });
  else if (WEAK.test(text)) intent.push({ label: "Exploring", points: 8, reason: "General enquiry with no concrete ask." });
  const budget = parseBudget(`${lead.budget ?? ""} ${lead.body}`);
  if (budget !== null) intent.push(budget >= ICP.minBudgetUsd ? { label: "Budget", points: 15, reason: `Stated about $${budget.toLocaleString("en-US")}/month, at or above our $${ICP.minBudgetUsd.toLocaleString("en-US")} minimum.` } : { label: "Budget", points: 5, reason: `Stated about $${budget.toLocaleString("en-US")}/month, below our minimum.` });
  if (SENIOR.test(lead.role)) intent.push({ label: "Seniority", points: 5, reason: `${lead.role} can usually decide or sponsor.` });
  if (/just looking|looking around/i.test(text)) intent.push({ label: "Browsing", points: -5, reason: 'Says they are "just looking".' });

  const urgency: Item[] = [];
  const calm = CALM.test(text);
  if (!calm && NOW.test(text)) urgency.push({ label: "Immediate", points: 12, reason: `Mentions "${(text.match(NOW) ?? [""])[0]}".` });
  if (!calm && SOON.test(text)) urgency.push({ label: "Deadline", points: 8, reason: `Mentions a date or deadline ("${(text.match(SOON) ?? [""])[0]}").` });
  if (calm) urgency.push({ label: "No rush", points: 0, reason: "Says there is no rush or is only planning ahead." });

  const f = part(fit, 40), i = part(intent, 40), u = part(urgency, 20);
  const total = f.points + i.points + u.points;
  return { fit: f, intent: i, urgency: u, total, tier: total >= 70 ? "Hot" : total >= 40 ? "Warm" : "Cold", disqualified: null };
}
