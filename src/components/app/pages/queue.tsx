"use client";
import { fmtWhen } from "@/lib/when";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ScoreDial } from "@/components/kit/icons";
import { Badge, Button, Dialog, Empty, Field, inputCls } from "@/components/kit/ui";
import { DownloadIcon, FormIcon, MailIcon } from "@/components/kit/icons";
import { Icon } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { addLead, assign, setArchived, toggleStar, type NewLead } from "@/lib/actions";
import { addAudit, allowed, type LeadRec } from "@/lib/db";
import { download, queueCsv } from "@/lib/exporter";
import { defaultFilters, filterLeads, statusOf, type Filters } from "@/lib/queue";
import { BarKey, PARTS, RoleNote, ScoreBar, Segments, SlaBadge, StatusBadge, TierBadge } from "../parts";
import { confidenceOf } from "@/lib/score";
import { Marked, ReplyCard } from "./lead";
import { useAct, useWorkspace } from "../workspace";

export const owners = (names: { name: string; role: string }[]) => ["Unassigned", ...names.filter((m) => m.role !== "viewer").map((m) => m.name)];
const SELECTS: [keyof Filters, string, string[]][] = [
  ["status", "Status", ["Open", "New", "In review", "Done", "Archived", "All"]],
  ["tier", "Tier", ["All", "Hot", "Warm", "Cold", "Not a lead"]],
  ["channel", "Channel", ["All", "form", "email"]],
];
const SORTS: [Filters["sort"], string][] = [["score", "Highest score"], ["due", "Reply due first"], ["newest", "Newest"]];

