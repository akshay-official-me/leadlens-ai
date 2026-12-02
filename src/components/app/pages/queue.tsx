"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Dialog, Empty, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { DownloadIcon, FormIcon, MailIcon } from "@/components/kit/icons";
import { Icon } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { addLead, assign, setArchived, toggleStar, type NewLead } from "@/lib/actions";
import { addAudit, allowed } from "@/lib/db";
import { download, queueCsv } from "@/lib/exporter";
import { defaultFilters, filterLeads, type Filters } from "@/lib/queue";
import { RoleNote, ScoreBar, SlaBadge, StatusBadge, TierBadge, BarKey } from "../parts";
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
  const selectCls = `${more ? "block" : "hidden"} text-xs text-muted-foreground sm:block`;
  const rows = filterLeads(s, f);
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

  return (
    <>
      <PageHeader title="Lead queue" sub="Ranked by the rules. Filter, assign and archive; open a lead to approve its reply and CRM record."
        actions={<><Button variant="outline" onClick={exportRows} disabled={!rows.length}><DownloadIcon />Export CSV</Button><Button onClick={() => setAdding(true)} disabled={!edit}><Icon name="plus" size={16} />Add lead</Button></>} />
      <RoleNote need="edit" />
      <Card className="p-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-[1.6fr_repeat(5,1fr)]">
          <label className="col-span-2 block text-xs text-muted-foreground sm:col-span-1">Search<input ref={search} className={`${inputCls} mt-1`} type="search" placeholder="Name, company, message" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></label>
          <Button variant="outline" className="col-span-2 sm:hidden" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="filter" size={16} />Filters and sort{changed ? ` (${changed} changed)` : ""}</Button>
          {SELECTS.map(([k, label, opts]) => <label key={k} className={selectCls}>{label}<select className={`${inputCls} mt-1 text-foreground`} value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{opts.map((o) => <option key={o} value={o}>{o === "form" ? "Web form" : o === "email" ? "Email" : o}</option>)}</select></label>)}
          <label className={selectCls}>Owner<select className={`${inputCls} mt-1 text-foreground`} value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>{["All", ...owners(s.members)].map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className={selectCls}>Sort<select className={`${inputCls} mt-1 text-foreground`} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as Filters["sort"] })}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={f.starred} onChange={(e) => setF({ ...f, starred: e.target.checked })} />Starred only</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={allOn} disabled={!rows.length} onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} />Select all shown</label>
          <p role="status" className="num ml-auto text-xs text-muted-foreground">{rows.length} shown{sel.length ? ` · ${sel.length} selected` : ""}</p>
        </div>
        {sel.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-muted p-2" role="group" aria-label="Bulk actions">
            <label className="flex items-center gap-2 text-sm">Assign to<select className={`${inputCls} w-auto`} value="" disabled={!edit} onChange={(e) => { if (e.target.value && act((x) => assign(x, sel, e.target.value), `Assigned to ${e.target.value}`, true)) setPicked([]); }}><option value="">Choose</option>{owners(s.members).map((o) => <option key={o}>{o}</option>)}</select></label>
            <Button size="sm" variant="outline" disabled={!edit} onClick={() => { if (act((x) => setArchived(x, sel, f.status !== "Archived"), f.status === "Archived" ? "Restored" : "Archived", true)) setPicked([]); }}>{f.status === "Archived" ? "Restore" : "Archive"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear selection</Button>
          </div>
        )}
      </Card>
      <div className="mt-3 mb-2"><BarKey /></div>
      {rows.length === 0 ? <Empty title="No leads match" body="Change the filters, or add a lead to see it scored." action={<Button variant="outline" onClick={() => setF(defaultFilters())}>Reset filters</Button>} /> : (
        <ul ref={list} aria-label="Leads" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((l) => (
            <li key={l.id} className="flex items-stretch gap-1 px-1 sm:px-2">
              <label className="flex min-w-9 cursor-pointer items-center justify-center"><span className="sr-only">Select {l.name}</span><input type="checkbox" className="h-4 w-4" checked={sel.includes(l.id)} onChange={() => setPicked(sel.includes(l.id) ? sel.filter((i) => i !== l.id) : [...sel, l.id])} /></label>
              <button className={`flex min-w-9 items-center justify-center rounded-md hover:bg-muted disabled:opacity-40 ${l.starred ? "text-warm" : "text-muted-foreground"}`} aria-pressed={l.starred} aria-label={`Star ${l.name}`} disabled={!edit} onClick={() => act((x) => toggleStar(x, l.id))}><Icon name="star" size={16} fill={l.starred ? "currentColor" : "none"} /></button>
              <Link data-lead href={`/app/lead/?id=${encodeURIComponent(l.id)}`} className="grid min-w-0 flex-1 items-center gap-x-4 gap-y-1.5 rounded-md px-2 py-3 hover:bg-muted md:grid-cols-[minmax(0,1fr)_9rem_15rem]">
                <span className="min-w-0">
                  <span className="num flex items-center gap-1.5 text-xs text-muted-foreground">{l.channel === "email" ? <MailIcon width={13} height={13} /> : <FormIcon width={13} height={13} />}{l.id} · {l.received.slice(5)}</span>
                  <span className="block truncate text-sm font-medium">{l.name} <span className="font-normal text-muted-foreground">· {l.company || "no company"}</span></span>
                  <span className="block truncate text-xs text-muted-foreground">{l.subject} · {l.owner}</span>
                </span>
                <ScoreBar s={l.run.score} />
                <span className="flex flex-wrap items-center gap-1.5 md:justify-end"><TierBadge tier={l.run.score.tier} total={l.run.score.total} /><StatusBadge l={l} /><SlaBadge l={l} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AddLead open={open && edit} onClose={close} />
    </>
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
