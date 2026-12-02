"use client";
import Link from "next/link";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/kit/ui";
import { Stat } from "@/components/kit/charts";
import { Icon } from "@/components/kit/icons";
import { analytics } from "@/lib/analytics";
import { allowed, me } from "@/lib/db";
import { TARGET_H, defaultFilters, filterLeads } from "@/lib/queue";
import { BarKey, ScoreBar, SlaBadge, TierBadge } from "../parts";
import { useWorkspace } from "../workspace";

const STEPS = [
  { id: "open", label: "Open a lead and read why it scored that way", href: "/app/lead/?id=L-01" },
  { id: "reply", label: "Approve a reply (add a scheduling link first)", href: "/app/lead/?id=L-01" },
  { id: "crm", label: "Approve a CRM record", href: "/app/lead/?id=L-04" },
  { id: "rules", label: "Preview a change to the scoring rules", href: "/app/scoring/" },
];

export function Overview() {
  const { s, update, now } = useWorkspace();
  const a = analytics(s, now);
  const top = filterLeads(s, defaultFilters()).slice(0, 5);
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <>
      <PageHeader title={`Good to see you, ${me(s)!.name.split(" ")[0]}`} sub="Sample workspace for a fictional agency. Counts come from the leads saved in this browser." actions={allowed(s, "edit") ? <Link href="/app/queue/?new=1" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"><Icon name="plus" size={16} />Add a lead</Link> : undefined} />
      {!s.onboarding.dismissed && (
        <Card className="rise mb-5 border-primary/40">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2>First run: {done} of {STEPS.length} done</h2><Button size="sm" variant="ghost" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: true } }))}>Hide guide</Button></div>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {STEPS.map((x, i) => { const ok = s.onboarding.steps[x.id]; return (
              <li key={x.id}><Link href={x.href} className="flex min-h-11 items-center gap-3 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                <span className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-xs ${ok ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{ok ? <Icon name="check" size={14} /> : i + 1}</span>
                <span className={ok ? "text-muted-foreground line-through" : ""}>{x.label}</span>{ok && <span className="sr-only">(done)</span>}</Link></li>
            ); })}
          </ol>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open leads" value={String(a.open)} sub={`${a.total} in the workspace`} />
        <Stat label="Hot, awaiting reply" value={String(a.hotOpen)} sub="Call these first" />
        <Stat label="Past reply target" value={String(a.overdue)} sub="Sample targets, sample clock" tone={a.overdue ? "bad" : undefined} />
        <Stat label="Approved CRM records" value={String(a.crm)} sub="Includes sample history" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2>Call these first</h2><Link href="/app/queue/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Full queue</Link></div>
          {top.length === 0 ? <div className="mt-2"><Empty title="Queue is clear" body="Every lead has a decision or is archived. Add a lead to see it scored." /></div> : (
            <ol className="mt-2 divide-y divide-border">
              {top.map((l) => (
                <li key={l.id}><Link href={`/app/lead/?id=${l.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-3 hover:bg-muted">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{l.name} <span className="font-normal text-muted-foreground">· {l.company || "no company"}</span></span><span className="block truncate text-xs text-muted-foreground">{l.subject}</span></span>
                  <span className="flex flex-col items-end gap-1"><TierBadge tier={l.run.score.tier} total={l.run.score.total} /><SlaBadge l={l} /></span>
                  <ScoreBar s={l.run.score} className="col-span-2" />
                </Link></li>
              ))}
            </ol>
          )}
          <div className="mt-2"><BarKey /></div>
        </Card>
        <Card>
          <h2>Reply targets</h2>
          <p className="mt-1 text-sm text-muted-foreground">Sample targets from the moment a lead arrives. The workspace clock starts on 1 Dec 2026 (UTC) and runs from there.</p>
          <dl className="mt-3 space-y-2">{Object.entries(TARGET_H).map(([t, h]) => <div key={t} className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm"><dt><TierBadge tier={t} /></dt><dd className="num">{h} h</dd></div>)}</dl>
          <p className="mt-3 text-sm">Nothing is sent or written to a CRM without a person approving it. <Badge>Demo: no email, no CRM</Badge></p>
        </Card>
      </div>
    </>
  );
}
