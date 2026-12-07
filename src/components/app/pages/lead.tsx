"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Badge, Button, Card, Dialog, Empty, ErrorBox, Field, inputCls } from "@/components/kit/ui";
import { CheckIcon, FormIcon, Icon, MailIcon, ScoreDial } from "@/components/kit/icons";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { useToast } from "@/components/kit/toast";
import { applyRun, decideCrm, decideReply, editMessage, handWritten, isFrozen, liveRun, regenerate, reopen, saveDraft, saveRecord, setArchived, toggleStar } from "@/lib/actions";
import { useAISettings } from "@/lib/ai-settings";
import { CAL, type Run } from "@/lib/agent";
import { SAMPLE_LINK } from "@/lib/data";
import { fmtWhen } from "@/lib/when";
import { STAGES, toJson } from "@/lib/crm";
import { allowed, markStep, validateReply, type LeadRec } from "@/lib/db";
import { download } from "@/lib/exporter";
import { liveDeps } from "@/lib/live";
import { confidenceOf, evidenceSegments } from "@/lib/score";
import { encodeShare, summaryOf } from "@/lib/share";
import { PARTS, RoleNote, Segments, SlaBadge, StatusBadge, TierBadge } from "../parts";
import { useAct, useWorkspace } from "../workspace";
import { owners } from "./queue";

