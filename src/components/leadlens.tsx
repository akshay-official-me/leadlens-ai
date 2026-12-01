"use client";
import { useEffect, useRef, useState } from "react";
import { AGENCY, LEADS, type Lead } from "@/lib/data";
import { enrich, scoreLead } from "@/lib/score";
import { heuristicDeps, runAgent, type Run } from "@/lib/agent";
import { liveDeps } from "@/lib/live";
import { OWNERS, STAGES, toCsv, toJson, type CrmRecord } from "@/lib/crm";
import { addAudit, validateLead, validateRecord, validateReply, type Decision } from "@/lib/store";
import { DEFAULT_IMPACT, estimateImpact, parseNum, type Impact } from "@/lib/impact";
import { useStore } from "@/lib/use-store";
import { useAISettings } from "@/lib/ai-settings";
import { cn } from "@/lib/cn";
import { AIModePanel } from "./kit/ai-mode-panel";
import { Badge, Button, Card } from "./kit/ui";
import { CheckIcon, DownloadIcon, FormIcon, MailIcon, ScoreDial } from "./kit/icons";

const TABS = [["leads", "Leads"], ["export", "CRM export"], ["audit", "Audit log"], ["impact", "Impact example"]] as const;
type Tab = (typeof TABS)[number][0];
// Ranked from the same rules the app runs on every lead, so the hero never shows a number that no lead has.
const RANKED = LEADS.map((l) => ({ l, s: scoreLead(l, enrich(l)) })).sort((a, b) => b.s.total - a.s.total);
const TOP_ID = RANKED[0].l.id;
const field = "min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm";
const tierColor = (t: string) => (t === "Hot" ? "text-primary" : t === "Warm" ? "text-warm" : t === "Cold" ? "text-accent" : "text-muted-foreground");
const download = (name: string, type: string, body: string) => {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
};

