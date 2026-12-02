"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { applyRules, previewRules } from "@/lib/actions";
import { ALL_INDUSTRIES, ALL_REGIONS, DEFAULT_RULES, type Rules } from "@/lib/data";
import { markStep, me, validateRules } from "@/lib/db";
import { RoleNote, TierBadge } from "../parts";
import { useAct, useWorkspace } from "../workspace";

const NUMS: [keyof Rules, string][] = [["minEmployees", "Smallest company (staff)"], ["maxEmployees", "Largest company (staff)"], ["minBudgetUsd", "Minimum monthly budget (US$)"], ["hotAt", "Hot from (score)"], ["warmAt", "Warm from (score)"]];
export function ScoringPage() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const admin = me(s)?.role === "admin";
  const [d, setD] = useState<Rules>(s.rules);
  const [shown, setShown] = useState(false);
  const err = validateRules(d);
  const changes = shown && !err ? previewRules(s, d) : [];
  const change = (p: Partial<Rules>) => { setD({ ...d, ...p }); setShown(false); };
  const toggle = (k: "industries" | "regions", v: string) => change({ [k]: d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v] });
  const dirty = JSON.stringify(d) !== JSON.stringify(s.rules);
  return (
    <>
      <PageHeader title="Scoring rules" sub="Plain rules, no model. Preview which open leads would move before you apply. Leads with a decision keep the score the reviewer saw." />
      <RoleNote need="admin" />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <h2>Ideal customer</h2>
          {(["industries", "regions"] as const).map((k) => (
            <fieldset key={k} className="mt-3" disabled={!admin}><legend className="text-sm font-medium capitalize">{k}</legend>
              <div className="mt-1 flex flex-wrap gap-2">{(k === "industries" ? ALL_INDUSTRIES : ALL_REGIONS).map((v) => <label key={v} className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-muted"><input type="checkbox" checked={d[k].includes(v)} onChange={() => toggle(k, v)} />{v}</label>)}</div>
            </fieldset>
          ))}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{NUMS.map(([k, label]) => <Field key={k} label={label}><input type="number" inputMode="numeric" className={`${inputCls} num`} disabled={!admin} value={Number.isFinite(d[k] as number) ? (d[k] as number) : ""} onChange={(e) => change({ [k]: e.target.value === "" ? NaN : Number(e.target.value) })} /></Field>)}</div>
          {err && <p role="alert" className="mt-3 text-sm text-bad">{err}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" disabled={!!err} onClick={() => { setShown(true); update((x) => markStep(x, "rules")); }}>Preview changes</Button>
            <Button disabled={!admin || !shown || !!err || !dirty} onClick={() => { if (act((x) => applyRules(x, d), "Rules applied", true)) setShown(false); }}>Apply rules</Button>
            <Button variant="ghost" disabled={!admin} onClick={() => change(DEFAULT_RULES)}>Load defaults</Button>
          </div>
        </Card>
        <Card aria-live="polite">
          <h2>Preview</h2>
          {!shown ? <p className="mt-2 text-sm text-muted-foreground">Change a rule, then preview. Nothing is saved until you apply.</p> : changes.length === 0 ? <p className="mt-2 text-sm">No open lead would change score or tier.</p> : (
            <>
              <p className="mt-2 text-sm"><Badge tone="warn">Not applied yet</Badge> {changes.length} open lead(s) would change.</p>
              <p className="mt-1 text-sm text-muted-foreground">Template drafts and generated CRM fields follow the new score. Drafts and CRM fields you edited yourself are kept.</p>
              <ul className="mt-3 divide-y divide-border">{changes.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><Link href={`/app/lead/?id=${c.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{c.name}</Link><span className="flex items-center gap-1.5"><TierBadge tier={c.from} total={c.fromTotal} /><span className="text-xs">to</span><TierBadge tier={c.to} total={c.toTotal} /></span></li>)}</ul>
            </>
          )}
          <h3 className="mt-5 !font-sans text-sm font-semibold">How points work</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground"><li>Fit, up to 40: company size, industry, region and the sender&apos;s role.</li><li>Intent, up to 40: what they ask for and the budget they state.</li><li>Urgency, up to 20: dates and deadline words.</li><li>Spam and job applications are marked Not a lead.</li></ul>
        </Card>
      </div>
    </>
  );
}
