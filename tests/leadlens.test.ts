import { describe, expect, it } from "vitest";
import { LEADS, type Lead } from "@/lib/data";
import { enrich, parseBudget, scoreLead } from "@/lib/score";
import { heuristicDeps, runAgent, templateReply, firstName, CAL } from "@/lib/agent";
import { buildRecord, safeCell, toCsv, toJson } from "@/lib/crm";
import { addAudit, emptyState, parseState, validateLead, validateRecord, validateReply } from "@/lib/store";
import { DEFAULT_IMPACT, estimateImpact, parseNum } from "@/lib/impact";
import { parseReply } from "@/lib/live";

const lead = (id: string) => LEADS.find((l) => l.id === id)!;
const sc = (id: string) => scoreLead(lead(id), enrich(lead(id)));

describe("enrich (sample data only)", () => {
  it("finds sample companies, flags personal and unknown domains", () => {
    expect(enrich(lead("L-01")).company?.name).toBe("Tidewater Pay");
    expect(enrich(lead("L-03")).kind).toBe("personal");
    expect(enrich({ email: "a@nowhere.example" }).kind).toBe("unknown");
  });
});
describe("parseBudget", () => {
  it("reads figures", () => { expect(parseBudget("$12,000 per month")).toBe(12000); expect(parseBudget("about $8k")).toBe(8000); expect(parseBudget("$60,000 per year")).toBe(5000); expect(parseBudget("no figure")).toBeNull(); });
});
describe("scoring", () => {
  it("is explainable: parts sum to total and every item has a reason", () => {
    for (const l of LEADS) { const s = sc(l.id); expect(s.fit.points + s.intent.points + s.urgency.points).toBe(s.total); for (const i of [...s.fit.items, ...s.intent.items, ...s.urgency.items]) expect(i.reason.length).toBeGreaterThan(5); }
  });
  it("tiers the sample leads as designed", () => {
    expect(["L-01", "L-04", "L-06"].map((i) => sc(i).tier)).toEqual(["Hot", "Hot", "Hot"]);
    expect(sc("L-02").tier).toBe("Warm");
    expect(["L-03", "L-07"].map((i) => sc(i).tier)).toEqual(["Cold", "Cold"]);
    expect(["L-05", "L-08"].map((i) => sc(i).tier)).toEqual(["Not a lead", "Not a lead"]);
  });
  it("keeps parts within their caps", () => { for (const l of LEADS) { const s = sc(l.id); expect(s.fit.points).toBeLessThanOrEqual(40); expect(s.intent.points).toBeLessThanOrEqual(40); expect(s.urgency.points).toBeLessThanOrEqual(20); } });
  it("calm wording gives no urgency", () => { expect(sc("L-02").urgency.points).toBe(0); });
  it("handles hostile text without throwing", () => { const l: Lead = { ...lead("L-01"), body: "<script>alert(1)</script> $$$ ".repeat(50) }; expect(() => scoreLead(l, enrich(l))).not.toThrow(); });
});
describe("agent", () => {
  it("runs four traced steps with honest sources and holds the draft", async () => {
    const r = await runAgent(lead("L-01"), heuristicDeps, "demo");
    expect(r.steps.map((s) => s.tool)).toEqual(["enrich", "score", "draft_reply", "crm_record"]);
    expect(r.steps[0].source).toBe("sample-data"); expect(r.replySource).toBe("heuristic");
    expect(r.reply).toContain(CAL);
  });
  it("does not draft a reply for non-leads", async () => {
    const r = await runAgent(lead("L-05"), heuristicDeps, "demo");
    expect(r.reply).toBeNull(); expect(r.record.stage).toBe("Disqualified");
  });
  it("replies never state prices", async () => { for (const l of LEADS) { const r = await runAgent(l, heuristicDeps, "demo"); expect(r.reply ?? "").not.toMatch(/\$\d/); } });
  it("firstName is safe", () => { expect(firstName("Priya Anand")).toBe("Priya"); expect(firstName("<b>x")).toBe("there"); });
  it("template is null for Not a lead", () => { const l = lead("L-08"); const en = enrich(l); expect(templateReply({ lead: l, enrichment: en, score: scoreLead(l, en), first: "Jordan" })).toBeNull(); });
});
describe("crm export", () => {
  it("neutralises formula injection and quotes commas", () => { expect(safeCell("=SUM(A1)")).toBe("'=SUM(A1)"); expect(safeCell("a,b")).toBe('"a,b"'); expect(safeCell(null)).toBe(""); });
  it("exports CSV and JSON", async () => {
    const r = await runAgent(lead("L-06"), heuristicDeps, "demo");
    const csv = toCsv([r.record]); expect(csv.split("\n")).toHaveLength(2); expect(csv).toContain("Kestrel Cloud");
    expect(JSON.parse(toJson([r.record]))[0].leadId).toBe("L-06");
  });
  it("builds a record from enrichment", () => { const l = lead("L-04"); const en = enrich(l); expect(buildRecord(l, en, scoreLead(l, en), "2026-12-01").employees).toBe(340); });
});
describe("store and validation", () => {
  it("parseState is defensive", () => { expect(parseState("nope")).toEqual(emptyState()); expect(parseState('{"v":2}')).toEqual(emptyState()); expect(parseState(null).audit).toEqual([]); });
  it("audit caps and numbers entries", () => { let s = emptyState(); for (let i = 0; i < 510; i++) s = addAudit(s, "x", "e", "d"); expect(s.audit).toHaveLength(500); expect(s.audit[499].id).toBe(510); });
  it("validates leads", () => {
    expect(validateLead({ name: "", email: "a@b.co", body: "long enough text" })).toMatch(/name/i);
    expect(validateLead({ name: "A", email: "bad", body: "long enough text" })).toMatch(/email/i);
    expect(validateLead({ name: "A", email: "a@b.co", body: "short" })).toMatch(/10/);
    expect(validateLead({ name: "A", email: "a@b.co", body: "long enough text" })).toBeNull();
  });
  it("blocks approval of replies with placeholders or no text", () => { expect(validateReply("Hi [calendar link]")).toMatch(/calendar/); expect(validateReply("x [ Calendar  Link ]")).toMatch(/calendar/i); expect(validateReply("  ")).toMatch(/empty/); expect(validateReply("Hello")).toBeNull(); });
  it("validates CRM records", async () => { const r = (await runAgent(lead("L-01"), heuristicDeps, "demo")).record; expect(validateRecord(r)).toBeNull(); expect(validateRecord({ ...r, stage: "Won" })).toMatch(/stage/i); expect(validateRecord({ ...r, nextStep: "x" })).toMatch(/Next step/); });
});
describe("impact example", () => {
  it("computes from assumptions", () => { const e = estimateImpact(DEFAULT_IMPACT); expect(e.real).toBe(105); expect(e.extraDeals).toBeCloseTo(0.84, 2); expect(e.revenue).toBeCloseTo(5040, 0); expect(e.hoursSaved).toBe(10); });
  it("parseNum rejects bad input", () => { expect(parseNum("abc", 0, 10)).toBeNull(); expect(parseNum("11", 0, 10)).toBeNull(); expect(parseNum("5", 0, 10)).toBe(5); });
});
describe("live reply parsing", () => {
  it("accepts JSON and rejects junk", () => { expect(parseReply('```json\n{"reply":"Hi there"}\n```')).toBe("Hi there"); expect(() => parseReply("no json")).toThrow(); expect(() => parseReply('{"reply":""}')).toThrow(); });
});
