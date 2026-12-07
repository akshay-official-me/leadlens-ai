"use client";
import Link from "next/link";
import { useState } from "react";
import { SiteShell } from "@/components/kit/site-shell";
import { Icon } from "@/components/kit/icons";
import { AGENCY, DEFAULT_RULES, LEADS } from "@/lib/data";
import { demoRun } from "@/lib/agent";
import { evidenceSegments } from "@/lib/score";
import { TARGET_H } from "@/lib/queue";

// Everything on this page comes from the same rules the app runs, so it never shows a number that no lead has.
const RANKED = LEADS.map((l) => ({ l, r: demoRun(l) })).sort((a, b) => b.r.score.total - a.r.score.total);
const PARTS = [["Fit", "fit", "var(--s-fit)"], ["Intent", "intent", "var(--s-int)"], ["Urgency", "urgency", "var(--s-urg)"]] as const;
const { warmAt, hotAt } = DEFAULT_RULES;
const BANDS = [
  { tier: "Cold", range: `0 to ${warmAt - 1}`, color: "var(--muted-foreground)", order: "order-3" },
  { tier: "Warm", range: `${warmAt} to ${hotAt - 1}`, color: "var(--warm)", order: "order-2" },
  { tier: "Hot", range: `${hotAt} to 100`, color: "var(--ok)", order: "order-1" },
] as const;
const SKIPPED = RANKED.filter((x) => x.r.score.tier === "Not a lead");

