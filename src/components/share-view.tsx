"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SiteShell } from "@/components/kit/site-shell";
import { Badge, Button, Card, Empty } from "@/components/kit/ui";
import { ScoreDial } from "@/components/kit/icons";
import { decodeShare } from "@/lib/share";

export function ShareView() {
  const x = decodeShare(useSearchParams().get("d") ?? "");
  const home = <Link href="/" className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm">About LeadLens</Link>;
  return (
    <SiteShell name="LeadLens AI" tagline="Shared score summary · portfolio demo" repo="https://github.com/akshay-official-me/leadlens-ai">
      {!x ? <div className="space-y-4"><h1 className="text-3xl">Shared score</h1><Empty title="This share link cannot be read" body="It is incomplete or has been changed." action={home} /></div> : (
        <div className="mx-auto max-w-2xl space-y-4">
          <p className="rounded-md bg-muted p-3 text-sm"><strong>SAMPLE demo data, unverified.</strong> The content travels inside the link, so anyone can alter it. It is not signed, and no email address or message text is included.</p>
          <Card>
            <div className="grid gap-4 sm:grid-cols-[9.5rem_1fr] sm:items-center">
              <ScoreDial total={x.total} label={`Score ${x.total} out of 100`} />
              <div className="min-w-0"><h1 className="break-words text-3xl">{x.company || "No company on record"}</h1><p className="num mt-1 text-xs text-muted-foreground">Lead {x.ref} · tier {x.tier}</p>
                <p className="mt-3 flex flex-wrap gap-2"><Badge>Reply: {x.reply}</Badge><Badge>CRM record: {x.crm}</Badge></p></div>
            </div>
            <div className="mt-4 space-y-3">{x.parts.map((p) => <section key={p.name}><h2 className="!font-sans !text-sm font-semibold">{p.name} <span className="num">{p.points}/{p.max}</span></h2><ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">{p.items.map((i, n) => <li key={n} className="break-words"><span className="num text-foreground">{i.points >= 0 ? "+" : ""}{i.points}</span> {i.reason}</li>)}</ul></section>)}</div>
          </Card>
          <div className="no-print flex flex-wrap gap-2"><Button onClick={() => window.print()}>Print / PDF</Button>{home}</div>
        </div>
      )}
    </SiteShell>
  );
}