export function LeadPage() {
  const { s } = useWorkspace();
  const id = useSearchParams().get("id") ?? "";
  const l = Object.hasOwn(s.leads, id) ? s.leads[id] : null;
  if (!l) return <Empty title="Lead not found" body="It may belong to another browser, or the demo data was reset." action={<Link href="/app/queue/" className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm">Back to the queue</Link>} />;
  return <Detail key={l.id} l={l} />;
}

/** Wide screens: a card's approve buttons stay on screen while any of the card is visible. */
const STUCK = "xl:sticky xl:bottom-0 xl:z-10 xl:-mx-5 xl:border-t xl:border-border xl:bg-card xl:px-5 xl:py-3";

export function Marked({ text, quotes }: { text: string; quotes: string[] }) {
  return <>{evidenceSegments(text, quotes).map((x, i) => (x.hit ? <mark key={i} className="evidence">{x.text}</mark> : <span key={i}>{x.text}</span>))}</>;
}

function Detail({ l }: { l: LeadRec }) {
  const { s, update } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const edit = allowed(s, "edit"), decide = allowed(s, "decide");
  const run = l.run, sc = run.score;
  const conf = confidenceOf(run.enrichment, sc);
  const quotes = [...sc.fit.items, ...sc.intent.items, ...sc.urgency.items].flatMap((i) => (i.quote ? [i.quote] : []));
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState({ subject: l.subject, body: l.body });
  const index = s.order.indexOf(l.id);
  const [menu, setMenu] = useState(false);
  const replyOpen = run.reply !== null && !l.reply;
  const pinned = replyOpen ? "reply" : !l.crm ? "crm" : null;
  useEffect(() => { if (!s.onboarding.steps.open) update((x) => markStep(x, "open")); }, [s.onboarding.steps.open, update]);

  const share = async () => {
    const url = `${window.location.origin}/share/?d=${encodeShare(summaryOf(l))}`;
    try { await navigator.clipboard.writeText(url); toast("Share link copied. It holds the score summary, not the message or email."); }
    catch { window.prompt("Copy this share link", url); }
  };
  const btnLink = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-3 text-sm hover:bg-muted";
  const tool = "!rounded-none !border-0 !min-w-11 !px-3";

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href="/app/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><Icon name="chevron" size={14} className="rotate-180" /><span className="max-sm:sr-only">Ranked queue</span><span className="num text-xs"><span className="max-sm:hidden">/ </span>{l.id}</span></Link>
        <div className="flex items-center gap-2">
          {s.order.length > 1 && <div className="flex divide-x divide-border overflow-hidden rounded-lg border border-border bg-card">
            {index > 0 && <Link className={btnLink} href={`/app/lead/?id=${s.order[index - 1]}`}><Icon name="chevron" size={16} className="rotate-180" /><span className="max-sm:sr-only">Previous</span></Link>}
            {index < s.order.length - 1 && <Link className={btnLink} href={`/app/lead/?id=${s.order[index + 1]}`}><span className="max-sm:sr-only">Next</span><Icon name="chevron" size={16} /></Link>}
          </div>}
          <div className="relative" onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
            <Button variant="outline" className="sm:!hidden" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="menu" size={16} />Actions</Button>
            <div role="group" aria-label="Lead actions" onClick={() => setMenu(false)} className={`${menu ? "grid" : "hidden"} absolute right-0 top-full z-40 mt-1 w-48 gap-px overflow-hidden rounded-lg border border-border bg-border shadow-xl sm:static sm:mt-0 sm:flex sm:w-auto sm:shadow-none [&>button]:!justify-start [&>button]:!bg-card sm:[&>button]:!justify-center`}>
              <Button variant="ghost" className={tool} title="Star" disabled={!edit} aria-pressed={l.starred} onClick={() => act((x) => toggleStar(x, l.id))}><Icon name="star" size={16} fill={l.starred ? "currentColor" : "none"} /><span>{l.starred ? "Starred" : "Star"}</span></Button>
              <Button variant="ghost" className={tool} title="Share" onClick={() => void share()}><Icon name="link" size={16} /><span>Share</span></Button>
              <Button variant="ghost" className={tool} title="Print / PDF" onClick={() => window.print()}><Icon name="download" size={16} /><span>Print / PDF</span></Button>
              <Button variant="ghost" className={tool} title={l.archived ? "Restore" : "Archive"} disabled={!edit} onClick={() => act((x) => setArchived(x, [l.id], !l.archived), l.archived ? "Restored" : "Archived", true)}><Icon name={l.archived ? "refresh" : "inbox"} size={16} /><span>{l.archived ? "Restore" : "Archive"}</span></Button>
            </div>
          </div>
        </div>
      </div>
      <p className="print-only num text-xs">LeadLens AI portfolio demo · SAMPLE data · reply status: {run.reply === null ? "not needed" : l.reply?.status ?? "NOT APPROVED"} · CRM record status: {l.crm?.status ?? "NOT APPROVED"} · replies are {run.replySource === "llm" ? "drafted by your own model" : "fixed templates, not an LLM"}</p>
      <div className="min-w-0">
        <h1 className="break-words text-3xl sm:text-4xl">{l.name}</h1>
        <p className="num mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground [overflow-wrap:anywhere]">{[l.role, l.company, l.email].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</p>
        <div className="mt-2 flex flex-wrap gap-1.5"><TierBadge tier={sc.tier} total={sc.total} /><StatusBadge l={l} /><SlaBadge l={l} />{l.custom && <Badge>added by you</Badge>}</div>
      </div>
      <RoleNote need="edit" />

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Card className="rise rail !border-border !bg-sidebar shadow-lg sm:p-6">
            <div className="grid grid-cols-[6rem_1fr] items-center gap-4 sm:grid-cols-[9.5rem_1fr]">
              <ScoreDial total={sc.total} label={`Score ${sc.total} out of 100`} />
              <div>
                <h2 className="flex flex-wrap items-center gap-2">Why {sc.total} <TierBadge tier={sc.tier} /></h2>
                <p className="mt-2 text-sm">Confidence: <strong>{conf.level}</strong>. <span className="text-muted-foreground">{conf.why}</span></p>
                {sc.disqualified && <p className="mt-2 rounded-md bg-muted p-3 text-sm">{sc.disqualified}</p>}
              </div>
            </div>
            <div className="mt-4 space-y-5 border-t border-border pt-4 sm:mt-5 sm:pt-5">
              {([["Fit", sc.fit], ["Intent", sc.intent], ["Urgency", sc.urgency]] as const).map(([name, p], n) => (
                <section key={name}>
                  <div className="flex items-baseline justify-between text-sm"><h3 className="!font-sans font-semibold">{name}</h3><span className="num text-xs"><span className="text-base" style={{ color: PARTS[n][1] }}>{p.points}</span>/{p.max}</span></div>
                  <Segments name={name} points={p.points} max={p.max} color={PARTS[n][1]} />
                  <ul className="mt-2.5 space-y-1.5 text-sm text-muted-foreground">{p.items.length ? p.items.map((i) => <li key={i.label} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-2 break-words"><span className="num rounded-sm bg-muted px-1 text-center text-xs leading-5 text-foreground">{i.points >= 0 ? "+" : ""}{i.points}</span><span className="min-w-0">{i.reason}{i.quote && <> <span className="num text-xs">Source: &ldquo;{i.quote}&rdquo;</span></>}</span></li>) : <li>No points: nothing matched.</li>}</ul>
                </section>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Company facts come from a built-in sample table keyed on the email domain. Nothing is looked up on the web.</p>
          </Card>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2">{l.channel === "email" ? <MailIcon /> : <FormIcon />}Message</h2><span className="num text-xs text-muted-foreground">{fmtWhen(l.received)} UTC</span></div>
            {editing ? (
              <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (act((x) => editMessage(x, l.id, msg.subject, msg.body), "Re-scored")) setEditing(false); }}>
                <Field label="Subject"><input className={inputCls} maxLength={100} value={msg.subject} onChange={(e) => setMsg({ ...msg, subject: e.target.value })} /></Field>
                <Field label="Message"><textarea className={`${inputCls} min-h-32`} maxLength={2000} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} /></Field>
                <div className="flex gap-2"><Button type="submit">Save and re-score</Button><Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
              </form>
            ) : (
              <>
                <p className="mt-3 break-words text-sm font-medium"><Marked text={l.subject} quotes={quotes} /></p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm"><Marked text={l.body} quotes={quotes} /></p>
                {l.budget && <p className="num mt-2 text-xs text-muted-foreground">Budget field: {l.budget}</p>}
                <p className="mt-3 text-xs text-muted-foreground">Highlighted text is what the rules matched.</p>
                <Button size="sm" variant="outline" className="no-print mt-2" disabled={!edit || isFrozen(l)} onClick={() => { setMsg({ subject: l.subject, body: l.body }); setEditing(true); }}><Icon name="edit" size={14} />Edit and re-score</Button>
                {isFrozen(l) && <p className="mt-1 text-xs text-muted-foreground">Reopen the decisions to edit or re-score.</p>}
              </>
            )}
          </Card>
          <Card>
            <h2>Run trace</h2>
            <ol aria-label="Agent steps" className="mt-3 space-y-2">
              {run.steps.map((x) => (
                <li key={x.n} className="rounded-md bg-muted p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><span className="num text-xs">{x.n}</span><span className="num font-medium">{x.tool}</span><Badge className="!bg-card !text-foreground">{x.source === "sample-data" ? "sample data" : x.source === "llm" ? "your LLM" : x.source === "heuristic" ? "template, not an LLM" : "rules"}</Badge></div>
                  <p className="mt-1 break-words text-xs">in: {x.input}</p><p className="mt-0.5 break-words">{x.output}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          <div id="reply" className="scroll-mt-20"><ReplyCard l={l} edit={edit} decide={decide} /></div>
          <div id="crm" className="scroll-mt-20"><CrmCard l={l} edit={edit} decide={decide} /></div>
          <details className="no-print rounded-xl border border-border bg-card px-5">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Draft with your own model (optional)</summary>
            <div className="space-y-3 pb-5"><AIModePanel /><LiveRun l={l} edit={edit} /></div>
          </details>
        </div>
      </div>
      {pinned && decide && (
        <div data-pinned role="group" aria-label="Pinned approval" className="no-print fixed inset-x-0 bottom-[57px] z-30 !m-0 flex justify-end gap-2 border-t border-border bg-card p-2 lg:bottom-0 lg:px-6 xl:hidden">
          <a href={`#${pinned}`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted">{pinned === "reply" ? "Read draft" : "Check record"}</a>
          {pinned === "reply"
            ? <Button className="flex-1 lg:max-w-xs" onClick={() => act((x) => decideReply(x, l.id, "approved"), "Reply approved. Demo: nothing is emailed.")}><CheckIcon />Approve reply</Button>
            : <Button className="flex-1 lg:max-w-xs" onClick={() => act((x) => decideCrm(x, l.id, "approved"), "CRM record approved. Find it in History.")}><CheckIcon />Approve CRM record</Button>}
        </div>
      )}
      {pinned && decide && <div aria-hidden className="h-14 xl:hidden" />}
    </div>
  );
}

function ReplaceDialog({ open, onKeep, onReplace }: { open: boolean; onKeep: () => void; onReplace: () => void }) {
  return (
    <Dialog open={open} onClose={onKeep} title="Replace your edited reply?">
      <p className="text-sm">A new draft will take the place of the text you wrote. You can undo it right afterwards.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={onKeep}>Keep my reply</Button><Button onClick={onReplace}>Replace</Button></div>
    </Dialog>
  );
}

export function ReplyCard({ l, edit, decide }: { l: LeadRec; edit: boolean; decide: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; setTyped(null); };
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  /** Paced reveal of text that already exists. Labelled as such: nothing is being generated by a model. */
  const reveal = (n: number) => {
    stop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let at = 0; setTyped(0);
    timer.current = setInterval(() => { at += 12; if (at >= n) stop(); else setTyped(at); }, 24);
  };
  const [asking, setAsking] = useState(false);
  const replace = () => { setAsking(false); setErr(null); const next = regenerate(s, l.id); if (act((x) => regenerate(x, l.id), "Reply regenerated", true)) reveal(next.s.leads[l.id]?.draft.length ?? 0); };
  const regen = () => (handWritten(s, l) ? setAsking(true) : replace());
  const status = l.reply?.status;
  const approve = () => { const e = validateReply(l.draft); setErr(e); if (!e) act((x) => decideReply(x, l.id, "approved"), "Reply approved. Demo: nothing is emailed."); };
  return (
    <Card className="space-y-3 border-primary/40">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2>{status ? `Reply ${status}` : "Reply: needs your approval"}</h2>{l.run.reply !== null && <Badge>{l.run.replySource === "llm" ? "your model" : "template, not an LLM"}</Badge>}</div>
      {l.run.reply === null ? <p className="text-sm text-muted-foreground">No reply drafted: the rules read this as not a sales lead.</p> : status ? (
        <>
          <p className="flex flex-wrap items-center gap-2 text-sm"><Badge tone={status === "approved" ? "ok" : "bad"}>{status}</Badge>by {l.reply!.by}, {fmtWhen(l.reply!.at)} UTC. {status === "approved" ? "This demo has no email sending." : "Nothing sent."}</p>
          {/* Short on wide screens, so the CRM record and its approve button come into view. */}
          <p tabIndex={0} role="group" aria-label="Reply text" className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-sm xl:max-h-32 xl:overflow-y-auto print:!max-h-none">{l.reply!.text}</p>
          <Button variant="outline" className="no-print" disabled={!decide} onClick={() => act((x) => reopen(x, l.id, "reply"), "Reply reopened")}>Reopen reply</Button>
        </>
      ) : (
        <>
          {typed !== null ? (
            <><p className="caret min-h-44 whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 text-sm">{l.draft.slice(0, typed)}</p><Button size="sm" variant="ghost" onClick={stop}>Show all</Button></>
          ) : (
            <label className="no-print block text-sm">Draft reply (editable)<textarea className={`${inputCls} grow-field mt-1 min-h-52 leading-relaxed`} maxLength={2000} readOnly={!edit} value={l.draft} onChange={(e) => { setErr(null); act((x) => saveDraft(x, l.id, e.target.value)); }} /></label>
          )}
          <p className="print-only whitespace-pre-wrap text-sm">DRAFT, NOT APPROVED:{"\n"}{l.draft}</p>
          {l.draft.includes(CAL) && <p className="text-xs text-muted-foreground">Replace {CAL} before approving, or <Link href="/app/settings/" className="underline">set a scheduling link in Settings</Link>.</p>}
          {l.draft.includes(SAMPLE_LINK) && <p className="text-xs text-muted-foreground">The booking link is a sample on the reserved .example domain: it opens no real calendar. <Link href="/app/settings/" className="underline">Change it in Settings</Link>.</p>}
          {err && <p role="alert" className="text-sm text-bad">{err}</p>}
          <div data-actions className={`no-print flex flex-wrap gap-2 ${STUCK}`}>
            <Button disabled={!decide} onClick={approve}><CheckIcon />Approve reply</Button>
            <Button variant="outline" disabled={!decide} onClick={() => { setErr(null); act((x) => decideReply(x, l.id, "rejected"), "Reply rejected", true); }}>Reject reply</Button>
            <Button variant="ghost" disabled={!edit || !!l.crm} onClick={regen}><Icon name="refresh" size={16} />Regenerate</Button>
          </div>
          <ReplaceDialog open={asking} onKeep={() => setAsking(false)} onReplace={replace} />
        </>
      )}
    </Card>
  );
}

function CrmCard({ l, edit, decide }: { l: LeadRec; edit: boolean; decide: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const r = l.record;
  const set = (p: Parameters<typeof saveRecord>[2]) => act((x) => saveRecord(x, l.id, p));
  return (
    <Card className="space-y-3 border-primary/40">
      <h2>CRM record: needs your approval</h2>
      {l.crm ? (
        <>
          <p className="flex flex-wrap items-center gap-2 text-sm"><Badge tone={l.crm.status === "approved" ? "ok" : "bad"}>{l.crm.status}</Badge>by {l.crm.by}, {fmtWhen(l.crm.at)} UTC</p>
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">{[["Stage", r.stage], ["Owner", r.owner], ["Next step", r.nextStep], ["Notes", r.notes]].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
          <div className="no-print flex flex-wrap gap-2">
            {l.crm.status === "approved" && <Button variant="outline" onClick={() => download(`leadlens-${l.id}.json`, "application/json", toJson([r]))}>Download JSON</Button>}
            <Button variant="outline" disabled={!decide} onClick={() => act((x) => reopen(x, l.id, "crm"), "Record reopened")}>Reopen record</Button>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Stage"><select className={inputCls} disabled={!edit} value={r.stage} onChange={(e) => set({ stage: e.target.value })}>{STAGES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Owner"><select className={inputCls} disabled={!edit} value={l.owner} onChange={(e) => set({ owner: e.target.value })}>{Array.from(new Set([...owners(s.members), l.owner])).map((x) => <option key={x}>{x}</option>)}</select></Field>
          </div>
          <Field label="Next step"><textarea className={`${inputCls} grow-field resize-none`} rows={2} readOnly={!edit} maxLength={200} value={r.nextStep} onChange={(e) => set({ nextStep: e.target.value.replace(/\n/g, " ") })} /></Field>
          <Field label="Notes"><textarea className={`${inputCls} min-h-20`} readOnly={!edit} maxLength={300} value={r.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
          <div data-actions className={`no-print flex flex-wrap gap-2 ${STUCK}`}>
            <Button disabled={!decide} onClick={() => act((x) => decideCrm(x, l.id, "approved"), "CRM record approved. Find it in History.")}><CheckIcon />Approve CRM record</Button>
            <Button variant="outline" disabled={!decide} onClick={() => act((x) => decideCrm(x, l.id, "rejected"), "CRM record rejected", true)}>Reject record</Button>
          </div>
        </>
      )}
    </Card>
  );
}

function LiveRun({ l, edit }: { l: LeadRec; edit: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const ai = useAISettings();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  // The answer arrives later, so it is checked against the lead as it is then, not as it was when the run started.
  const latest = useRef({ act, s, l });
  useEffect(() => { latest.current = { act, s, l }; }, [act, s, l]);
  const [ask, setAsk] = useState<{ run: Run | null; draft: string } | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  if (ai.mode !== "byok") return null;
  const apply = (run: Run, agreed?: string) => latest.current.act((x) => applyRun(x, l.id, run, agreed), "Draft from your model is ready for review", true);
  /** `agreed` is the hand-written draft the user already said may be replaced. */
  const go = async (agreed?: string) => {
    if (!ai.config) { setErr("Enter your API key first."); return; }
    setErr(null); setBusy(true);
    const c = new AbortController(); ctl.current = c;
    const sent = l;
    try {
      const run = await liveRun(s, l.id, liveDeps(ai.config, c.signal));
      if (c.signal.aborted) return;
      const now = latest.current;
      if (now.l.subject !== sent.subject || now.l.body !== sent.body) setErr("The message changed while the model was drafting. Nothing changed. Run it again.");
      else if (!isFrozen(now.l) && handWritten(now.s, now.l) && now.l.draft !== agreed) setAsk({ run, draft: now.l.draft });
      else apply(run, agreed);
    } catch (e) { if (!c.signal.aborted) setErr(e instanceof Error ? e.message : "The live run failed."); }
    finally { setBusy(false); }
  };
  /** Asks before sending when there is already hand-written text to lose. */
  const start = () => (ai.config && handWritten(s, l) ? setAsk({ run: null, draft: l.draft }) : void go());
  const replace = () => { const p = ask!; setAsk(null); if (p.run) apply(p.run, p.draft); else void go(p.draft); };
  return (
    <div className="space-y-2">
      <p className="text-sm">This sends the lead&apos;s name, company, subject and message to the provider you picked. Scoring stays rule-based.</p>
      {err && <ErrorBox onRetry={start}>{err}</ErrorBox>}
      {busy ? <div className="flex items-center gap-2"><p role="status" className="text-sm">Drafting with your model</p><Button variant="outline" onClick={() => { ctl.current?.abort(); setBusy(false); }}>Cancel</Button></div>
        : <Button disabled={!edit || isFrozen(l) || l.run.reply === null} onClick={start}>Run with my model</Button>}
      {/* Outside the collapsible panel: a modal inside a closed panel is invisible and still blocks the page. */}
      {createPortal(<ReplaceDialog open={!!ask} onKeep={() => setAsk(null)} onReplace={replace} />, document.body)}
    </div>
  );
}
