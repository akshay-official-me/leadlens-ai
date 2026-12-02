// Every state change, as pure functions. Each one checks the signed-in role itself, so a hidden button is not the only guard.
import { CAL, demoRun, runAgent, type Deps, type Run } from "./agent";
import type { CrmRecord } from "./crm";
import type { Lead, Rules } from "./data";
import { MAX_CUSTOM, addAudit, addNotice, allowed, markStep, me, nowIso, validateLead, validateLink, validateRecord, validateReply, validateRules, type LeadRec, type State } from "./db";

export type Result = { s: State; error?: string };
const DENIED = "Your role is read-only for this. Sign in as a sales rep or admin.";
const fail = (s: State, error: string): Result => ({ s, error });
const put = (s: State, l: LeadRec): State => ({ ...s, leads: { ...s.leads, [l.id]: l } });
export const withLink = (text: string, link: string) => (link ? text.split(CAL).join(link) : text);

export function makeRec(lead: Lead, rules: Rules, at: string, sender: string, link: string, variant = 0): LeadRec {
  const run = demoRun(lead, { rules, at, sender, variant });
  return { ...lead, owner: "Unassigned", starred: false, archived: false, run, draft: withLink(run.reply ?? "", link), record: run.record, variant };
}
function fromRun(s: State, l: LeadRec, run: Run): LeadRec {
  return { ...l, run, draft: withLink(run.reply ?? "", s.settings.link), record: { ...run.record, owner: l.owner } };
}
const leadOf = (l: LeadRec): Lead => ({ id: l.id, channel: l.channel, received: l.received, name: l.name, email: l.email, company: l.company, role: l.role, subject: l.subject, body: l.body, budget: l.budget });
const rerun = (s: State, l: LeadRec, variant = l.variant) => fromRun(s, { ...l, variant }, demoRun(leadOf(l), { rules: s.rules, at: nowIso(s), sender: s.settings.sender, variant }));
/** A lead with any decision is frozen: the decision must stay attached to what the reviewer actually saw. */
export const isFrozen = (l: LeadRec) => !!(l.reply || l.crm);

