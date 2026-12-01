# LeadLens AI

**Demo project** (portfolio, MIT). A lead qualifier and CRM-prep agent for a **fictional** agency, Calloway Growth Studio. All leads, companies and people are made up. No real clients, PII or results are behind it.

## What it does
- Eight sample inbound leads (web form and email) plus your own.
- Scores each lead 0-100 on **fit** (40), **intent** (40) and **urgency** (20), with a stated reason for every point, then tiers it Hot / Warm / Cold / Not a lead. Spam and job enquiries are disqualified.
- A visible agent trace: `enrich` → `score` → `draft_reply` → `crm_record`, each step labelled with its source.
- **Two human approval gates**, separate: nothing is "sent" until a reviewer approves the (editable) reply, and no CRM record is added to the export until a reviewer approves the (editable) record. A reply that still contains the `[calendar link]` placeholder cannot be approved.
- Export of approved records as **CSV or JSON** in a CRM-style layout (a file format, not a CRM integration). Cells that could act as spreadsheet formulas are neutralised.
- Audit log (browser localStorage only). A response-time / revenue panel that is an **example** with editable assumptions, not a measurement.
- Light/dark, 360px layout, axe 0 violations in tests.

## Honest about what is real
| Part | What it is |
|---|---|
| Enrichment | **Sample data** keyed on the email domain (`*.example` addresses). No web lookup, no scraping, no third-party data. |
| Scoring | Deterministic, transparent rules in code in both modes. The model never sets a score. |
| Reply draft, demo mode (default) | Fixed **templates** filled with lead details. Not an LLM. |
| Reply draft, bring your own key | Your OpenAI/Anthropic/Gemini key calls the provider directly from your browser to draft the reply. The key lives in memory only, never in storage or a server. **Only mock-tested; never run against a real provider.** |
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
- Enrichment knows seven fictional domains only; other domains show "unfound" and fit stays unverified.
- Live mode is mock-tested only. Firefox, WebKit and Lighthouse were not run.
- The revenue panel's "lift from faster replies" is a placeholder assumption, not a research figure.

## Post-deploy check
After every deploy, confirm the security headers are served (replace `<host>`):
```bash
curl -sI https://<host>/ | grep -iE "^HTTP|content-security-policy|x-frame-options|x-content-type-options"
```
Expect HTTP 200 and all three headers; retry once on a 5xx.

## License
MIT. Built by Akshay Kumar, available for freelance AI and full-stack work.
