import { STAGES, type CrmRecord } from "./crm";
export type Gate = "approved" | "rejected";
export type Decision = { reply?: Gate; replyText?: string; crm?: Gate; record?: CrmRecord; at: string };
export type AuditEntry = { id: number; at: string; ref: string; event: string; detail: string };
export type State = { v: 1; decisions: Record<string, Decision>; audit: AuditEntry[]; onboarded: boolean };
export const KEY = "leadlens:v1";
export const MAX_AUDIT = 500;
export const emptyState = (): State => ({ v: 1, decisions: {}, audit: [], onboarded: false });

export function parseState(raw: string | null): State {
  if (!raw) return emptyState();
  try {
    const j = JSON.parse(raw);
    if (j?.v !== 1 || typeof j.decisions !== "object" || j.decisions === null || !Array.isArray(j.audit)) return emptyState();
    return { v: 1, decisions: j.decisions, audit: j.audit.slice(-MAX_AUDIT), onboarded: !!j.onboarded };
  } catch { return emptyState(); }
}
export function addAudit(s: State, ref: string, event: string, detail: string, at = new Date().toISOString()): State {
  const id = (s.audit[s.audit.length - 1]?.id ?? 0) + 1;
  return { ...s, audit: [...s.audit, { id, at, ref, event, detail: detail.slice(0, 300) }].slice(-MAX_AUDIT) };
}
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
  if (!(STAGES as readonly string[]).includes(r.stage)) return "Choose a valid stage.";
  if (r.nextStep.length > 200 || r.nextStep.trim().length < 3) return "Next step needs 3 to 200 characters.";
  if (r.notes.length > 300) return "Notes are too long (max 300 characters).";
  return null;
}
