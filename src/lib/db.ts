// Workspace state (v3). Everything the app shows lives here and persists in localStorage.
// Sample data only: Calloway Growth Studio and every person and company in it are fictional.
import type { Run } from "./agent";
import type { CrmRecord } from "./crm";
import { DEFAULT_RULES, SAMPLE_LINK, SAMPLE_OWNERS, type Lead, type Rules } from "./data";

export type Role = "admin" | "rep" | "viewer";
export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", rep: "Sales rep", viewer: "Viewer" };
export type Member = { id: string; name: string; email: string; role: Role; status: "active" | "invited" };
export type Gate = "approved" | "rejected";
export type ReplyDecision = { status: Gate; at: string; by: string; text: string };
export type CrmDecision = { status: Gate; at: string; by: string };
export type LeadRec = Lead & {
  owner: string; starred: boolean; archived: boolean; custom?: boolean;
  run: Run; draft: string; record: CrmRecord; variant: number;
  /** CRM fields a person has set. They stay theirs even if a later run happens to generate the same value. */
  pinned?: string[];
  reply?: ReplyDecision; crm?: CrmDecision;
};
export type AuditEntry = { id: number; at: string; ref: string; event: string; detail: string; actor: string };
export type Notice = { id: number; at: string; title: string; body: string; href?: string; read: boolean };
export type ApiKey = { id: string; name: string; prefix: string; createdAt: string };
export type Settings = { workspace: string; link: string; sender: string };
export type Onboarding = { dismissed: boolean; steps: Record<string, boolean> };
export type State = {
  v: 3; /** Version of the sample defaults this data has been brought up to. */ seed: number; seeded: boolean; clockOrigin: number; me: string | null;
  leads: Record<string, LeadRec>; order: string[]; audit: AuditEntry[]; notices: Notice[];
  members: Member[]; apiKeys: ApiKey[]; integrations: Record<string, boolean>; rules: Rules;
  settings: Settings; onboarding: Onboarding; nextId: number;
};

export const KEY = "leadlens:v3";
export const MAX_AUDIT = 600;
/** 2: the sample workspace starts with a sample booking link, so drafts carry no unfilled placeholder. */
export const SEED = 3;
export const MAX_CUSTOM = 50;
/** The sample workspace clock starts here and then runs in real time, so reply targets and "x ago" make sense. */
export const SAMPLE_START = Date.parse("2026-12-01T13:30:00Z");

