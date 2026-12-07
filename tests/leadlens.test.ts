import { describe, expect, it } from "vitest";
import { LEADS, type Lead } from "@/lib/data";
import { enrich, parseBudget, scoreLead } from "@/lib/score";
import { heuristicDeps, runAgent, templateReply, firstName, CAL } from "@/lib/agent";
import { buildRecord, safeCell, toCsv, toJson } from "@/lib/crm";
import { type State, MAX_AUDIT, addAudit, emptyState, parseState, validateLead, validateRecord, validateReply, validateRules, validateLink } from "@/lib/db";
import { addLead, applyRun, applyRules, assign, liveRun, removeMember, revokeKey, toggleStar, undoChange, decideCrm, decideReply, editMessage, previewRules, regenerate, reopen, saveDraft, saveRecord, saveSettings, setArchived, approvedRecords } from "@/lib/actions";
import { seedState } from "@/lib/seed";
import { analytics } from "@/lib/analytics";
import { defaultFilters, filterLeads, slaOf, statusOf } from "@/lib/queue";
import { decodeShare, encodeShare, summaryOf } from "@/lib/share";
import { auditCsv, queueCsv } from "@/lib/exporter";
import { confidenceOf, evidenceSegments } from "@/lib/score";
import { DEFAULT_RULES, SAMPLE_LINK } from "@/lib/data";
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
const as = (id: string): State => ({ ...seedState(), me: id });
const admin = () => as("m-rhea");