export function QueuePage() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const [f, setF] = useState<Filters>(defaultFilters);
  const [picked, setPicked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const edit = allowed(s, "edit");
  const base = defaultFilters();
  const changed = ([...SELECTS.map(([k]) => k), "owner", "sort"] as (keyof Filters)[]).filter((k) => f[k] !== base[k]).length;
  const selectCls = "block text-xs text-muted-foreground";
  const rows = filterLeads(s, f);
  const [chosen, setChosen] = useState<string | null>(null);
  const current = rows.find((r) => r.id === chosen) ?? rows[0] ?? null;
  const pressed = useRef(false);
  // Bulk actions only ever touch rows that are both ticked and visible under the current filters.
  const sel = picked.filter((id) => rows.some((r) => r.id === id));
  const open = adding || params.get("new") === "1";
  const close = () => { setAdding(false); if (params.get("new")) router.replace("/app/queue/"); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName ?? "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); return; }
      if (e.key !== "j" && e.key !== "k") return;
      const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("a[data-lead]") ?? []);
      if (!links.length) return;
      const at = links.indexOf(document.activeElement as HTMLAnchorElement);
      links[Math.max(0, Math.min(links.length - 1, at < 0 ? 0 : at + (e.key === "j" ? 1 : -1)))].focus();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const exportRows = () => {
    const out = sel.length ? rows.filter((r) => sel.includes(r.id)) : rows;
    download("leadlens-queue.csv", "text/csv", queueCsv(out));
    update((x) => addAudit(x, "export", "exported queue CSV", `${out.length} lead(s)`));
    toast(`Exported ${out.length} lead(s)`);
  };
  const allOn = rows.length > 0 && sel.length === rows.length;

  const small = "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm hover:bg-muted disabled:opacity-50";

  return (
    <div className="split">
      <section aria-label="Ranked queue" className="rail bg-sidebar pb-4 lg:border-r lg:border-border">
        <div className="space-y-3 px-3 pt-4 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-3xl">Lead queue</h1>
            <div className="flex items-center gap-2"><Guide /><Button onClick={() => setAdding(true)} disabled={!edit}><Icon name="plus" size={16} />Add lead</Button></div>
          </div>
          <RoleNote need="edit" />
          <div className="flex gap-2">
            <label className="min-w-0 flex-1"><span className="sr-only">Search</span><input ref={search} className={inputCls} type="search" placeholder="Search name, company, message" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></label>
            <button className={small} aria-expanded={more} aria-label={`Filters and sort${changed ? ` (${changed} changed)` : ""}`} onClick={() => setMore(!more)}><Icon name="filter" size={16} /><span className="max-sm:sr-only">Filters</span>{changed > 0 && <span className="num rounded-sm bg-primary px-1.5 text-xs text-primary-foreground">{changed}</span>}</button>
          </div>
          {more && (
            <div className="rise space-y-3 rounded-lg border border-border bg-card p-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SELECTS.map(([k, label, opts]) => <label key={k} className={selectCls}>{label}<select className={`${inputCls} mt-1 text-foreground`} value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{opts.map((o) => <option key={o} value={o}>{o === "form" ? "Web form" : o === "email" ? "Email" : o}</option>)}</select></label>)}
                <label className={selectCls}>Owner<select className={`${inputCls} mt-1 text-foreground`} value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>{["All", ...owners(s.members)].map((o) => <option key={o}>{o}</option>)}</select></label>
                <label className={selectCls}>Sort<select className={`${inputCls} mt-1 text-foreground`} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as Filters["sort"] })}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.starred} onChange={(e) => setF({ ...f, starred: e.target.checked })} />Starred only</label>
                <button className={small} onClick={exportRows} disabled={!rows.length}><DownloadIcon />Export CSV</button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={allOn} disabled={!rows.length} onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} /><span className="text-xs text-muted-foreground">Select all shown</span></label>
            <p role="status" className="num mr-auto text-xs text-muted-foreground">{rows.length} shown{sel.length ? ` · ${sel.length} selected` : ""}</p>
            <BarKey />
          </div>
          {sel.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-2" role="group" aria-label="Bulk actions">
              <label className="flex items-center gap-2 text-sm">Assign to<select className={`${inputCls} w-auto`} value="" disabled={!edit} onChange={(e) => { if (e.target.value && act((x) => assign(x, sel, e.target.value), `Assigned to ${e.target.value}`, true)) setPicked([]); }}><option value="">Choose</option>{owners(s.members).map((o) => <option key={o}>{o}</option>)}</select></label>
              <Button size="sm" variant="outline" disabled={!edit} onClick={() => { if (act((x) => setArchived(x, sel, f.status !== "Archived"), f.status === "Archived" ? "Restored" : "Archived", true)) setPicked([]); }}>{f.status === "Archived" ? "Restore" : "Archive"}</Button>
              <Button size="sm" variant="outline" onClick={exportRows}>Export CSV</Button>
              <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear selection</Button>
            </div>
          )}
        </div>
        {rows.length === 0 ? <div className="p-4"><Empty title="No leads match" body="Change the filters, or add a lead to see it scored." action={<Button variant="outline" onClick={() => setF(defaultFilters())}>Reset filters</Button>} /></div> : (
          <ul ref={list} aria-label="Leads" className="mt-2 border-t border-border">
            {rows.map((l, i) => (
              <li key={l.id} className={`flex items-stretch border-b border-border pl-1 sm:pl-2 ${current?.id === l.id ? "lg:bg-card lg:shadow-[inset_3px_0_0_var(--primary)]" : ""}`}>
                <label className="flex min-w-9 cursor-pointer items-center justify-center"><span className="sr-only">Select {l.name}</span><input type="checkbox" className="h-4 w-4" checked={sel.includes(l.id)} onChange={() => setPicked(sel.includes(l.id) ? sel.filter((x) => x !== l.id) : [...sel, l.id])} /></label>
                <Link data-lead href={`/app/lead/?id=${encodeURIComponent(l.id)}`} aria-current={current?.id === l.id ? "true" : undefined}
                  onFocus={() => { if (!pressed.current) setChosen(l.id); }} onPointerDown={() => { pressed.current = true; }} onPointerUp={() => { pressed.current = false; }}
                  onClick={(e) => { pressed.current = false; if (e.detail > 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && window.matchMedia("(min-width: 1024px)").matches) { e.preventDefault(); setChosen(l.id); } }}
                  className="grid min-w-0 flex-1 grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-center gap-x-2 py-3 pl-1 pr-1 hover:bg-muted">
                  <span className="num text-xs text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium">{l.name} <span className="font-normal text-muted-foreground">· {l.company || "no company"}</span></span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">{l.channel === "email" ? <MailIcon width={12} height={12} /> : <FormIcon width={12} height={12} />}<span className="truncate">{l.subject}{l.owner === "Unassigned" ? "" : ` · ${l.owner}`}</span></span>
                    <ScoreBar s={l.run.score} className="mt-1.5" />
                    <span className="mt-1.5 flex flex-wrap gap-1.5"><SlaBadge l={l} />{statusOf(l) !== "New" && <StatusBadge l={l} />}</span>
                  </span>
                  <span className="text-right"><span className="num block text-2xl leading-none">{l.run.score.total}</span><span className="num mt-1 block text-[10px] uppercase text-muted-foreground">{l.run.score.tier}</span></span>
                </Link>
                <button className={`flex min-w-10 items-center justify-center hover:bg-muted disabled:opacity-40 ${l.starred ? "text-warm" : "text-muted-foreground"}`} aria-pressed={l.starred} aria-label={`Star ${l.name}`} disabled={!edit} onClick={() => act((x) => toggleStar(x, l.id))}><Icon name="star" size={16} fill={l.starred ? "currentColor" : "none"} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Score verdict" tabIndex={0} className="hidden lg:block">
        {current ? <Verdict key={current.id} l={current} /> : <div className="p-8"><Empty title="Nothing to call" body="Every lead has a decision or is archived. Add a lead to see it scored." /></div>}
      </section>
      <AddLead open={open && edit} onClose={close} />
    </div>
  );
}

const STEPS = [
  { id: "open", label: "Open a lead and read why it scored that way", href: "/app/lead/?id=L-01" },
  { id: "reply", label: "Read and approve a reply", href: "/app/lead/?id=L-01" },
  { id: "crm", label: "Approve a CRM record", href: "/app/lead/?id=L-04" },
  { id: "rules", label: "Preview a change to the scoring rules", href: "/app/scoring/" },
];
/** The first-run guide as a small pill that can be put away for good. */
function Guide() {
  const { s, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (s.onboarding.dismissed) return null;
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <div className="sm:relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button aria-expanded={open} onClick={() => setOpen(!open)} className="num min-h-9 rounded-full border border-border px-3 text-xs text-muted-foreground hover:text-foreground">Guide {done}/{STEPS.length}</button>
      {open && (
        <div className="rise absolute inset-x-3 z-40 mt-2 rounded-xl border border-border bg-card p-2 shadow-xl sm:inset-x-auto sm:right-0 sm:w-80">
          <ol>{STEPS.map((x, i) => { const ok = s.onboarding.steps[x.id]; return (
            <li key={x.id}><Link href={x.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
              <span className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-xs ${ok ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{ok ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className={ok ? "text-muted-foreground line-through" : ""}>{x.label}</span>{ok && <span className="sr-only">(done)</span>}</Link></li>
          ); })}</ol>
          <button className="min-h-9 px-2 text-xs underline" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: true } }))}>Hide guide</button>
        </div>
      )}
    </div>
  );
}

/** The selected lead's verdict beside the list: the score, the evidence and the reply, without leaving the queue. */
function Verdict({ l }: { l: LeadRec }) {
  const { s } = useWorkspace();
  const [drawer, setDrawer] = useState(false);
  const sc = l.run.score, conf = confidenceOf(l.run.enrichment, sc);
  const quotes = [...sc.fit.items, ...sc.intent.items, ...sc.urgency.items].flatMap((i) => (i.quote ? [i.quote] : []));
  return (
    <article className="rise mx-auto max-w-3xl space-y-5 p-6 xl:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words !text-4xl">{l.name}</h2>
          <p className="num mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{[l.role, l.company || "no company", `${l.id}, received ${fmtWhen(l.received)} UTC`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setDrawer(true)} disabled={l.run.reply === null}><Icon name="edit" size={16} />{l.run.reply === null ? "No reply needed" : l.reply ? "See reply" : "Review reply"}</Button>
          <Link href={`/app/lead/?id=${encodeURIComponent(l.id)}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted">Open full lead<Icon name="chevron" size={14} /></Link>
        </div>
      </header>
      <div className="rail grid items-center gap-5 rounded-xl bg-sidebar p-5 xl:grid-cols-[10rem_1fr]">
        <div><ScoreDial total={sc.total} label={`Score ${sc.total} out of 100`} /><p className="mt-2 flex flex-wrap justify-center gap-1.5"><TierBadge tier={sc.tier} /><SlaBadge l={l} /></p></div>
        <div className="space-y-3">
          {([["Fit", sc.fit], ["Intent", sc.intent], ["Urgency", sc.urgency]] as const).map(([name, p], n) => (
            <div key={name}>
              <p className="flex items-baseline justify-between text-sm"><span className="font-semibold">{name}</span><span className="num text-xs"><span className="text-base" style={{ color: PARTS[n][1] }}>{p.points}</span>/{p.max}</span></p>
              <Segments name={name} points={p.points} max={p.max} color={PARTS[n][1]} />
              <p className="mt-1 text-xs text-muted-foreground">{p.items.length ? p.items.map((i) => i.reason).join(" ") : "No points: nothing matched."}</p>
            </div>
          ))}
        </div>
      </div>
      {sc.disqualified && <p className="rounded-md bg-muted p-3 text-sm">{sc.disqualified}</p>}
      <figure className="border-l-[3px] border-primary pl-4">
        <figcaption className="text-xs text-muted-foreground">Their message. Highlighted words are what the rules matched.</figcaption>
        <p className="mt-2 break-words font-medium"><Marked text={l.subject} quotes={quotes} /></p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed"><Marked text={l.body} quotes={quotes} /></p>
      </figure>
      <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border text-sm sm:grid-cols-3">
        {([["Confidence", conf.level], ["Reply", l.run.reply === null ? "Not needed" : l.reply ? <Badge tone={l.reply.status === "approved" ? "ok" : "bad"}>{l.reply.status}</Badge> : "Waiting for approval"], ["CRM record", l.crm ? <Badge tone={l.crm.status === "approved" ? "ok" : "bad"}>{l.crm.status}</Badge> : "Waiting for approval"]] as const).map(([k, v]) => <div key={k} className="bg-card p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}
      </dl>
      <p className="text-xs text-muted-foreground">Sample data for {s.settings.workspace}, a fictional agency. Nothing is emailed or written to a CRM.</p>
      <ReplyDrawer open={drawer} onClose={() => setDrawer(false)} l={l} />
    </article>
  );
}
function ReplyDrawer({ open, onClose, l }: { open: boolean; onClose: () => void; l: LeadRec }) {
  const { s } = useWorkspace();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={`Reply to ${l.name}`} className="my-0 ml-auto mr-0 h-dvh max-h-none w-full max-w-lg border-l border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50">
      {open && <div className="slidein space-y-3 p-4">
        <div className="flex items-center justify-between gap-3"><p className="min-w-0 break-words text-sm font-semibold">To {l.name} · {l.email}</p><button className="min-h-11 min-w-11 rounded-lg text-xl hover:bg-muted" aria-label="Close reply" onClick={onClose}>×</button></div>
        <ReplyCard l={l} edit={allowed(s, "edit")} decide={allowed(s, "decide")} />
      </div>}
    </dialog>
  );
}

const BLANK: NewLead = { name: "", email: "", company: "", role: "", subject: "", body: "" };
function AddLead({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Dialog open={open} onClose={onClose} title="Add a lead" wide><AddForm onClose={onClose} /></Dialog>;
}
function AddForm({ onClose }: { onClose: () => void }) {
  const { s, update } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(BLANK);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof NewLead) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = addLead(s, form);
    if (r.error || !r.id) { setErr(r.error ?? "Could not add the lead."); return; }
    update((x) => addLead(x, form).s);
    toast("Lead added and scored");
    onClose();
    router.push(`/app/lead/?id=${r.id}`);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className={inputCls} maxLength={80} value={form.name} onChange={set("name")} /></Field>
        <Field label="Email"><input className={inputCls} type="email" maxLength={200} value={form.email} onChange={set("email")} placeholder="name@kestrelcloud.example" /></Field>
        <Field label="Company (optional)"><input className={inputCls} maxLength={80} value={form.company} onChange={set("company")} /></Field>
        <Field label="Role (optional)"><input className={inputCls} maxLength={60} value={form.role} onChange={set("role")} /></Field>
      </div>
      <Field label="Subject (optional)"><input className={inputCls} maxLength={100} value={form.subject} onChange={set("subject")} /></Field>
      <Field label="Message"><textarea className={`${inputCls} min-h-28`} maxLength={2000} value={form.body} onChange={set("body")} /></Field>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <p className="text-xs text-muted-foreground">Company data is only known for the sample *.example domains. What you type is saved in this browser.</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Score this lead</Button></div>
    </form>
  );
}
