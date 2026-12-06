"use client";
import { useState } from "react";
import { Badge, Button, Card, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { Fig, HBars } from "@/components/kit/charts";
import { DownloadIcon } from "@/components/kit/icons";
import { analytics } from "@/lib/analytics";
import { safeCell } from "@/lib/crm";
import { download } from "@/lib/exporter";
import { DEFAULT_IMPACT, estimateImpact, parseNum, type Impact } from "@/lib/impact";
import { useWorkspace } from "../workspace";
import { TierBadge } from "../parts";
import { span } from "@/lib/queue";

export function AnalyticsPage() {
  const { s, now } = useWorkspace();
  const a = analytics(s, now);
  const owners = [...a.owners].sort((x, y) => y.n - x.n);
  const exportCsv = () => download("leadlens-leads-per-day.csv", "text/csv", ["date,leads,hotOrWarm,dataNote", ...a.series.map((d) => [d.x, d.a, d.b, "SAMPLE data"].map(safeCell).join(","))].join("\n"));
  return (
    <>
      <PageHeader title="Analytics" sub="Computed from the leads in this browser. They are fictional sample leads plus any you added, so these are not results from a real business."
        actions={<><Button variant="outline" onClick={exportCsv}><DownloadIcon />Daily CSV</Button><Button variant="outline" onClick={() => window.print()}>Print / PDF</Button></>} />
      <p className="print-only num text-xs">LeadLens AI portfolio demo · SAMPLE data, not real business results</p>
      <p className="mb-4 text-sm"><span className="num text-2xl">{a.inTarget === null ? "n/a" : `${a.inTarget}%`}</span> of approved replies went out within their tier target. Median time to approval: <strong className="num">{a.medianReplyH === null ? "n/a" : `${a.medianReplyH.toFixed(1)} h`}</strong>. {a.overdue ? <span className="text-bad">{a.overdue} open {a.overdue === 1 ? "lead is" : "leads are"} past target.</span> : "No open lead is past target."}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <Fig title="From inbound to CRM" note="Each step is a subset of the one above it. Both approved means the reply and its CRM record.">
          <ol aria-label="Tier funnel" className="space-y-1">
            {a.funnel.map((x, i) => { const w = a.total ? (x.n / a.total) * 100 : 0; const prev = i ? a.funnel[i - 1].n : 0; return (
              <li key={x.label}>
                <p className="flex items-baseline justify-between gap-2 text-sm"><span>{x.label}</span><span className="num text-xs text-muted-foreground">{i > 0 && prev > 0 && `${Math.round((x.n / prev) * 100)}% of above · `}<b className="text-base text-foreground">{x.n}</b></span></p>
                <div aria-hidden className="mt-1 flex h-7 justify-center"><div className="funnel-bar meter h-full rounded-sm" style={{ width: `${Math.max(2, w)}%`, transformOrigin: "center" }} /></div>
              </li>); })}
          </ol>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">All leads by tier: {a.tiers.map((t) => <span key={t.label} className="flex items-center gap-1"><TierBadge tier={t.label} total={t.n} /></span>)}</p>
        </Fig>
        <Fig title="Time to reply against target" note="One mark per approved reply, placed by how much of its tier target it used. Left of the line is in time." table={{ head: ["Lead", "Tier", "Hours to approval", "Target hours"], rows: a.replyTimes.flatMap((t) => t.replies.map((r) => [r.name, t.tier, r.hours.toFixed(1), t.targetH])) }}>
          <div className="space-y-5">
            {a.replyTimes.map((t) => { const late = t.replies.filter((r) => r.hours > t.targetH).length; return (
              <section key={t.tier} aria-label={`${t.tier} replies`}>
                <p className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2"><TierBadge tier={t.tier} /><span className="num text-xs">target {t.targetH} h</span></span><span className="num text-xs text-muted-foreground">{t.replies.length - late} in time · {late} late · {t.waiting} waiting{t.overdue ? ` (${t.overdue} overdue)` : ""}</span></p>
                <div role="img" aria-label={`${t.tier}: ${t.replies.length - late} replies in time, ${late} late`} className="score-track relative mt-1.5 h-10 overflow-hidden rounded-sm">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-white/70" />
                  {t.replies.map((r, i) => <span key={r.id} title={`${r.name}: ${span(r.hours * 3_600_000)} of ${t.targetH} h`} className="absolute h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[var(--s-track)]" style={{ left: `${2 + Math.min(1, r.hours / (t.targetH * 2)) * 96}%`, top: `${4 + (i % 3) * 10}px`, background: r.hours > t.targetH ? "#ff8fa6" : "var(--s-fit)" }} />)}
                </div>
              </section>); })}
            <div aria-hidden className="num !mt-1 grid grid-cols-3 text-[11px] text-muted-foreground"><span>instant</span><span className="text-center">target</span><span className="text-right">2× or later</span></div>
          </div>
        </Fig>
        <Fig title="Open leads by owner"><HBars label="Open leads by owner" rows={owners} color="var(--bar)" /></Fig>
        <Fig title="Where leads come from"><HBars label="Where leads come from" rows={a.channels} color="var(--bar)" /></Fig>
        <div className="col-span-full grid min-w-0"><Fig title="Review outcomes" note="Counted across all leads. The funnel counts a CRM record only after that lead's reply was approved."><HBars label="Review outcomes" color="var(--bar)" rows={[{ label: "Replies approved", n: a.approvedReplies }, { label: "Replies rejected", n: a.rejectedReplies }, { label: "CRM records approved", n: a.crm }]} /></Fig></div>
      </div>
      <ImpactExample />
    </>
  );
}

const FIELDS: [keyof Impact, string][] = [["leads", "Inbound leads per month"], ["realPct", "Real leads (%)"], ["winPct", "Current win rate (%)"], ["liftPct", "Assumed relative lift from faster replies (%)"], ["deal", "Average deal (US$)"], ["manualMin", "Manual triage minutes per lead"], ["assistedMin", "Assisted minutes per lead"]];
function ImpactExample() {
  const [imp, setImp] = useState<Record<keyof Impact, string>>(() => Object.fromEntries(Object.entries(DEFAULT_IMPACT).map(([k, v]) => [k, String(v)])) as Record<keyof Impact, string>);
  const n = Object.fromEntries(Object.entries(imp).map(([k, v]) => [k, parseNum(v, 0, k.endsWith("Pct") ? 100 : 1e7)])) as Record<keyof Impact, number | null>;
  const v = Object.values(n).every((x) => x !== null) ? estimateImpact(n as Impact) : null;
  return (
    <Card className="no-print mt-4">
      <div className="flex flex-wrap items-center gap-2"><h2>Response time and revenue calculator</h2><Badge tone="warn">EXAMPLE, not a measurement</Badge></div>
      <p className="mt-1 text-sm text-muted-foreground">Arithmetic on made-up numbers. The reply-speed lift is a guess you can change, not a research figure. No real client or result is behind it.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">{FIELDS.map(([k, label]) => <Field key={k} label={label}><input inputMode="decimal" className={`${inputCls} num`} aria-invalid={n[k] === null} value={imp[k]} onChange={(e) => setImp({ ...imp, [k]: e.target.value })} /></Field>)}</div>
      {v ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Real leads", String(v.real)], ["Triage hours saved", `${v.hoursSaved.toFixed(0)} h`], ["Extra deals (example)", v.extraDeals.toFixed(2)], ["Revenue (example)", `US$${Math.round(v.revenue).toLocaleString("en-US")}`]].map(([k, x]) => <div key={k} className="min-w-0 rounded-md bg-muted p-3"><dt className="text-xs">{k}</dt><dd className="num break-words text-lg font-medium">{x}</dd></div>)}</dl>
      ) : <p role="alert" className="mt-3 text-sm text-bad">Enter numbers only (0 or more; percentages 0 to 100).</p>}
    </Card>
  );
}
