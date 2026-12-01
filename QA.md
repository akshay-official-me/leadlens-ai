# QA: leadlens-ai 903ca04 re-review (1 Dec 2026, QA Engineer 2)

**Verdict: PASS. Functional/security PASS; Design review: no generic AI look: PASS.** Live https://leadlens-ai.pages.dev checked against a clean clone of 903ca04.

## Earlier FAIL items, verified on live
| Earlier finding | Result |
|---|---|
| CSP `connect-src` allowed any https | FIXED: `'self' https://api.openai.com https://api.anthropic.com https://generativelanguage.googleapis.com` (no localhost). Note: the first curl right after deploy still showed the old CSP (stale edge copy); 3 later curls and a cache-busted one show the new one. |
| `[calendar  link]` / `[ calendar link ]` approved | FIXED: space, tab, newline and case variants all blocked. `[calendar-link]`, `(calendar link)`, `[cal link]` are not the placeholder and approve, as intended. Empty reply still blocked. |
| Hero score 82 matched no lead | FIXED: hero is "Today's queue, ranked by the same rules": 100/100/76/65/21 equal the lead list and score panel. |
| 1280 first view empty | FIXED: top lead (Priya Anand, 100) is selected and fully scored at first paint. |
| 360px detail 1,700px off screen | FIXED: tapping L-04 puts its heading 37px from the viewport top (scrollY 1816); no horizontal overflow; no target under 44px (only the 1px skip-link, visually hidden). "Add your own lead" is now collapsed below the list. |
| Sibling look (flowpilot-ai) | FIXED, see design review. |

## Functional / security (re-run)
- Clean clone: npm ci, build, lint, 27 unit pass. e2e 16/16 on the clean build and 16/16 against live (includes axe 0 violations, light/dark x 1280/360, all tabs).
- Own probes on live: CSV injection safe (`=HYPERLINK`, `+1@`, `-2+3+cmd|`, `@cmd` all exported with a leading `'`); XSS `<img onerror>` renders as text, 0 dialogs; 0 console errors; 0 external requests in demo mode; typed BYOK key not in localStorage/sessionStorage; only localStorage key is `leadlens:v1`.
- Gates, scoring, spam and job-seeker handling and sample labelling were re-checked by the e2e suite; unchanged since my earlier PASS.

## Design review: no generic AI look: PASS
Screenshots (mine): docs/design-review/qa-{1-landing,2-lead-score,3-crm-export,4-audit}-{1280,360}-{light,dark}.png. Earlier FAIL shots are in old/ and old-v1/; the developer's own shots are v2-*.

- **Identity:** graphite hero with lime signal, porcelain-blue-grey paper, Instrument Serif display with italic "and why.", Schibsted Grotesk body, Plex Mono labels. The hero is a ranked queue of stacked fit/intent/urgency bars driven by real data, and the score is a ring dial. Nothing is decorative filler.
- **Dark theme** is designed (near-black teal, lime accents), not inverted; light and dark both keep the graphite hero.
- **Copy:** specific (Calloway Growth Studio, Tidewater Pay, Ostrava Logistics s.r.o.), sample data labelled everywhere. No emoji icons, no lorem.
- **Layout:** underline tabs, serif card titles, left-accent selected row; 360 view stacks cleanly with the headline readable and the queue intact.
- **Sibling comparison (all demos):**

| Demo | Paper / primary | Fonts |
|---|---|---|
| docuchat-ai | warm grey / burgundy | Albert Sans, Literata, Spline Mono |
| supportpilot-ai | warm cream / forest green | DM Sans, Fraunces, DM Mono |
| invoicedesk-ai | pale green-grey / deep teal | IBM Plex Sans, Source Serif, Plex Mono |
| insightboard-ai | warm cream / navy | Hanken, Fraunces, JetBrains Mono |
| flowpilot-ai | warm cream / dark green, vermilion accent | Bricolage, Instrument Sans, Plex Mono |
| **leadlens-ai** | **cool porcelain / graphite, lime** | **Instrument Serif, Schibsted, Plex Mono** |

  leadlens is now the only cool-toned, lime-accented demo with a data-driven hero and no dotted-grid card. Its only overlaps are the shared Plex Mono for small labels (flowpilot, invoicedesk) and the general "serif + sans + mono" pairing used by several siblings. Not read as a sibling of any of them. Closest in mood is invoicedesk-ai (cool grey-green paper); the lime on graphite keeps them apart.
- Nits (non-blocking): serif logo and "Add your own lead" look slightly tight in letter-spacing (e.g. "Lead.Lens" at 360); one more shared-token check across the family would help if more demos are added.

## Not verified
Real BYOK call to a provider; Firefox/WebKit; Lighthouse; reduced-motion; keyboard-only walkthrough beyond axe.

---
# QA: leadlens-ai 37a1d8c (reviewed 1 Dec 2026, QA Engineer 2)

