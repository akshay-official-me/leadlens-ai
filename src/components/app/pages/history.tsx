"use client";
import { fmtWhen } from "@/lib/when";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Empty, PageHeader, inputCls } from "@/components/kit/ui";
import { DownloadIcon } from "@/components/kit/icons";
import { approvedRecords } from "@/lib/actions";
import { toCsv, toJson } from "@/lib/crm";
import { addAudit } from "@/lib/db";
import { download } from "@/lib/exporter";
import { statusOf } from "@/lib/queue";
import { TierBadge } from "../parts";
import { useWorkspace } from "../workspace";

export function HistoryPage() {
  const { s, update } = useWorkspace();
  const [q, setQ] = useState("");
  const [outcome, setOutcome] = useState("All");
  const [sort, setSort] = useState("decided");
  const decidedAt = (id: string) => [s.leads[id].reply?.at ?? "", s.leads[id].crm?.at ?? ""].sort()[1];
  const t = q.trim().toLowerCase();
  const rows = s.order.map((i) => s.leads[i]).filter((l) => l.reply || l.crm || l.archived)
    .filter((l) => outcome === "All" || (outcome === "Reply approved" ? l.reply?.status === "approved" : outcome === "In CRM export" ? l.crm?.status === "approved" : outcome === "Rejected" ? l.reply?.status === "rejected" || l.crm?.status === "rejected" : l.archived))
    .filter((l) => !t || `${l.id} ${l.name} ${l.company} ${l.subject}`.toLowerCase().includes(t))
    .sort((a, b) => (sort === "score" ? b.run.score.total - a.run.score.total : sort === "name" ? a.name.localeCompare(b.name) : decidedAt(b.id).localeCompare(decidedAt(a.id))));
  const approved = approvedRecords(s);
  const out = (kind: "csv" | "json") => {
    download(`leadlens-crm.${kind}`, kind === "csv" ? "text/csv" : "application/json", kind === "csv" ? toCsv(approved) : toJson(approved));
    update((x) => addAudit(x, "export", `exported CRM ${kind.toUpperCase()}`, `${approved.length} record(s)`));
  };
  const gate = (v: { status: string } | undefined) => (v ? <Badge tone={v.status === "approved" ? "ok" : "bad"}>{v.status}</Badge> : <Badge>open</Badge>);
  return (
    <>
      <PageHeader title="History" sub="Every lead with a decision, plus archived ones. The CRM export holds only records a person approved. It is a file, not a live CRM integration."
        actions={<><Button disabled={!approved.length} onClick={() => out("csv")}><DownloadIcon />CRM CSV ({approved.length})</Button><Button variant="outline" disabled={!approved.length} onClick={() => out("json")}><DownloadIcon />CRM JSON</Button></>} />
      <Card className="mb-3 grid gap-2 p-3 sm:grid-cols-3">
        <label className="block text-xs text-muted-foreground">Search history<input type="search" className={`${inputCls} mt-1`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="block text-xs text-muted-foreground">Outcome<select className={`${inputCls} mt-1 text-foreground`} value={outcome} onChange={(e) => setOutcome(e.target.value)}>{["All", "Reply approved", "In CRM export", "Rejected", "Archived"].map((o) => <option key={o}>{o}</option>)}</select></label>
        <label className="block text-xs text-muted-foreground">Sort by<select className={`${inputCls} mt-1 text-foreground`} value={sort} onChange={(e) => setSort(e.target.value)}><option value="decided">Latest decision</option><option value="score">Score</option><option value="name">Name</option></select></label>
      </Card>
      {rows.length === 0 ? <Empty title="Nothing here yet" body="Approve or reject a reply or CRM record and it shows up here." /> : (
        <div className="relative overflow-x-auto rounded-xl border border-border bg-card" tabIndex={0} role="region" aria-label="Lead history table">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="px-4 py-2.5">Lead</th><th scope="col">Score</th><th scope="col">Reply</th><th scope="col">CRM record</th><th scope="col">Status</th><th scope="col" className="pr-4">Decided (UTC)</th></tr></thead>
            <tbody>{rows.map((l) => (
              <tr key={l.id} className="border-b border-border last:border-0">
                <td className="px-4 py-1"><Link href={`/app/lead/?id=${l.id}`} className="flex min-h-11 flex-col justify-center underline-offset-4 hover:underline"><span className="font-medium">{l.name}</span><span className="num text-xs text-muted-foreground">{l.id} · {l.company || "no company"}</span></Link></td>
                <td><TierBadge tier={l.run.score.tier} total={l.run.score.total} /></td>
                <td>{l.run.reply === null ? <Badge>not needed</Badge> : gate(l.reply)}</td>
                <td>{gate(l.crm)}</td>
                <td>{statusOf(l)}</td>
                <td className="num pr-4 text-xs">{decidedAt(l.id) ? fmtWhen(decidedAt(l.id)) : "none"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
