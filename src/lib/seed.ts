// Deterministic sample workspace: today's inbox plus two weeks of already-reviewed leads. All of it is fictional.
import { decideCrm, decideReply, makeRec } from "./actions";
import { DEFAULT_RULES, LEADS, SAMPLE_OWNERS, type Lead } from "./data";
import { emptyState, type Member, type State } from "./db";

export const MEMBERS: Member[] = [
  { id: "m-rhea", name: "Rhea Kapoor", email: "rhea@calloway.example", role: "admin", status: "active" },
  { id: "m-dan", name: "Dan Whitaker", email: "dan@calloway.example", role: "rep", status: "active" },
  { id: "m-mina", name: "Mina Osei", email: "mina@calloway.example", role: "viewer", status: "active" },
];

type T = [subject: string, body: string, budget?: string];
const PAST: T[] = [
  ["Proposal for lifecycle marketing", "We need a proposal for lifecycle email and paid social. Budget is about $9,000 per month and we want to decide by the end of the month.", "$9,000 per month"],
  ["Pricing question", "Could you share pricing for SEO support? We are planning for Q1, no rush."],
  ["Discovery call this week?", "Our launch is close and the deadline is tight. Can we book a discovery call this week? Budget around $14,000 monthly."],
  ["Content help", "Do you do content marketing for small teams? Just looking around for now."],
  ["Retainer enquiry", "We are interested in a retainer for demand generation. Please send case studies."],
  ["Guaranteed ranking offer", "We offer guaranteed #1 ranking and backlinks at cheap price."],
];
const WHO: [string, string, string, string][] = [
  ["Nadia Brooks", "nadia", "lanternledger.example", "Head of Growth"], ["Owen Price", "owen", "fernway-learning.example", "Marketing Manager"], ["Sofia Marchetti", "sofia", "copperline.example", "CMO"],
  ["Liam Chen", "liam", "mistral-metrics.example", "Founder"], ["Grace Holt", "grace", "harbourgate.example", "Director of Marketing"], ["Theo Vance", "theo", "northpeak.example", "Owner"],
  ["Amara Diallo", "amara", "quillhq.example", "CEO"], ["Felix Braun", "felix", "kestrelcloud.example", "Growth Lead"],
];
const COUNT = 22;
function pastLeads(): Lead[] {
  return Array.from({ length: COUNT }, (_, i) => {
    const [name, user, domain, role] = WHO[i % WHO.length];
    const [subject, body, budget] = PAST[(i * 5 + Math.floor(i / 6)) % PAST.length];
    const day = 17 + Math.floor((i * 14) / COUNT);
    return { id: `H-${String(i + 1).padStart(2, "0")}`, channel: i % 3 === 0 ? "email" : "form", received: `2026-11-${day} ${String(8 + (i % 9)).padStart(2, "0")}:${String((i * 17) % 60).padStart(2, "0")}`, name, email: `${user}@${domain}`, company: "", role, subject, body, budget };
  });
}

export function seedState(): State {
  let s: State = { ...emptyState(), seeded: true, clockOrigin: Date.now(), members: MEMBERS, rules: DEFAULT_RULES, integrations: {}, me: MEMBERS[0].id };
  const past = pastLeads();
  for (const l of [...LEADS, ...past]) {
    const rec = makeRec(l, s.rules, `${l.received.replace(" ", "T")}:00.000Z`, s.settings.sender, s.settings.link);
    const owner = SAMPLE_OWNERS[l.id] ?? rec.owner;
    s = { ...s, leads: { ...s.leads, [l.id]: { ...rec, owner, record: { ...rec.record, owner }, company: rec.company || rec.run.enrichment.company?.name || "" } }, order: [...s.order, l.id] };
  }
  // Replay review decisions for the past leads, with sample timestamps after each arrived.
  past.forEach((l, i) => {
    const who = MEMBERS[i % 2];
    const delayH = [1, 2, 3, 6, 20, 30][i % 6];
    const at = new Date(Date.parse(`${l.received.replace(" ", "T")}:00Z`) + delayH * 3_600_000).toISOString();
    s = { ...s, me: who.id, clockOrigin: Date.now() };
    const cur = s.leads[l.id];
    s = { ...s, leads: { ...s.leads, [l.id]: { ...cur, owner: who.name, record: { ...cur.record, owner: who.name } } } };
    if (cur.run.reply !== null) s = decideReply(s, l.id, i % 7 === 3 ? "rejected" : "approved").s;
    s = decideCrm(s, l.id, "approved").s;
    const done = s.leads[l.id];
    s = { ...s, leads: { ...s.leads, [l.id]: { ...done, record: { ...done.record, createdAt: at }, reply: done.reply && { ...done.reply, at }, crm: done.crm && { ...done.crm, at } } }, audit: s.audit.map((a) => (a.ref === l.id ? { ...a, at } : a)) };
  });
  const audit = [...s.audit].sort((a, b) => a.at.localeCompare(b.at)).map((a, i) => ({ ...a, id: i + 1 }));
  return {
    ...s, me: null, clockOrigin: Date.now(), audit, onboarding: { dismissed: false, steps: {} },
    notices: [
      { id: 2, at: "2026-12-01T12:50:00.000Z", title: "Hot lead waiting", body: "Priya Anand is past the sample reply target.", href: "/app/lead/?id=L-01", read: false },
      { id: 1, at: "2026-12-01T11:48:00.000Z", title: "New RFP", body: "Kestrel Cloud asks for a proposal by Friday.", href: "/app/lead/?id=L-06", read: false },
    ],
  };
}
