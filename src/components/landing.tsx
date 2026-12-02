import Link from "next/link";
import { SiteShell } from "@/components/kit/site-shell";
import { Icon } from "@/components/kit/icons";
import { AGENCY, LEADS } from "@/lib/data";
import { demoRun } from "@/lib/agent";
import { evidenceSegments } from "@/lib/score";

// Ranked by the same rules the app runs, so the page never shows a number that no lead has.
const RANKED = LEADS.map((l) => ({ l, r: demoRun(l) })).sort((a, b) => b.r.score.total - a.r.score.total);
const TOP = RANKED[0];
const QUOTES = [...TOP.r.score.intent.items, ...TOP.r.score.urgency.items].flatMap((i) => (i.quote ? [i.quote] : []));
const cta = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold";
const FEATURES = [
  ["filter", "Rules you can read", "Fit, intent and urgency out of 100, a reason for every point, and the matched words highlighted in the message."],
  ["check", "Two separate approvals", "The reply and the CRM record are approved or rejected on their own. A reply with an unfilled placeholder cannot be approved."],
  ["clock", "Reply targets by tier", "Hot, Warm and Cold leads carry sample reply targets, and the queue sorts by what is due."],
  ["edit", "Preview before you change scoring", "Edit the ideal customer and thresholds and see which open leads would move before applying."],
  ["download", "Take the data with you", "CSV and JSON exports, printable lead sheets and read-only share links."],
  ["shield", "Honest about what is simulated", "No email is sent, no CRM is written and no company is looked up. Team, billing and integrations are labelled simulated."],
];

export function Landing() {
  return (
    <SiteShell name="LeadLens AI" tagline="Lead scoring with human approval · portfolio demo" repo="https://github.com/akshay-official-me/leadlens-ai">
      <div className="space-y-12">
        <section className="hero grid items-center gap-8 rounded-md p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr]" aria-labelledby="hero-h">
          <div className="min-w-0">
            <p className="num text-xs uppercase tracking-widest" style={{ color: "var(--signal)" }}>Sample data · {AGENCY}</p>
            <h1 id="hero-h" className="mt-3 text-5xl leading-[1.02] sm:text-6xl">Know which lead to call first, <em>and why.</em></h1>
            <p className="muted mt-4 max-w-md text-sm">An inbound lead workspace for a fictional agency. Each lead is scored with a reason for every point. A reply and a CRM record are drafted, and a person approves each before it counts.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signin/" className={cta} style={{ background: "var(--signal)", color: "#0a1004" }}>Open the live demo<Icon name="chevron" size={14} /></Link>
              <a href="#how" className={cta} style={{ border: "1px solid var(--hero-line)" }}>See how it works</a>
            </div>
            <p className="num muted mt-3 text-[11px]">One click, no sign-up, no card.</p>
          </div>
          <div className="min-w-0">
            <p className="num muted text-[11px] uppercase tracking-widest">Sample queue · ranked by the app&apos;s rules</p>
            <ol className="mt-3 space-y-2.5" aria-label="Ranked sample leads">
              {RANKED.slice(0, 5).map(({ l, r }, i) => (
                <li key={l.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_2.5rem] items-center gap-x-3">
                  <span className="num muted text-xs">{i + 1}</span>
                  <div className="min-w-0"><p className="truncate text-sm">{l.name}<span className="muted"> · {l.company || "no company"}</span></p>
                    <div className="mt-1 flex h-1.5 overflow-hidden rounded-sm" style={{ background: "var(--hero-line)" }} role="img" aria-label={`fit ${r.score.fit.points}, intent ${r.score.intent.points}, urgency ${r.score.urgency.points}`}>
                      <i style={{ width: `${r.score.fit.points}%`, background: "var(--signal)" }} /><i style={{ width: `${r.score.intent.points}%`, background: "#6fb7c2" }} /><i style={{ width: `${r.score.urgency.points}%`, background: "#dbe6ec" }} /></div></div>
                  <span className="num text-right text-lg">{r.score.total}</span>
                </li>
              ))}
            </ol>
            <p className="num muted mt-3 flex flex-wrap gap-x-4 text-[11px]"><span><b style={{ color: "var(--signal)" }}>■</b> fit</span><span><b style={{ color: "#6fb7c2" }}>■</b> intent</span><span><b style={{ color: "#dbe6ec" }}>■</b> urgency</span></p>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="grid scroll-mt-4 gap-6 lg:grid-cols-2">
          <div>
            <h2 id="how-h" className="!text-3xl">The evidence is in the message</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">This is the top sample lead. The highlighted words are the ones the intent and urgency rules matched, so a rep can check the score in seconds instead of trusting it.</p>
          </div>
          <figure className="min-w-0 rounded-xl border border-border bg-card p-5">
            <figcaption className="num text-xs text-muted-foreground">{TOP.l.name} · score {TOP.r.score.total} · {TOP.r.score.tier} · sample</figcaption>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{evidenceSegments(TOP.l.body, QUOTES).map((x, i) => (x.hit ? <mark key={i} className="evidence">{x.text}</mark> : <span key={i}>{x.text}</span>))}</p>
          </figure>
        </section>

        <section aria-labelledby="what-h">
          <h2 id="what-h" className="!text-3xl">What is in the demo</h2>
          <ul className="mt-4 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([icon, title, body]) => <li key={title} className="bg-card p-5"><span className="text-primary"><Icon name={icon} /></span><h3 className="mt-2 text-xl">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{body}</p></li>)}
          </ul>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-card p-6">
          <p className="max-w-xl text-sm">Replies in demo mode are fixed templates, not an LLM. With your own API key a model drafts the reply; the score stays rule-based.</p>
          <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Try it now</Link>
        </section>
      </div>
    </SiteShell>
  );
}
