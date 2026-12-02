"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Dialog, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { saveSettings } from "@/lib/actions";
import { SAMPLE_LINK } from "@/lib/data";
import { allowed } from "@/lib/db";
import { resetDb } from "@/lib/use-db";
import { RoleNote } from "../parts";
import { useAct, useWorkspace } from "../workspace";

export function SettingsPage() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const router = useRouter();
  const edit = allowed(s, "edit"), canReset = allowed(s, "reset");
  const [f, setF] = useState(s.settings);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <PageHeader title="Settings" sub="Saved in this browser only." />
      <RoleNote need="edit" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2>Workspace and replies</h2>
          <form className="mt-3 space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); act((x) => saveSettings(x, f), "Settings saved"); }}>
            <Field label="Workspace name"><input className={inputCls} maxLength={60} readOnly={!edit} value={f.workspace} onChange={(e) => setF({ ...f, workspace: e.target.value })} /></Field>
            <Field label="Reply signature name" hint="Used when a reply is next drafted or regenerated."><input className={inputCls} maxLength={60} readOnly={!edit} value={f.sender} onChange={(e) => setF({ ...f, sender: e.target.value })} /></Field>
            <Field label="Scheduling link" hint="Fills the [calendar link] placeholder in open drafts. Must start with https://."><input className={inputCls} type="url" maxLength={190} readOnly={!edit} value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder={SAMPLE_LINK} /></Field>
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!edit}>Save settings</Button><Button type="button" variant="outline" disabled={!edit} onClick={() => setF({ ...f, link: SAMPLE_LINK })}>Use sample link</Button></div>
          </form>
        </Card>
        <div className="space-y-4">
          <AIModePanel />
          <Card>
            <h2>Demo data</h2>
            <p className="mt-1 text-sm text-muted-foreground">Reset removes your leads, decisions and settings from this browser and restores the sample workspace.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="danger" disabled={!canReset} onClick={() => setConfirm(true)}>Reset demo data</Button>
              <Button variant="outline" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: false } }))}>Show the first-run guide again</Button>
            </div>
            {!canReset && <p className="mt-2 text-xs text-muted-foreground">Only an admin can reset.</p>}
          </Card>
        </div>
      </div>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Reset the demo workspace?">
        <p className="text-sm">This cannot be undone.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" onClick={() => { resetDb(); router.replace("/signin/"); }}>Reset</Button></div>
      </Dialog>
    </>
  );
}
