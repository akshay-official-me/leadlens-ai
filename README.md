# LeadLens AI

**Demo project** (portfolio, MIT). A lead qualifier and CRM-prep agent for a **fictional** agency, Calloway Growth Studio. All leads, companies and people are made up. No real clients, PII or results are behind it.

Live: https://leadlens-ai.pages.dev (click "Open the live demo", pick a sample teammate).

**Source:** https://github.com/akshay-official-me/leadlens-ai

## What it does
- Multi-page workspace: landing, one-click demo sign-in (admin, sales rep, viewer), a queue-first home (ranked list beside the score verdict, reply in a drawer, a dismissible guide pill), lead detail, history, analytics, scoring rules, activity.
- Scores each lead 0-100 on **fit** (40), **intent** (40) and **urgency** (20), with a reason for every point, a confidence level, and the matched words highlighted in the message. Spam and job enquiries are disqualified.
- A visible run trace: `enrich` → `score` → `draft_reply` → `crm_record`, each step labelled with its source. Edit a message and re-score, or regenerate a template reply.
- **Two separate human approvals**: the reply and the CRM record. The sample workspace uses a booking link on the reserved `.example` domain (it opens nothing); clear it in Settings and replies with the `[calendar link]` placeholder cannot be approved.
- Queue search, filters, sort, stars, bulk assign and archive (only on rows you can see), reply targets by tier on a sample clock, command palette (⌘K) and keyboard shortcuts.
- Scoring rules an admin can edit, with a preview of which open leads would move before applying.
- Exports (queue, CRM, activity and daily CSV; CRM JSON), print/PDF, read-only share links that carry no email address or message.
- Analytics built around the score (inbound-to-CRM funnel, time to reply against each tier target) from the sample workspace, plus a response-time calculator labelled as an **example**.
- Team, billing, integrations/API keys and the activity log are **simulated** and say so on screen.

## Honest about what is real
| Part | What it is |
|---|---|
| Enrichment | **Sample data** keyed on the email domain (`*.example` addresses). No web lookup, no scraping, no third-party data. |
| Scoring | Deterministic, transparent rules in code in both modes. The model never sets a score. |
| Reply draft, demo mode (default) | Fixed **templates** filled with lead details. Not an LLM. |
| Reply draft, bring your own key | Your OpenAI/Anthropic/Gemini key calls the provider directly from your browser to draft the reply. The key lives in memory only, never in storage or a server. **Only mock-tested; never run against a real provider.** |
| Streaming effect | Regenerate reveals the finished template text gradually. No model is generating it. |
| Accounts, roles, team, billing, integrations | Simulated in the browser. Roles are not a security boundary. |
| Share links | The summary travels in the link, unsigned; anyone can alter it. The page says so. |
| "Send" | The demo has no email sending. Approving a reply records it in the audit log. |

## Architecture
```mermaid
flowchart LR
  L[Inbound lead] --> E[Enrich: sample data]
  E --> S[Score: rules]
  S --> D[Draft reply: template or your LLM]
  S --> R[CRM record]
  D --> H1{Approve reply}
  R --> H2{Approve record}
  H2 --> X[CSV / JSON export]
  H1 --> A[Audit log]
  H2 --> A
```

## Run it
```bash
export NODE_ENV=development && npm i
npm run dev            # http://localhost:3000
npm run lint && npm test && npm run build && npm run e2e
```
Static export: the site is `out/`.

## Limits
- The scoring rules are keyword and sample-table based. They will miss unusual wording; they are meant to be explainable, not clever. The target profile and thresholds are made up.
- Enrichment knows only the built-in fictional domains; other domains show "unfound" and fit stays unverified.
- Data lives in one browser (localStorage). There is no backend, sync or real sign-in.
- Data saved by the first version of this demo is not carried over; it is deleted when the new sample workspace is saved or reset.
- Live mode is mock-tested only. Firefox, WebKit and Lighthouse were not run.
- The revenue panel's "lift from faster replies" is a placeholder assumption, not a research figure.

## Post-deploy check
After every deploy, confirm the security headers are served (replace `<host>`):
```bash
curl -sI https://<host>/ | grep -iE "^HTTP|content-security-policy|x-frame-options|x-content-type-options"
```
Expect HTTP 200 and all three headers; retry once on a 5xx.

## License
MIT. Built by [Akshay Kumar](https://akshay.ceo/), available for freelance AI and full-stack work. Case study: [akshay.ceo/works/leadlens-ai](https://akshay.ceo/works/leadlens-ai/).

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/leadlens-ai/actions). If all pass, the build is deployed to https://leadlens-ai.pages.dev (Cloudflare Pages).