describe("storage and validation", () => {
  it("damaged storage falls back to an empty workspace", () => {
    for (const raw of ["nope", "null", "[]", "42", '{"v":2}', '{"v":3}', '{"v":3,"leads":null,"order":[]}', '{"v":3,"leads":{},"order":[],"members":"x"}']) expect(parseState(raw)).toEqual(emptyState());
  });
  it("drops bad rows and keeps the good ones", () => {
    const s = admin();
    const raw = JSON.parse(JSON.stringify(s));
    raw.leads["L-01"].run.score = null; raw.leads["L-02"].run.steps = [null]; raw.order.push(7, "ghost"); raw.audit.push(null, { id: "x" }); raw.notices = "bad"; raw.rules = { hotAt: "x" }; raw.settings = 3;
    const p = parseState(JSON.stringify(raw));
    expect(p.leads["L-01"]).toBeUndefined(); expect(p.leads["L-02"]).toBeUndefined(); expect(p.leads["L-04"]).toBeDefined();
    expect(p.order).not.toContain("ghost"); expect(p.order).not.toContain("L-01"); expect(p.notices).toEqual([]); expect(p.rules).toEqual(DEFAULT_RULES);
    expect(() => analytics(p, Date.parse("2026-12-01T14:00:00Z"))).not.toThrow();
  });
  it("repairs a damaged evidence quote and keeps the lead and its edits", () => {
    const raw = JSON.parse(JSON.stringify(saveDraft(admin(), "L-01", "My edited reply").s));
    const items = raw.leads["L-01"].run.score.intent.items;
    items[0].quote = 42; items.push({ label: "x", points: 0, reason: "y", quote: { a: 1 } });
    const l = parseState(JSON.stringify(raw)).leads["L-01"];
    expect(l.draft).toBe("My edited reply");
    expect(l.run.score.intent.items.every((i) => i.quote === undefined || typeof i.quote === "string")).toBe(true);
  });
  it("round-trips a good workspace and clears an unknown session", () => {
    const s = admin(); expect(parseState(JSON.stringify(s)).order).toEqual(s.order);
    expect(parseState(JSON.stringify({ ...s, me: "nobody" })).me).toBeNull();
  });
  it("audit caps and numbers entries", () => { let s = emptyState(); for (let i = 0; i < MAX_AUDIT + 10; i++) s = addAudit(s, "x", "e", "d"); expect(s.audit).toHaveLength(MAX_AUDIT); expect(s.audit.at(-1)!.id).toBe(MAX_AUDIT + 10); });
  it("validates leads", () => {
    expect(validateLead({ name: "", email: "a@b.co", body: "long enough text" })).toMatch(/name/i);
    expect(validateLead({ name: "A", email: "bad", body: "long enough text" })).toMatch(/email/i);
    expect(validateLead({ name: "A", email: "a@b.co", body: "short" })).toMatch(/10/);
    expect(validateLead({ name: "A", email: "a@b.co", body: "long enough text" })).toBeNull();
  });
  it("blocks approval of replies with placeholders or no text", () => { expect(validateReply("Hi [calendar link]")).toMatch(/calendar/); expect(validateReply("x [ Calendar  Link ]")).toMatch(/calendar/i); expect(validateReply("  ")).toMatch(/empty/); expect(validateReply("Hello")).toBeNull(); });
  it("validates CRM records, rules and links", async () => {
    const r = (await runAgent(lead("L-01"), heuristicDeps, "demo")).record; expect(validateRecord(r)).toBeNull(); expect(validateRecord({ ...r, stage: "Won" })).toMatch(/stage/i); expect(validateRecord({ ...r, nextStep: "x" })).toMatch(/Next step/);
    expect(validateRules(DEFAULT_RULES)).toBeNull(); expect(validateRules({ ...DEFAULT_RULES, warmAt: 80 })).toMatch(/Warm/); expect(validateRules({ ...DEFAULT_RULES, hotAt: NaN })).toMatch(/whole/); expect(validateRules({ ...DEFAULT_RULES, regions: [] })).toMatch(/region/);
    expect(validateLink("")).toBeNull(); expect(validateLink(SAMPLE_LINK)).toBeNull(); expect(validateLink("javascript:alert(1)")).toMatch(/https/);
  });
});
describe("actions", () => {
  it("viewer and signed-out users cannot change anything", () => {
    for (const s of [as("m-mina"), seedState()]) {
      for (const r of [decideReply(s, "L-01", "rejected"), decideCrm(s, "L-01", "rejected"), saveDraft(s, "L-01", "x"), assign(s, ["L-01"], "Dan Whitaker"), setArchived(s, ["L-01"], true), regenerate(s, "L-01"), applyRules(s, DEFAULT_RULES), saveSettings(s, s.settings), addLead(s, { name: "A", email: "a@b.co", company: "", role: "", subject: "", body: "long enough text" })]) {
        expect(r.error).toBeTruthy(); expect(r.s).toBe(s);
      }
    }
  });
  it("only an admin changes rules", () => { expect(applyRules(as("m-dan"), DEFAULT_RULES).error).toMatch(/admin/); expect(applyRules(admin(), DEFAULT_RULES).error).toBeUndefined(); });
  it("keeps the two gates separate and freezes a decided lead", () => {
    let s = admin();
    expect(s.leads["L-01"].draft).toContain(SAMPLE_LINK);
    s = saveSettings(s, { ...s.settings, link: "" }).s;
    expect(s.leads["L-01"].draft).toContain(CAL);
    expect(decideReply(s, "L-01", "approved").error).toMatch(/calendar/);
    s = saveSettings(s, { ...s.settings, link: SAMPLE_LINK }).s;
    expect(s.leads["L-01"].draft).toContain(SAMPLE_LINK);
    s = decideReply(s, "L-01", "approved").s;
    expect(s.leads["L-01"].reply!.status).toBe("approved"); expect(s.leads["L-01"].crm).toBeUndefined();
    expect(approvedRecords(s).map((r) => r.leadId)).not.toContain("L-01");
    expect(editMessage(s, "L-01", "x", "a different message").error).toMatch(/Reopen/);
    expect(regenerate(s, "L-01").error).toMatch(/Reopen/); expect(saveDraft(s, "L-01", "x").error).toMatch(/Reopen/);
    s = decideCrm(s, "L-01", "approved").s;
    expect(approvedRecords(s).map((r) => r.leadId)).toContain("L-01"); expect(statusOf(s.leads["L-01"])).toBe("Done");
    expect(saveRecord(s, "L-01", { owner: "Dan Whitaker" }).error).toMatch(/Reopen/);
    expect(assign(s, ["L-01"], "Dan Whitaker").error).toMatch(/decided/);
    s = reopen(s, "L-01", "crm").s; expect(s.leads["L-01"].crm).toBeUndefined();
  });
  it("adds, re-scores and regenerates", () => {
    const r = addLead(admin(), { name: "Sam Lee", email: "sam@kestrelcloud.example", company: "", role: "", subject: "", body: "We need a proposal and pricing asap" });
    expect(r.id).toBe("C-1"); let s = r.s; expect(s.order[0]).toBe("C-1");
    const before = s.leads["C-1"].draft; s = regenerate(s, "C-1").s; expect(s.leads["C-1"].draft).not.toBe(before);
    s = editMessage(s, "C-1", "hello", "Just saying hello to the team").s; expect(s.leads["C-1"].run.score.urgency.points).toBe(0);
  });
  it("previews rule changes without applying them", () => {
    const s = admin(), strict = { ...DEFAULT_RULES, hotAt: 99, warmAt: 98 };
    const ch = previewRules(s, strict); expect(ch.length).toBeGreaterThan(0); expect(s.rules).toEqual(DEFAULT_RULES);
    const n = applyRules(s, strict).s; for (const c of ch) expect(n.leads[c.id].run.score.tier).toBe(c.to);
  });
});
describe("queue, analytics and exports", () => {
  const now = Date.parse("2026-12-01T13:30:00Z");
  it("filters and sorts", () => {
    let s = admin(); const open = filterLeads(s, defaultFilters()); expect(open.length).toBeGreaterThan(0); expect(open.every((l) => statusOf(l) !== "Done")).toBe(true);
    expect(open[0].run.score.total).toBeGreaterThanOrEqual(open.at(-1)!.run.score.total);
    expect(filterLeads(s, { ...defaultFilters(), q: "tidewater" }).map((l) => l.id)).toContain("L-01");
    s = setArchived(s, ["L-01"], true).s; expect(filterLeads(s, defaultFilters()).map((l) => l.id)).not.toContain("L-01");
    expect(slaOf(s.leads["L-02"], now).label.length).toBeGreaterThan(0);
  });
  it("analytics totals match the workspace", () => {
    const s = admin(), a = analytics(s, now);
    expect(a.total).toBe(s.order.length); expect(a.tiers.reduce((n, t) => n + t.n, 0)).toBe(a.total); expect(a.series).toHaveLength(15);
  });
  it("CSV exports neutralise formulas", () => {
    const s = addLead(admin(), { name: "=HYPERLINK(1)", email: "a@b.co", company: "", role: "", subject: "", body: "long enough text" }).s;
    expect(queueCsv([s.leads["C-1"]])).toContain("'=HYPERLINK(1)");
    expect(auditCsv(addAudit(s, "x", "=1+1", "d").audit)).toContain("'=1+1");
  });
});
describe("share links and evidence", () => {
  it("round-trips without personal fields and labels open gates", () => {
    const l = admin().leads["L-01"], raw = encodeShare(summaryOf(l)), x = decodeShare(raw)!;
    expect(x.reply).toBe("NOT APPROVED"); expect(x.crm).toBe("NOT APPROVED");
    const text = JSON.stringify(x); expect(text).not.toContain(l.email); expect(text).not.toContain(l.name); expect(text).not.toContain(l.body.slice(0, 30));
  });
  it("rejects junk links", () => { for (const r of ["", "%%%", "e30", "a".repeat(9000), btoa('{"v":1,"parts":[null]}')]) expect(decodeShare(r)).toBeNull(); });
  it("highlights only quoted text and keeps the message intact", () => {
    const seg = evidenceSegments("We need pricing ASAP please", ["pricing", "asap"]);
    expect(seg.map((x) => x.text).join("")).toBe("We need pricing ASAP please"); expect(seg.filter((x) => x.hit).map((x) => x.text)).toEqual(["pricing", "ASAP"]);
  });
  it("gives a confidence level with a reason", () => { const l = admin().leads["L-01"]; const c = confidenceOf(l.run.enrichment, l.run.score); expect(["High", "Medium", "Low"]).toContain(c.level); expect(c.why.length).toBeGreaterThan(5); });
});
describe("impact example", () => {
  it("computes from assumptions", () => { const e = estimateImpact(DEFAULT_IMPACT); expect(e.real).toBe(105); expect(e.extraDeals).toBeCloseTo(0.84, 2); expect(e.revenue).toBeCloseTo(5040, 0); expect(e.hoursSaved).toBe(10); });
  it("parseNum rejects bad input", () => { expect(parseNum("abc", 0, 10)).toBeNull(); expect(parseNum("11", 0, 10)).toBeNull(); expect(parseNum("5", 0, 10)).toBe(5); });
});
describe("live reply parsing", () => {
  it("accepts JSON and rejects junk", () => { expect(parseReply('```json\n{"reply":"Hi there"}\n```')).toBe("Hi there"); expect(() => parseReply("no json")).toThrow(); expect(() => parseReply('{"reply":""}')).toThrow(); });
});