export const emptyState = (): State => ({
  v: 3, seed: SEED, seeded: false, clockOrigin: 0, me: null, leads: {}, order: [], audit: [], notices: [], members: [], apiKeys: [], integrations: {},
  rules: DEFAULT_RULES, settings: { workspace: "Calloway Growth Studio", link: SAMPLE_LINK, sender: "Rhea Kapoor" }, onboarding: { dismissed: false, steps: {} }, nextId: 1,
});

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strs = (v: Obj, keys: string[]) => keys.every((k) => typeof v[k] === "string");
const part = (v: unknown) => obj(v) && typeof v.points === "number" && typeof v.max === "number" && Array.isArray(v.items) && v.items.every((i) => obj(i) && typeof i.points === "number" && strs(i, ["label", "reason"]));
function validLead(l: unknown): l is LeadRec {
  if (!obj(l) || !strs(l, ["id", "channel", "received", "name", "email", "company", "role", "subject", "body", "owner", "draft"])) return false;
  const r = l.run, rec = l.record;
  if (!obj(r) || !Array.isArray(r.steps) || !r.steps.every((s) => obj(s) && strs(s, ["tool", "input", "output", "source"])) || !obj(r.enrichment) || !obj(r.score)) return false;
  const s = r.score;
  if (typeof s.total !== "number" || typeof s.tier !== "string" || !part(s.fit) || !part(s.intent) || !part(s.urgency)) return false;
  if (!obj(rec) || !strs(rec, ["stage", "owner", "nextStep", "notes"])) return false;
  if (l.reply !== undefined && !(obj(l.reply) && strs(l.reply, ["status", "at", "by", "text"]))) return false;
  return l.crm === undefined || (obj(l.crm) && strs(l.crm, ["status", "at", "by"]));
}
function validRules(r: unknown): r is Rules {
  return obj(r) && Array.isArray(r.industries) && Array.isArray(r.regions) && ["minEmployees", "maxEmployees", "minBudgetUsd", "hotAt", "warmAt"].every((k) => Number.isFinite(r[k]));
}
/** A damaged evidence quote only loses its highlight: the lead, and the edits made on it, are kept. */
function repairQuotes(l: unknown) {
  const score = obj(l) && obj(l.run) && obj(l.run.score) ? l.run.score : {};
  for (const p of [score.fit, score.intent, score.urgency]) if (obj(p) && Array.isArray(p.items)) for (const i of p.items) if (obj(i) && typeof i.quote !== "string") delete i.quote;
}
/** Data saved before SEED 2 with no link of its own gets the sample link. Edits and decided replies are untouched. */
function upgradeLink(leads: Record<string, LeadRec>, st: Settings): Settings {
  if (st.link) return st;
  for (const l of Object.values(leads)) if (!l.reply) l.draft = l.draft.split("[calendar link]").join(SAMPLE_LINK);
  return { ...st, link: SAMPLE_LINK };
}
/** Data saved before SEED 3 had the whole sample inbox unassigned. Applied only if nobody has assigned any of it. */
function upgradeOwners(leads: Record<string, LeadRec>, members: Member[]) {
  const inbox = Object.values(leads).filter((l) => l.id.startsWith("L-") && !l.custom);
  if (inbox.some((l) => l.owner !== "Unassigned")) return;
  for (const l of inbox) {
    const owner = SAMPLE_OWNERS[l.id];
    if (owner && !l.reply && !l.crm && members.some((m) => m.name === owner)) { l.owner = owner; l.record.owner = owner; }
  }
}
const list = <T,>(v: unknown, ok: (x: Obj) => boolean): T[] => (Array.isArray(v) ? (v.filter((x) => obj(x) && ok(x)) as T[]) : []);

/** Reads saved state defensively: damaged storage falls back to an empty workspace and bad rows are dropped. */
export function parseState(raw: string | null): State {
  const base = emptyState();
  if (!raw) return base;
  try {
    const j = JSON.parse(raw);
    if (!obj(j) || j.v !== 3 || !obj(j.leads) || !Array.isArray(j.order)) return base;
    Object.values(j.leads).forEach(repairQuotes);
    const leads = Object.fromEntries(Object.entries(j.leads).filter(([k, v]) => validLead(v) && v.id === k)) as Record<string, LeadRec>;
    const members = list<Member>(j.members, (m) => strs(m, ["id", "name", "email", "role", "status"]));
    if (!members.length || !Object.keys(leads).length) return base;
    const st = obj(j.settings) && strs(j.settings, ["workspace", "link", "sender"]) ? (j.settings as Settings) : base.settings;
    const saved = typeof j.seed === "number" ? j.seed : 1;
    if (saved < 3) upgradeOwners(leads, members);
    const ob = obj(j.onboarding) && obj(j.onboarding.steps) ? (j.onboarding as Onboarding) : base.onboarding;
    return {
      v: 3, seed: SEED, seeded: true, clockOrigin: Number.isFinite(j.clockOrigin) ? (j.clockOrigin as number) : 0,
      me: typeof j.me === "string" && members.some((m) => m.id === j.me) ? j.me : null,
      leads, order: j.order.filter((i): i is string => typeof i === "string" && i in leads), members,
      audit: list<AuditEntry>(j.audit, (a) => typeof a.id === "number" && strs(a, ["at", "ref", "event", "detail", "actor"])).slice(-MAX_AUDIT),
      notices: list<Notice>(j.notices, (n) => typeof n.id === "number" && strs(n, ["at", "title", "body"])),
      apiKeys: list<ApiKey>(j.apiKeys, (k) => strs(k, ["id", "name", "prefix", "createdAt"])),
      integrations: obj(j.integrations) ? (j.integrations as Record<string, boolean>) : {},
      rules: validRules(j.rules) ? j.rules : base.rules, settings: saved >= 2 ? st : upgradeLink(leads, st), onboarding: ob,
      nextId: Number.isFinite(j.nextId) ? (j.nextId as number) : 1,
    };
  } catch { return base; }
}