export function LeadLens() {
  const ai = useAISettings();
  const [state, update] = useStore();
  const [tab, setTab] = useState<Tab>("leads");
  const [custom, setCustom] = useState<Lead[]>([]);
  const [selId, setSelId] = useState<string | null>(TOP_ID);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const booted = useRef(false);
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [records, setRecords] = useState<Record<string, CrmRecord>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gateErr, setGateErr] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: "", email: "", company: "", role: "", subject: "", body: "" });
  const [formErr, setFormErr] = useState<string | null>(null);
  const [imp, setImp] = useState<Record<keyof Impact, string>>(() => Object.fromEntries(Object.entries(DEFAULT_IMPACT).map(([k, v]) => [k, String(v)])) as Record<keyof Impact, string>);
  const abort = useRef<AbortController | null>(null);

  const leads = [...LEADS, ...custom];
  const sel = leads.find((l) => l.id === selId) ?? null;
  const run = sel ? runs[sel.id] : undefined;
  const dec: Decision | undefined = sel ? state.decisions[sel.id] : undefined;
  const live = ai.mode === "byok";

  const execute = async (l: Lead) => {
    setError(null);
    if (live && !ai.config) { setError("Enter your API key in the AI mode panel first, or switch to Demo mode."); return; }
    setBusy(true);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const r = await runAgent(l, live && ai.config ? liveDeps(ai.config, ctl.signal) : heuristicDeps, live ? "live" : "demo");
      setRuns((p) => ({ ...p, [l.id]: r })); setReplies((p) => ({ ...p, [l.id]: r.reply ?? "" })); setRecords((p) => ({ ...p, [l.id]: r.record }));
      update((s) => addAudit(s, l.id, "agent run", `${r.mode} · score ${r.score.total} · ${r.score.tier} · reply ${r.replySource}`));
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : "The live run failed.");
    } finally { setBusy(false); abort.current = null; }
  };
  const select = (l: Lead) => {
    setSelId(l.id); setError(null); if (!live && !runs[l.id]) void execute(l);
    // Below the two-column breakpoint the detail sits under the list: bring it into view.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
    }
  };
  // First paint of the demo: the top-ranked lead is already open so the score is visible without a click.
  useEffect(() => {
    if (booted.current) return; booted.current = true;
    const top = LEADS.find((l) => l.id === TOP_ID); if (top) queueMicrotask(() => void execute(top));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setGate = (id: string, k: string, msg: string | null) => setGateErr((p) => { const n = { ...p }; if (msg) n[`${id}:${k}`] = msg; else delete n[`${id}:${k}`]; return n; });
  const decideReply = (l: Lead, status: "approved" | "rejected") => {
    const text = replies[l.id] ?? "";
    const err = status === "approved" ? validateReply(text) : null;
    setGate(l.id, "reply", err); if (err) return;
    const at = new Date().toISOString();
    update((s) => addAudit({ ...s, decisions: { ...s.decisions, [l.id]: { ...s.decisions[l.id], reply: status, replyText: status === "approved" ? text : undefined, at } } }, l.id, `reply ${status}`, status === "approved" ? "human reviewer (demo: nothing is emailed)" : "human reviewer", at));
  };
  const decideCrm = (l: Lead, status: "approved" | "rejected") => {
    const rec = records[l.id];
    const err = status === "approved" ? validateRecord(rec) : null;
    setGate(l.id, "crm", err); if (err) return;
    const at = new Date().toISOString();
    update((s) => addAudit({ ...s, decisions: { ...s.decisions, [l.id]: { ...s.decisions[l.id], crm: status, record: status === "approved" ? rec : undefined, at } } }, l.id, `CRM record ${status}`, `human reviewer · ${rec.stage} · owner ${rec.owner}`, at));
  };
  const reopen = (l: Lead, which: "reply" | "crm") => update((s) => {
    const d = { ...s.decisions[l.id] };
    if (which === "reply") { delete d.reply; delete d.replyText; } else { delete d.crm; delete d.record; }
    return addAudit({ ...s, decisions: { ...s.decisions, [l.id]: d } }, l.id, `${which === "reply" ? "reply" : "CRM record"} reopened`, "human reviewer");
  });
  const patchRec = (id: string, p: Partial<CrmRecord>) => setRecords((r) => ({ ...r, [id]: { ...r[id], ...p } }));

  const addLead = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateLead(form);
    if (err) { setFormErr(err); return; }
    setFormErr(null);
    const l: Lead = { id: `C-${custom.length + 1}`, channel: "form", received: "2026-12-01 (you)", name: form.name.trim(), email: form.email.trim().toLowerCase(), company: form.company.trim().slice(0, 80), role: form.role.trim().slice(0, 60), subject: form.subject.trim().slice(0, 100) || "(no subject)", body: form.body.trim() };
    setCustom([...custom, l]); setForm({ name: "", email: "", company: "", role: "", subject: "", body: "" }); select(l);
  };

  const approved = Object.values(state.decisions).flatMap((d) => (d.crm === "approved" && d.record ? [d.record] : []));
  const inN = Object.fromEntries(Object.entries(imp).map(([k, v]) => [k, parseNum(v, 0, k.endsWith("Pct") ? 100 : 1e7)])) as Record<keyof Impact, number | null>;
  const iv = Object.values(inN).every((v) => v !== null) ? estimateImpact(inN as Impact) : null;

  return (
    <div className="space-y-6">
      <section className="hero grid items-center gap-8 rounded-md p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr]" aria-labelledby="hero-h">
        <div>
          <p className="num text-xs uppercase tracking-widest" style={{ color: "var(--signal)" }}>Sample data · {AGENCY}</p>
          <h1 id="hero-h" className="mt-3 text-5xl leading-[1.02] sm:text-6xl">Know which lead to call first, <em>and why.</em></h1>
          <p className="muted mt-4 max-w-md text-sm">An inbound inbox for a fictional agency. Each lead is scored on fit, intent and urgency with a reason for every point. A reply and a CRM record are drafted, and nothing is sent or written until a person approves it.</p>
        </div>
        <div>
          <p className="num muted text-[11px] uppercase tracking-widest">Today&apos;s queue · ranked by the same rules as below</p>
          <ol className="mt-3 space-y-2.5" aria-label="Ranked sample leads">
            {RANKED.slice(0, 5).map(({ l, s: sc }, i) => (
              <li key={l.id} className="grid grid-cols-[1.25rem_1fr_2.5rem] items-center gap-x-3">
                <span className="num muted text-xs">{i + 1}</span>
                <div className="min-w-0"><p className="truncate text-sm">{l.name}<span className="muted"> · {l.company || "no company"}</span></p>
                  <div className="mt-1 flex h-1.5 overflow-hidden rounded-sm" style={{ background: "var(--hero-line)" }} role="img" aria-label={`fit ${sc.fit.points}, intent ${sc.intent.points}, urgency ${sc.urgency.points}`}>
                    <i style={{ width: `${sc.fit.points}%`, background: "var(--signal)" }} /><i style={{ width: `${sc.intent.points}%`, background: "#6fb7c2" }} /><i style={{ width: `${sc.urgency.points}%`, background: "#dbe6ec" }} /></div></div>
                <span className="num text-right text-lg">{sc.total}</span>
              </li>
            ))}
          </ol>
          <p className="num muted mt-3 flex flex-wrap gap-x-4 text-[11px]"><span><b style={{ color: "var(--signal)" }}>■</b> fit</span><span><b style={{ color: "#6fb7c2" }}>■</b> intent</span><span><b style={{ color: "#dbe6ec" }}>■</b> urgency</span></p>
        </div>
      </section>

      {!state.onboarded && (
        <details className="rounded-md border border-primary/40 bg-card p-4" aria-label="Quick start">
          <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold">Try it in 30 seconds</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>Open a lead. The agent enriches (sample data), scores, drafts and prepares a record.</li>
            <li>Read the score reasons. Edit the reply or the CRM record if you want.</li>
            <li>Approve each one separately. Approved records appear in CRM export as CSV or JSON.</li>
          </ol>
          <Button className="mt-3" variant="outline" onClick={() => update((s) => ({ ...s, onboarded: true }))}>Got it</Button>
        </details>
      )}

      <details className="rounded-md border border-border bg-card px-4">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">AI mode: {live ? "your own key (live reply drafting)" : "demo (rules and templates, not an LLM)"}</summary>
        <div className="pb-4"><AIModePanel /></div>
      </details>

      <div role="tablist" aria-label="Sections" className="grid grid-cols-4 border-b border-border">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn("-mb-px min-h-11 border-b-2 px-1 py-2 text-center text-xs leading-tight sm:text-sm", tab === id ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:bg-muted")}>{label}</button>
        ))}
      </div>

      {tab === "leads" && (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <Card className="p-3">
              <h2 className="px-2 pb-2 text-base font-semibold">Inbound · {leads.length} leads</h2>
              <ul className="space-y-1">
                {leads.map((l) => {
                  const r = runs[l.id], d = state.decisions[l.id];
                  return (
                    <li key={l.id}>
                      <button onClick={() => select(l)} aria-current={selId === l.id} className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted", selId === l.id && "bg-muted shadow-[inset_3px_0_0_var(--primary)]")}>
                        <span className="min-w-0"><span className="num flex items-center gap-1 text-xs text-muted-foreground">{l.channel === "email" ? <MailIcon width={13} height={13} /> : <FormIcon width={13} height={13} />}{l.id} · {l.channel}</span><span className="block truncate">{l.name}</span><span className="block truncate text-xs text-muted-foreground">{l.subject}</span></span>
                        <span className="flex shrink-0 flex-col items-end gap-1">{r && <Badge className={tierColor(r.score.tier)}>{r.score.tier} {r.score.total}</Badge>}{d?.crm === "approved" && <Badge className="text-ok">in CRM</Badge>}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card className="p-0">
              <details className="group">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between px-5 py-2 font-display text-xl">Add your own lead<span aria-hidden className="num text-sm text-muted-foreground group-open:rotate-45">+</span></summary>
              <form onSubmit={addLead} className="space-y-3 px-5 pb-5" noValidate>
                <label className="block text-sm">Name<input className={cn(field, "mt-1")} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                <label className="block text-sm">Email<input className={cn(field, "mt-1")} type="email" maxLength={200} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@kestrelcloud.example" /></label>
                <label className="block text-sm">Role (optional)<input className={cn(field, "mt-1")} maxLength={60} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></label>
                <label className="block text-sm">Subject (optional)<input className={cn(field, "mt-1")} maxLength={100} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
                <label className="block text-sm">Message<textarea className={cn(field, "mt-1 min-h-24 py-2")} maxLength={2000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
                {formErr && <p role="alert" className="text-sm text-bad">{formErr}</p>}
                <Button type="submit" className="w-full">Score this lead</Button>
                <p className="text-xs text-muted-foreground">Enrichment only knows the sample domains (try the *.example addresses above). Text stays in this tab unless you use live mode, where the message is sent to your chosen provider.</p>
              </form>
              </details>
            </Card>
          </div>

          <div ref={detailRef} className="scroll-mt-4 space-y-4" aria-live="polite">
            {!sel && <Card><p className="text-sm text-muted-foreground">Pick a lead to see the score, the agent trace and the drafts waiting for approval.</p></Card>}
            {sel && busy && <Card><p role="status" className="text-sm">Drafting the reply with your model…</p><Button className="mt-2" variant="outline" onClick={() => abort.current?.abort()}>Cancel</Button></Card>}
            {sel && error && <Card className="border-bad/50"><p role="alert" className="text-sm text-bad">{error}</p><Button className="mt-2" variant="outline" onClick={() => void execute(sel)}>Retry</Button></Card>}
            {sel && live && (!run || run.mode !== "live") && !busy && !error && <Card><p className="text-sm">Live mode: this sends the lead text to your chosen provider to draft the reply. Scoring stays rule-based.</p><Button className="mt-2" onClick={() => void execute(sel)}>Run with my model</Button></Card>}
            {sel && run && (
              <>
                <Card className="rise">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{sel.name}{sel.role ? `, ${sel.role}` : ""}</h2><span className="num text-xs text-muted-foreground">{sel.received}</span></div>
                  <p className="num mt-1 text-xs text-muted-foreground">{sel.email}{sel.company ? ` · ${sel.company}` : ""}</p>
                  <p className="mt-3 text-sm font-medium">{sel.subject}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{sel.body}</p>
                </Card>
                <ScoreCard run={run} />
                <Card>
                  <h2 className="text-base font-semibold">Agent steps</h2>
                  <ol aria-label="Agent steps" className="mt-3 space-y-2">
                    {run.steps.map((s) => (
                      <li key={s.n} className="rounded-md bg-muted p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2"><span className="num text-xs text-muted-foreground">{s.n}</span><span className="num font-medium">{s.tool}</span><Badge className="bg-background">{s.source === "sample-data" ? "sample data, no web lookup" : s.source === "llm" ? "your LLM" : s.source === "heuristic" ? "template, not an LLM" : "rules"}</Badge></div>
                        <p className="mt-1 text-xs text-muted-foreground">in: {s.input}</p><p className="mt-0.5">{s.output}</p>
                      </li>
                    ))}
                  </ol>
                </Card>
                <Card className="space-y-3 border-primary/30">
                  <h2 className="text-base font-semibold">Reply: needs your approval</h2>
                  {run.reply === null ? <p className="text-sm text-muted-foreground">No reply drafted: this one is not a sales lead.</p> : dec?.reply ? (
                    <div className="flex flex-wrap items-center gap-3"><Badge className={dec.reply === "approved" ? "text-ok" : "text-bad"}>{dec.reply}</Badge><p className="text-sm text-muted-foreground">{dec.reply === "approved" ? "Marked as sent in the audit log. This demo has no email sending." : "Rejected. Nothing sent."}</p><Button variant="outline" onClick={() => reopen(sel, "reply")}>Reopen</Button></div>
                  ) : (
                    <>
                      <label className="block text-sm">Draft reply (editable)<textarea className={cn(field, "mt-1 min-h-44 py-2 text-sm")} maxLength={2000} value={replies[sel.id] ?? ""} onChange={(e) => setReplies((p) => ({ ...p, [sel.id]: e.target.value }))} /></label>
                      {gateErr[`${sel.id}:reply`] && <p role="alert" className="text-sm text-bad">{gateErr[`${sel.id}:reply`]}</p>}
                      <div className="flex flex-wrap gap-2"><Button onClick={() => decideReply(sel, "approved")}><CheckIcon />Approve reply</Button><Button variant="outline" onClick={() => decideReply(sel, "rejected")}>Reject</Button></div>
                    </>
                  )}
                </Card>
                <Card className="space-y-3 border-primary/30">
                  <h2 className="text-base font-semibold">CRM record: needs your approval</h2>
                  {dec?.crm ? (
                    <div className="flex flex-wrap items-center gap-3"><Badge className={dec.crm === "approved" ? "text-ok" : "text-bad"}>{dec.crm}</Badge><p className="text-sm text-muted-foreground">{dec.crm === "approved" ? "Added to the CRM export below." : "Rejected. Nothing written."}</p><Button variant="outline" onClick={() => reopen(sel, "crm")}>Reopen</Button></div>
                  ) : records[sel.id] && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-sm">Stage<select className={cn(field, "mt-1")} value={records[sel.id].stage} onChange={(e) => patchRec(sel.id, { stage: e.target.value })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label>
                        <label className="block text-sm">Owner<select className={cn(field, "mt-1")} value={records[sel.id].owner} onChange={(e) => patchRec(sel.id, { owner: e.target.value })}>{OWNERS.map((s) => <option key={s}>{s}</option>)}</select></label>
                      </div>
                      <label className="block text-sm">Next step<input className={cn(field, "mt-1")} maxLength={200} value={records[sel.id].nextStep} onChange={(e) => patchRec(sel.id, { nextStep: e.target.value })} /></label>
                      <label className="block text-sm">Notes<textarea className={cn(field, "mt-1 min-h-20 py-2")} maxLength={300} value={records[sel.id].notes} onChange={(e) => patchRec(sel.id, { notes: e.target.value })} /></label>
                      {gateErr[`${sel.id}:crm`] && <p role="alert" className="text-sm text-bad">{gateErr[`${sel.id}:crm`]}</p>}
                      <div className="flex flex-wrap gap-2"><Button onClick={() => decideCrm(sel, "approved")}><CheckIcon />Approve CRM record</Button><Button variant="outline" onClick={() => decideCrm(sel, "rejected")}>Reject</Button></div>
                    </>
                  )}
                </Card>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "export" && (
        <Card>
          <h2 className="text-lg font-semibold">CRM export</h2>
          <p className="mt-1 text-sm text-muted-foreground">Only records a person approved. This is a CRM-style file layout, not a live integration with any CRM.</p>
          {approved.length === 0 ? <p className="mt-4 rounded-md bg-muted p-4 text-sm">Nothing approved yet. Approve a CRM record on the Leads tab and it appears here.</p> : (
            <>
              <pre tabIndex={0} aria-label="CSV preview" className="num mt-4 max-h-72 overflow-auto rounded-md bg-muted p-3 text-xs">{toCsv(approved)}</pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => { download("leadlens-crm.csv", "text/csv", toCsv(approved)); update((s) => addAudit(s, "export", "exported CSV", `${approved.length} record(s)`)); }}><DownloadIcon />Download CSV ({approved.length})</Button>
                <Button variant="outline" onClick={() => { download("leadlens-crm.json", "application/json", toJson(approved)); update((s) => addAudit(s, "export", "exported JSON", `${approved.length} record(s)`)); }}><DownloadIcon />Download JSON</Button>
              </div>
            </>
          )}
        </Card>
      )}

      {tab === "audit" && (
        <Card>
          <h2 className="text-lg font-semibold">Audit log</h2>
          <p className="mt-1 text-sm text-muted-foreground">Stored in this browser only (localStorage). Last 500 events.</p>
          {state.audit.length === 0 ? <p className="mt-4 rounded-md bg-muted p-4 text-sm">No events yet. Open a lead to start.</p> : (
            <div tabIndex={0} role="region" aria-label="Audit log table" className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Time (UTC)</th><th className="pr-3">Ref</th><th className="pr-3">Event</th><th>Detail</th></tr></thead>
                <tbody>{[...state.audit].reverse().map((a) => <tr key={a.id} className="border-t border-border align-top"><td className="num whitespace-nowrap py-2 pr-3 text-xs">{a.at.slice(0, 19).replace("T", " ")}</td><td className="num pr-3 text-xs">{a.ref}</td><td className="pr-3">{a.event}</td><td className="min-w-48 text-muted-foreground">{a.detail}</td></tr>)}</tbody></table>
            </div>
          )}
          <Button className="mt-3" variant="outline" onClick={() => update(() => ({ v: 1, decisions: {}, audit: [], onboarded: true }))}>Reset demo data</Button>
        </Card>
      )}

      {tab === "impact" && (
        <Card>
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">Response time and revenue</h2><Badge className="text-warm">EXAMPLE, not a measurement</Badge></div>
          <p className="mt-1 text-sm text-muted-foreground">Illustrative arithmetic for a made-up month. The reply-speed lift is a guess you can change, not a research figure. No real client or result is behind these numbers.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {([["leads", "Inbound leads per month"], ["realPct", "Real leads (%)"], ["winPct", "Current win rate (%)"], ["liftPct", "Assumed relative lift from faster replies (%)"], ["deal", "Average deal (US$)"], ["manualMin", "Manual triage minutes per lead"], ["assistedMin", "Assisted minutes per lead"]] as [keyof Impact, string][]).map(([k, l]) => (
              <label key={k} className="block text-sm">{l}<input inputMode="decimal" className={cn(field, "mt-1 num")} aria-invalid={inN[k] === null} value={imp[k]} onChange={(e) => setImp({ ...imp, [k]: e.target.value })} /></label>
            ))}
          </div>
          {iv ? (
            <dl className="mt-5 grid gap-3 sm:grid-cols-4">
              {[["Real leads", String(iv.real)], ["Triage hours saved", `${iv.hoursSaved.toFixed(0)} h`], ["Extra deals (example)", iv.extraDeals.toFixed(2)], ["Revenue (example)", `US$${Math.round(iv.revenue).toLocaleString("en-US")}`]].map(([k, v]) => (
                <div key={k} className="rounded-md bg-muted p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="num text-xl font-medium">{v}</dd></div>
              ))}
            </dl>
          ) : <p role="alert" className="mt-4 text-sm text-bad">Enter numbers only (0 or more; percentages 0 to 100).</p>}
        </Card>
      )}
    </div>
  );
}

function ScoreCard({ run }: { run: Run }) {
  const s = run.score;
  const parts = [["Fit", s.fit], ["Intent", s.intent], ["Urgency", s.urgency]] as const;
  return (
    <Card className="rise">
      <div className="grid gap-5 md:grid-cols-[9.5rem_1fr]">
        <div className="text-center">
          <h2 className="mb-2 flex items-center justify-center gap-2">Score <Badge className={tierColor(s.tier)}>{s.tier}</Badge></h2>
          <ScoreDial total={s.total} label={`Score ${s.total} out of 100`} />
        </div>
        <div>
          {s.disqualified && <p className="mb-3 rounded-md bg-muted p-3 text-sm">{s.disqualified}</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            {parts.map(([name, p]) => (
              <div key={name}>
                <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{name}</span><span className="num text-xs">{p.points}/{p.max}</span></div>
                <div role="img" aria-label={`${name} ${p.points} out of ${p.max}`} className="mt-1 h-2 overflow-hidden rounded-sm bg-muted"><div className="meter h-full rounded-sm bg-primary" style={{ width: `${p.max ? (p.points / p.max) * 100 : 0}%` }} /></div>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{p.items.length ? p.items.map((i) => <li key={i.label}><span className="num text-foreground">{i.points >= 0 ? "+" : ""}{i.points}</span> {i.reason}</li>) : <li>No points: nothing in the message matched.</li>}</ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Enrichment is sample data keyed on the email domain. Nothing is fetched from the web.</p>
    </Card>
  );
}