describe("QA regressions: user edits survive new runs, undo is surgical", () => {
  const admin = () => ({ ...seedState(), me: "m-rhea" });
  const edits = { stage: "Nurture", nextStep: "Call on Friday after lunch", notes: "My own note" };
  const strict = { ...DEFAULT_RULES, hotAt: 99, warmAt: 98 };

  it("regenerate and a live run keep CRM record edits", async () => {
    let s = saveRecord(admin(), "L-04", edits).s;
    s = regenerate(s, "L-04").s;
    expect(s.leads["L-04"].record).toMatchObject(edits);
    const run = await liveRun(s, "L-04", heuristicDeps);
    expect(applyRun(s, "L-04", run).s.leads["L-04"].record).toMatchObject(edits);
  });

  it("applying rules keeps a hand-written draft and CRM edits, and updates untouched ones", () => {
    let s = saveDraft(saveRecord(admin(), "L-04", edits).s, "L-04", "Written by hand").s;
    const ids = previewRules(s, strict).map((c) => c.id);
    expect(ids).toContain("L-04");
    const other = ids.find((i) => i !== "L-04" && s.leads[i].run.reply)!;
    const n = applyRules(s, strict).s;
    expect(n.leads["L-04"].draft).toBe("Written by hand");
    expect(n.leads["L-04"].record).toMatchObject(edits);
    expect(n.leads["L-04"].record.tier).toBe(n.leads["L-04"].run.score.tier);
    expect(n.leads[other].draft).not.toBe(s.leads[other].draft);
    expect(n.leads[other].record.stage).toBe(n.leads[other].run.record.stage);
    // a second re-score still keeps them
    s = applyRules(n, DEFAULT_RULES).s;
    expect(s.leads["L-04"].draft).toBe("Written by hand");
    expect(s.leads["L-04"].record).toMatchObject(edits);
  });

  it("undo of archive keeps a later star and approval, and appends to the audit log", () => {
    const before = admin(), after = setArchived(before, ["L-01"], true).s;
    let later = toggleStar(after, "L-04").s;
    later = decideCrm(later, "L-06", "approved").s;
    const u = undoChange(later, before, after);
    expect(u.error).toBeUndefined();
    expect(u.s.leads["L-01"].archived).toBe(false);
    expect(u.s.leads["L-04"].starred).toBe(!before.leads["L-04"].starred);
    expect(u.s.leads["L-06"].crm?.status).toBe("approved");
    expect(u.s.audit.slice(0, later.audit.length)).toEqual(later.audit);
    expect(u.s.audit.at(-1)).toMatchObject({ event: "undone", detail: "Undid: archived" });
  });

  it("undo of rules leaves a lead decided since then alone", () => {
    const before = admin(), after = applyRules(before, strict).s;
    const [a, b] = previewRules(before, strict).map((c) => c.id).filter((i) => after.leads[i].run.reply);
    const later = decideReply(after, a, "rejected").s;
    const u = undoChange(later, before, after).s;
    expect(u.rules).toEqual(before.rules);
    expect(u.leads[a]).toEqual(later.leads[a]);
    expect(u.leads[b]).toEqual(before.leads[b]);
  });

  it("undo of a rejection works after the other gate was decided", () => {
    const before = admin(), after = decideCrm(before, "L-01", "rejected").s;
    const u = undoChange(decideReply(after, "L-01", "rejected").s, before, after).s;
    expect(u.leads["L-01"].crm).toBeUndefined();
    expect(u.leads["L-01"].reply?.status).toBe("rejected");
  });

  it("undo of member removal and key revoke restores only that item", () => {
    const base = admin();
    const extra = { id: "m-x", name: "x", email: "x@calloway.example", role: "rep" as const, status: "invited" as const };
    const key = { id: "k-1", name: "one", prefix: "ll_demo_aaaa", createdAt: "2026-12-01" };
    const before = { ...base, members: [...base.members, extra], apiKeys: [key] };
    for (const [act, get] of [[(s: State) => removeMember(s, "m-x"), (s: State) => s.members.some((m) => m.id === "m-x")], [(s: State) => revokeKey(s, "k-1"), (s: State) => s.apiKeys.length === 1]] as const) {
      const after = act(before).s;
      expect(get(after)).toBe(false);
      const u = undoChange(toggleStar(after, "L-04").s, before, after).s;
      expect(get(u)).toBe(true);
      expect(u.leads["L-04"].starred).toBe(!before.leads["L-04"].starred);
      expect(u.audit.at(-1)?.event).toBe("undone");
    }
  });

  it("a live run never replaces hand-written text the user did not agree to lose", async () => {
    const s = saveDraft(admin(), "L-04", "Written by hand").s;
    const run = await liveRun(s, "L-04", heuristicDeps);
    expect(applyRun(s, "L-04", run).error).toMatch(/edited reply was kept/);
    const typedMore = saveDraft(s, "L-04", "Written by hand, then more").s;
    expect(applyRun(typedMore, "L-04", run, "Written by hand").s.leads["L-04"].draft).toBe("Written by hand, then more");
    const done = applyRun(s, "L-04", run, "Written by hand").s;
    expect(done.leads["L-04"].draft).not.toBe("Written by hand");
    expect(undoChange(done, s, done).s.leads["L-04"].draft).toBe("Written by hand");
  });

  it("regenerate can be undone back to the hand-written draft", () => {
    const s = saveDraft(admin(), "L-04", "Written by hand").s, after = regenerate(s, "L-04").s;
    const u = undoChange(after, s, after);
    expect(u.s.leads["L-04"].draft).toBe("Written by hand");
    expect(u.skipped).toBe(0);
    const typed = saveDraft(after, "L-04", "Newer text").s, v = undoChange(typed, s, after);
    expect(v.s.leads["L-04"].draft).toBe("Newer text");
    expect(v.skipped).toBe(1);
  });

  it("undo reports leads it skipped because they were decided since", () => {
    const before = admin(), after = applyRules(before, strict).s;
    const a = previewRules(before, strict).map((c) => c.id).find((i) => after.leads[i].run.reply)!;
    expect(undoChange(decideReply(after, a, "rejected").s, before, after).skipped).toBe(1);
    expect(undoChange(after, before, after).skipped).toBe(0);
  });
});