export const nowMs = (s: Pick<State, "clockOrigin">) => SAMPLE_START + (Date.now() - (s.clockOrigin || Date.now()));
export const nowIso = (s: Pick<State, "clockOrigin">) => new Date(nowMs(s)).toISOString();
export const me = (s: State) => s.members.find((m) => m.id === s.me) ?? null;

export type Action = "decide" | "edit" | "rules" | "team" | "keys" | "reset";
/** Mock role permissions, enforced in the browser only. A real product would also enforce them on a server. */
export function can(role: Role | undefined, a: Action): boolean {
  if (role === "admin") return true;
  return role === "rep" && (a === "decide" || a === "edit");
}
export const allowed = (s: State, a: Action) => can(me(s)?.role, a);

export function addAudit(s: State, ref: string, event: string, detail: string, actor?: string, at = nowIso(s)): State {
  const id = (s.audit[s.audit.length - 1]?.id ?? 0) + 1;
  return { ...s, audit: [...s.audit, { id, at, ref, event, detail: detail.slice(0, 300), actor: actor ?? me(s)?.name ?? "System" }].slice(-MAX_AUDIT) };
}
export function addNotice(s: State, title: string, body: string, href?: string): State {
  const id = (s.notices[0]?.id ?? 0) + 1;
  return { ...s, notices: [{ id, at: nowIso(s), title, body, href, read: false }, ...s.notices].slice(0, 40) };
}
export const markStep = (s: State, step: string): State => (s.onboarding.steps[step] ? s : { ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, [step]: true } } });

export function validateLead(f: { name: string; email: string; body: string }): string | null {
  if (!f.name.trim()) return "Enter the lead's name.";
  if (f.name.length > 80) return "Name is too long (max 80 characters).";
  if (!/^[^\s@<>]{1,64}@[^\s@<>]{1,200}\.[A-Za-z]{2,}$/.test(f.email.trim())) return "Enter a valid email address.";
  if (f.body.trim().length < 10) return "The message needs at least 10 characters.";
  if (f.body.length > 2000) return "The message is too long (max 2000 characters).";
  return null;
}
/** A reply may only be approved when it is non-empty, short enough and has no unfilled placeholder. */
export function validateReply(text: string): string | null {
  if (!text.trim()) return "The reply is empty.";
  if (text.length > 2000) return "The reply is too long (max 2000 characters).";
  if (/\[\s*calendar\s+link\s*\]/i.test(text)) return "Replace [calendar link] with a real scheduling link before approving.";
  return null;
}
export function validateRecord(r: CrmRecord): string | null {
  if (!["Sales qualified", "Marketing qualified", "Nurture", "Disqualified"].includes(r.stage)) return "Choose a valid stage.";
  if (r.nextStep.length > 200 || r.nextStep.trim().length < 3) return "Next step needs 3 to 200 characters.";
  if (r.notes.length > 300) return "Notes are too long (max 300 characters).";
  return null;
}
export function validateRules(r: Rules): string | null {
  const n = [r.minEmployees, r.maxEmployees, r.minBudgetUsd, r.hotAt, r.warmAt];
  if (!n.every((v) => Number.isInteger(v) && v >= 0 && v <= 1_000_000)) return "Use whole numbers from 0 to 1,000,000.";
  if (r.minEmployees > r.maxEmployees) return "Minimum company size is above the maximum.";
  if (r.warmAt < 1 || r.hotAt > 100 || r.warmAt >= r.hotAt) return "Thresholds need 1 ≤ Warm < Hot ≤ 100.";
  if (!r.industries.length || !r.regions.length) return "Pick at least one industry and one region.";
  return null;
}
export function validateLink(v: string): string | null {
  return v === "" || /^https:\/\/[^\s<>"']{4,180}$/.test(v) ? null : "Use a link that starts with https://";
}