export function saveDraft(s: State, id: string, draft: string): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  if (l.reply) return fail(s, "Reopen the decision before editing.");
  return { s: put(s, { ...l, draft: draft.slice(0, 2000) }) };
}
export function saveRecord(s: State, id: string, p: Partial<Pick<CrmRecord, "stage" | "owner" | "nextStep" | "notes">>): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  if (l.crm) return fail(s, "Reopen the decision before editing.");
  return { s: put(s, { ...l, owner: p.owner ?? l.owner, record: { ...l.record, ...p } }) };
}
export function decideReply(s: State, id: string, status: "approved" | "rejected"): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "decide")) return fail(s, DENIED);
  if (l.run.reply === null || l.reply) return fail(s, "There is no reply waiting on this lead.");
  const err = status === "approved" ? validateReply(l.draft) : null;
  if (err) return fail(s, err);
  const at = nowIso(s);
  let n = put(s, { ...l, reply: { status, at, by: me(s)!.name, text: l.draft } });
  n = addAudit(n, id, `reply ${status}`, status === "approved" ? "Demo: nothing is emailed." : "Nothing sent.");
  return { s: status === "approved" ? markStep(n, "reply") : n };
}
export function decideCrm(s: State, id: string, status: "approved" | "rejected"): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "decide")) return fail(s, DENIED);
  if (l.crm) return fail(s, "This record is already decided.");
  const err = status === "approved" ? validateRecord(l.record) : null;
  if (err) return fail(s, err);
  const at = nowIso(s);
  let n = put(s, { ...l, record: { ...l.record, createdAt: at }, crm: { status, at, by: me(s)!.name } });
  n = addAudit(n, id, `CRM record ${status}`, `${l.record.stage} · owner ${l.record.owner}`);
  return { s: status === "approved" ? markStep(n, "crm") : n };
}
export function reopen(s: State, id: string, which: "reply" | "crm"): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "decide")) return fail(s, DENIED);
  const next = { ...l };
  delete next[which];
  return { s: addAudit(put(s, next), id, `${which === "reply" ? "reply" : "CRM record"} reopened`, "Decision withdrawn.") };
}
export function regenerate(s: State, id: string): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  if (isFrozen(l)) return fail(s, "Reopen both decisions before regenerating.");
  return { s: addAudit(put(s, rerun(s, l, l.variant + 1)), id, "reply regenerated", "Template variant, not an LLM.") };
}
export function editMessage(s: State, id: string, subject: string, body: string): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  if (isFrozen(l)) return fail(s, "Reopen both decisions before editing the message.");
  const err = validateLead({ name: l.name, email: l.email, body });
  if (err) return fail(s, err);
  const n = rerun(s, { ...l, subject: subject.trim().slice(0, 100) || "(no subject)", body: body.trim() });
  return { s: addAudit(put(s, n), id, "message edited and re-scored", `${l.run.score.total} → ${n.run.score.total}`) };
}
/** Runs a lead through a live provider. The caller applies the returned run with `applyRun`. */
export const liveRun = (s: State, id: string, deps: Deps) => runAgent(leadOf(s.leads[id]), deps, "live", { rules: s.rules, at: nowIso(s), sender: s.settings.sender });
export function applyRun(s: State, id: string, run: Run): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  if (isFrozen(l)) return fail(s, "The lead was decided while the model was drafting. Nothing changed.");
  return { s: addAudit(put(s, fromRun(s, l, run)), id, "live draft", `Reply source: ${run.replySource}`) };
}
export type NewLead = { name: string; email: string; company: string; role: string; subject: string; body: string };
export function addLead(s: State, f: NewLead): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const err = validateLead(f);
  if (err) return fail(s, err);
  if (s.order.filter((i) => s.leads[i].custom).length >= MAX_CUSTOM) return fail(s, `This demo keeps at most ${MAX_CUSTOM} leads of your own.`);
  const id = `C-${s.nextId}`, at = nowIso(s);
  const lead: Lead = { id, channel: "form", received: at.slice(0, 16).replace("T", " "), name: f.name.trim(), email: f.email.trim().toLowerCase(), company: f.company.trim().slice(0, 80), role: f.role.trim().slice(0, 60), subject: f.subject.trim().slice(0, 100) || "(no subject)", body: f.body.trim() };
  const rec = { ...makeRec(lead, s.rules, at, s.settings.sender, s.settings.link), custom: true };
  let n: State = { ...s, nextId: s.nextId + 1, leads: { ...s.leads, [id]: rec }, order: [id, ...s.order] };
  n = addAudit(n, id, "lead added and scored", `score ${rec.run.score.total} · ${rec.run.score.tier}`);
  return { s: addNotice(n, `New ${rec.run.score.tier} lead`, `${lead.name} scored ${rec.run.score.total}`, `/app/lead/?id=${id}`), id };
}
export function assign(s: State, ids: string[], owner: string): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  let n = s, count = 0;
  for (const id of ids) { const l = n.leads[id]; if (l && !l.crm) { n = put(n, { ...l, owner, record: { ...l.record, owner } }); count++; } }
  if (!count) return fail(s, "Nothing changed: decided records keep their owner.");
  return { s: addAudit(n, count === 1 ? ids[0] : "bulk", "owner assigned", `${count} lead(s) → ${owner}`) };
}
export function setArchived(s: State, ids: string[], archived: boolean): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  let n = s, count = 0;
  for (const id of ids) { const l = n.leads[id]; if (l && l.archived !== archived) { n = put(n, { ...l, archived }); count++; } }
  if (!count) return { s };
  return { s: addAudit(n, count === 1 ? ids[0] : "bulk", archived ? "archived" : "restored", `${count} lead(s)`) };
}
export function toggleStar(s: State, id: string): Result {
  const l = s.leads[id];
  if (!l || !allowed(s, "edit")) return fail(s, DENIED);
  return { s: put(s, { ...l, starred: !l.starred }) };
}
export type Change = { id: string; name: string; from: string; to: string; fromTotal: number; toTotal: number };
/** What would change if these rules were applied. Decided and archived leads are never re-scored. */
export function previewRules(s: State, rules: Rules): Change[] {
  return s.order.map((i) => s.leads[i]).filter((l) => !isFrozen(l) && !l.archived).flatMap((l) => {
    const to = demoRun(leadOf(l), { rules }).score;
    return to.total === l.run.score.total && to.tier === l.run.score.tier ? [] : [{ id: l.id, name: l.name, from: l.run.score.tier, to: to.tier, fromTotal: l.run.score.total, toTotal: to.total }];
  });
}
export function applyRules(s: State, rules: Rules): Result {
  if (!allowed(s, "rules")) return fail(s, "Only an admin can change scoring rules.");
  const err = validateRules(rules);
  if (err) return fail(s, err);
  const changes = previewRules(s, rules);
  let n: State = { ...s, rules };
  for (const c of changes) n = put(n, rerun(n, n.leads[c.id]));
  return { s: addAudit(n, "rules", "scoring rules applied", `${changes.length} open lead(s) changed score or tier`) };
}
export function saveSettings(s: State, p: { workspace: string; link: string; sender: string }): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const workspace = p.workspace.trim(), sender = p.sender.trim(), link = p.link.trim();
  if (!workspace || workspace.length > 60 || !sender || sender.length > 60) return fail(s, "Workspace and sender names need 1 to 60 characters.");
  const err = validateLink(link);
  if (err) return fail(s, err);
  let n: State = { ...s, settings: { workspace, sender, link } };
  if (link) for (const id of n.order) { const l = n.leads[id]; if (!l.reply && l.draft.includes(CAL)) n = put(n, { ...l, draft: withLink(l.draft, link) }); }
  return { s: addAudit(n, "settings", "settings saved", link ? "Scheduling link set" : "No scheduling link") };
}
export const approvedRecords = (s: State) => s.order.map((i) => s.leads[i]).filter((l) => l.crm?.status === "approved").map((l) => l.record);