function ScoreSheet() {
  const [at, setAt] = useState(0);
  const { l, r } = RANKED[at];
  const sc = r.score;
  const quotes = [...sc.intent.items, ...sc.urgency.items].flatMap((i) => (i.quote ? [i.quote] : []));
  return (
    <div className="grid overflow-hidden rounded-md border border-border lg:grid-cols-[19rem_minmax(0,1fr)]">
      <div className="rail bg-sidebar p-3">
        <p className="num px-2 pb-2 text-[11px] uppercase tracking-widest text-muted-foreground">Sample queue · pick a lead</p>
        <ol aria-label="Ranked sample leads">
          {RANKED.map(({ l: x, r: y }, i) => (
            <li key={x.id} className={i < 5 ? undefined : "max-lg:hidden"}>
              <button type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`grid min-h-12 w-full grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-3 rounded-md border-l-[3px] px-2 py-1.5 text-left ${i === at ? "border-primary bg-muted" : "border-transparent hover:bg-muted"}`}>
                <span className="min-w-0 break-words text-sm leading-snug">{x.name}<span className="block text-xs text-muted-foreground">{x.company || "no company"}</span></span>
                <span className="num text-right text-lg">{y.score.total}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <article aria-live="polite" aria-label={`Score sheet for ${l.name}`} className="min-w-0 bg-card p-4 sm:p-6">
        <p className="num text-xs text-muted-foreground">Their message · {l.subject}</p>
        <p className="mt-2 break-words text-base leading-relaxed">{evidenceSegments(l.body, quotes).map((x, i) => (x.hit ? <mark key={i} className="evidence">{x.text}</mark> : <span key={i}>{x.text}</span>))}</p>
        {sc.disqualified && <p className="mt-4 rounded-md bg-muted p-3 text-sm">{sc.disqualified}</p>}
        <table className="mt-5 w-full border-t-2 border-foreground text-sm">
          <caption className="sr-only">Points for {l.name}</caption>
          <thead className="sr-only"><tr><th>Part</th><th>Reason</th><th>Points</th></tr></thead>
          {PARTS.map(([name, key, color]) => (
            <tbody key={key} className="border-b border-border">
              <tr><th scope="rowgroup" colSpan={2} className="pt-3 text-left font-semibold"><i aria-hidden className="score-track mr-2 inline-grid h-3.5 w-3.5 place-items-center rounded-sm align-[-2px]"><i className="block h-2 w-2" style={{ background: color }} /></i>{name}</th><td className="num pt-3 text-right font-medium">{sc[key].points}<span className="text-muted-foreground">/{sc[key].max}</span></td></tr>
              {sc[key].items.map((i) => <tr key={i.label} className="align-baseline text-muted-foreground"><td colSpan={2} className="py-1 pr-3">{i.reason}</td><td className="num py-1 text-right">{i.points >= 0 ? "+" : ""}{i.points}</td></tr>)}
              {!sc[key].items.length && <tr className="text-muted-foreground"><td colSpan={3} className="py-1">Nothing matched.</td></tr>}
              <tr aria-hidden><td className="h-2" /></tr>
            </tbody>
          ))}
          <tfoot><tr><th scope="row" colSpan={2} className="pt-3 text-left font-semibold">Total · {sc.tier}{sc.tier !== "Not a lead" && `, reply within ${TARGET_H[sc.tier]} h`}</th><td className="num pt-3 text-right text-3xl">{sc.total}</td></tr></tfoot>
        </table>
      </article>
    </div>
  );
}

export function Landing() {
  return (
    <SiteShell repo="https://github.com/akshay-official-me/leadlens-ai">
      <div className="space-y-14">
        <section aria-labelledby="hero-h">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h1 id="hero-h" className="text-4xl leading-[1.05] sm:text-5xl">Know which lead to call first, and why.</h1>
              <p className="mt-3 text-sm text-muted-foreground">{AGENCY}, a fictional agency, scores every enquiry out of 100. Each point has a reason you can check against the words the person wrote.</p>
            </div>
            <Link href="/signin/" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground">Open the live demo<Icon name="chevron" size={14} /></Link>
          </div>
          <div className="mt-6"><ScoreSheet /></div>
        </section>

        <section id="how" aria-labelledby="how-h" className="scroll-mt-4">
          <h2 id="how-h" className="!text-3xl">The score sets the clock</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Today&apos;s sample inbox on one 0 to 100 line. The tier decides how quickly a person should reply.</p>
          <div className="mt-5 grid gap-y-5 sm:grid-cols-[40fr_30fr_30fr] sm:gap-x-1">
            {BANDS.map((b) => (
              <div key={b.tier} className={`min-w-0 sm:order-none ${b.order}`}>
                <div aria-hidden className="h-2 rounded-sm" style={{ background: b.color }} />
                <h3 className="mt-2 !font-sans text-sm font-semibold">{b.tier} <span className="num font-normal text-muted-foreground">{b.range}</span></h3>
                <p className="num text-xs text-muted-foreground">reply within {TARGET_H[b.tier]} h</p>
                <ul aria-label={`${b.tier} sample leads`} className="mt-2 divide-y divide-border border-y border-border">
                  {RANKED.filter((x) => x.r.score.tier === b.tier).map(({ l, r }) => <li key={l.id} className="flex justify-between gap-2 py-1.5 text-sm"><span className="min-w-0 break-words">{l.name}</span><span className="num">{r.score.total}</span></li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Kept off the line as not a sales lead: {SKIPPED.map((x) => `${x.l.name} (${x.l.subject.toLowerCase()})`).join("; ")}.</p>
        </section>

        <section aria-labelledby="sign-h" className="border-t-2 border-foreground pt-5">
          <h2 id="sign-h" className="!text-3xl">Nothing counts until a person signs it</h2>
          <dl className="mt-3 divide-y divide-border text-sm">
            {[
              ["The reply", "Approve, edit or reject the draft. A draft with an unfilled placeholder cannot be approved."],
              ["The CRM record", "Stage, owner and next step are approved separately from the reply."],
              ["The rules", "Change the ideal customer or the thresholds and preview which open leads would move before applying."],
              ["What is simulated", "No email is sent, no CRM is written and no company is looked up. Demo replies are fixed templates; with your own API key a model drafts them, and the score stays rule-based."],
            ].map(([k, v]) => <div key={k} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr]"><dt className="font-semibold">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>)}
          </dl>
        </section>
      </div>
    </SiteShell>
  );
}
