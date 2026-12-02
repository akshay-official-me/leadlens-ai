"use client";
import { useState } from "react";
import { Badge, Button, Card, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { Fig, HBars, LineChart, Stat } from "@/components/kit/charts";
import { DownloadIcon } from "@/components/kit/icons";
import { analytics } from "@/lib/analytics";
import { safeCell } from "@/lib/crm";
import { download } from "@/lib/exporter";
import { DEFAULT_IMPACT, estimateImpact, parseNum, type Impact } from "@/lib/impact";
import { useWorkspace } from "../workspace";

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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Leads" value={String(a.total)} sub={`${a.open} open`} />
        <Stat label="Replies approved" value={String(a.approvedReplies)} sub={`${a.rejectedReplies} rejected`} />
        <Stat label="Median hours to approval" value={a.medianReplyH === null ? "n/a" : a.medianReplyH.toFixed(1)} sub="Sample timestamps" />
        <Stat label="Approved within target" value={a.inTarget === null ? "n/a" : `${a.inTarget}%`} sub="Of approved replies" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 lg:col-span-2">
          <Fig title="Leads per day" note="Last 15 days of the sample workspace." table={{ head: ["Date", "Leads", "Hot or Warm"], rows: a.series.map((d) => [d.x, d.a, d.b]) }}>
            <LineChart data={a.series} aLabel="All" bLabel="Hot/Warm" label="Line chart of leads received per day and how many scored Hot or Warm" />
          </Fig>
        </div>
        <Fig title="Tiers"><HBars label="Leads by tier" rows={a.tiers} /></Fig>
        <Fig title="Channels"><HBars label="Leads by channel" rows={a.channels} /></Fig>
        <Fig title="Open leads by owner"><HBars label="Open leads by owner" rows={owners} /></Fig>
        <Fig title="Review outcomes"><HBars label="Review outcomes" rows={[{ label: "Replies approved", n: a.approvedReplies }, { label: "Replies rejected", n: a.rejectedReplies }, { label: "CRM records approved", n: a.crm }]} /></Fig>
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