describe("data saved before the sample booking link", () => {
  it("gets the link in open drafts only, once, keeping edits", async () => {
    const { seedState } = await import("@/lib/seed");
    const old = seedState();
    const raw = JSON.parse(JSON.stringify(old));
    delete raw.seed;
    raw.settings.link = "";
    raw.leads["L-01"].draft = "My own words. [calendar link]";
    const up = parseState(JSON.stringify(raw));
    expect(up.settings.link).toBe(SAMPLE_LINK);
    expect(up.leads["L-01"].draft).toBe(`My own words. ${SAMPLE_LINK}`);
    expect(parseState(JSON.stringify({ ...up, settings: { ...up.settings, link: "" } })).settings.link).toBe("");
  });
});

describe("sample inbox owners", () => {
  const unassigned = () => {
    const s = seedState();
    for (const l of Object.values(s.leads)) if (l.id.startsWith("L-")) { l.owner = "Unassigned"; l.record.owner = "Unassigned"; }
    return { ...s, seed: 2 };
  };
  it("spreads open leads across owners", () => {
    const owners = analytics(seedState(), Date.parse("2026-12-01T13:00:00Z")).owners;
    expect(owners.map((o) => o.n)).toEqual([3, 3, 2]);
  });
  it("upgrades saved data that nobody has assigned, and leaves assigned data alone", () => {
    expect(parseState(JSON.stringify(unassigned())).leads["L-04"].owner).toBe("Dan Whitaker");
    const mine = unassigned();
    mine.leads["L-02"].owner = "Rhea Kapoor";
    expect(parseState(JSON.stringify(mine)).leads["L-04"].owner).toBe("Unassigned");
  });
});