**Verdict: FAIL (design only). Functional and security: PASS.** Design review FAIL blocks shipping per DESIGN-BAR.md. Fixes below are small.

## Live availability
https://leadlens-ai.pages.dev returned Cloudflare 522 on 3 curls at 18:16 UTC (DNS resolved). It returned 200 with all headers a few minutes later and stayed up (e2e + probes ran against it). Propagation, not a persistent fault.

## Functional / security (live + clean clone of 37a1d8c)
| Check | Result |
|---|---|
| Clean clone: npm ci, build (NODE_ENV=production), lint, 27 unit, 9 e2e + 4 axe | PASS (13/13 e2e) |
| Same e2e suite against the live URL | PASS 13/13 |
| axe: light/dark x 1280/360, all tabs | 0 violations |
| Score breakdown /40 /40 /20 with reasons; points add up (L-01: 15+15+10, 20+15+5, 12+8 = 100) | PASS, all 8 leads checked |
| Spam (L-05) and job seeker (L-08) disqualified, no reply drafted | PASS |
| Agent trace (enrich, score, draft_reply, crm_record), enrichment labelled SAMPLE, "template, not an LLM", demo labelled "not an LLM" | PASS |
| Separate approval gates: reply and CRM record each need their own click; reject writes nothing | PASS |
| Empty reply blocked; `[calendar link]` in any case (`[Calendar Link]`, `[CALENDAR LINK]`) blocked | PASS |
| Export contains only approved records; empty states for export and audit log | PASS |
| CSV injection: name `=HYPERLINK(...)`, email `+1@...`, edited next step `-2+3+cmd\|...` all exported with a leading `'` | PASS |
| XSS: `<img onerror>` / `<script>` in lead text render as text, 0 dialogs, 0 console errors | PASS |
| No email sending, no network calls in demo mode (0 external requests) | PASS |
| BYOK key not in localStorage/sessionStorage; providers hard-coded to OpenAI, Anthropic, Google | PASS (real BYOK call not run) |
| Security headers present: nosniff, X-Frame-Options DENY, Referrer-Policy, CSP | PASS |

### Fixes (functional, small)
1. **CSP `connect-src` is `'self' https: http://localhost:* http://127.0.0.1:*`**: any https host. Code only calls the 3 providers (src/lib/llm.ts). Set `connect-src 'self' https://api.openai.com https://api.anthropic.com https://generativelanguage.googleapis.com` (keep localhost only if needed), as docuchat-ai did.
2. **Placeholder check is exact-match** (src/lib/store.ts:34). `[calendar  link]` (two spaces) and `[ calendar link ]` approve. Use `/\[\s*calendar\s+link\s*\]/i`.
3. Nit: the hero card shows "score 82 · Hot", which matches no lead (L-01 is 100). Label it "Illustration" or use a real value.

## Design review: no generic AI look: FAIL
Screenshots: docs/design-review/v1-{1-landing,2-lead-score,3-crm-export,4-audit}-{1280,360}-{light,dark}.png (older shots in old/).

What is good: custom SVG logo and pipeline illustration, real specific copy (Calloway Growth Studio, Tidewater Pay), score bars with reasons, designed dark theme (not inverted), no emoji icons, 44px targets, no overflow.

Why it FAILS:
1. **Looks like a sibling of flowpilot-ai** (the Tech Lead asked to flag this). Same warm paper (#f4efe7 vs #f3efe6), same vermilion accent, same Bricolage Grotesque display font, same dotted-grid hero card with a mono eyebrow and a dashed-arrow pipeline illustration, same pill-tab row. supportpilot-ai shares the palette family too. A viewer would read these as one template.
2. **360px: selecting a lead shows nothing.** The lead list, then the "Add your own lead" form, stack above the detail. After tapping L-01, scrollY is 542 while the detail starts at 2207, so the score and drafts are about 1,700px off screen (page height 4413). This is the same stacking problem docuchat-ai failed on earlier. Tab row also clips "Impact example" (scrolls, no visible hint).
3. **1280 landing is empty on the right**: "Pick a lead…" with nothing selected; the product's value (score) is not visible until a click.

### Concrete design fixes
- Give leadlens its own identity: change the display face (e.g. a serif or a condensed grotesque, not Bricolage), pick a distinct palette (e.g. cool ink-blue or graphite with one signal colour; `--accent` is already blue and unused as the lead), a different hero (no dotted card, no dashed pipeline). Make the score dial/bars the visual signature.
- Auto-select the highest-score lead on load so the 1280 view shows a full score at first paint.
- 360: on lead tap, scroll the detail into view (or open it as a sheet/route); move "Add your own lead" below the detail or into a collapsible; add a fade/arrow hint on the tab row.
- Re-run QA after the change; functional gates above should still hold.

## Not verified
Real BYOK call to any provider; Firefox/WebKit; Lighthouse (not requested, not run); reduced-motion; keyboard-only walkthrough beyond axe; live 522 root cause (resolved on its own).
