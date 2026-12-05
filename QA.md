# QA — leadlens-ai auto-deploy (2026-12-05) — **PASS**
Reviewer: QA & Security Engineer · commit `6877c43` · live https://leadlens-ai.pages.dev

| Check | Result |
|---|---|
| Action run | [push to main](https://github.com/akshay-official-me/leadlens-ai/actions/runs/47541622951): build + deploy succeeded, first attempt; 51 unit, 34 e2e |
| Live | 200; CSP (matches public/_headers), nosniff, X-Frame-Options, Referrer-Policy; home page identical to this run's deployment; all home-page scripts 200 |
| Live smoke | demo sign-in → workspace |
| Security | PR runs get no secrets (deploy gated to push on main); token permission read-only; no secret patterns or .env files in history; npm audit 0 |

Shared workflow findings: /data/portfolio/_qa/autodeploy-QA-2026-12-05.md

---

# QA: leadlens-ai 526d8e8, re-check of 17 and 18 (2 Dec 2026, QA Engineer 2)

**Verdict: PASS.** Items 17 and 18 are fixed on live. No new defects found. No app code changed.
Live https://leadlens-ai.pages.dev matches a clean-clone build of 526d8e8: 62 of 65 files (build ID masked, RSC .txt excluded); the other 3 are build-ID-named manifests. GitHub `main` is 526d8e8.

| # | Result | Evidence (own script on live, Chromium; own model mocked at api.openai.com) |
|---|---|---|
| 17 | **FIXED** | 360 light and dark (touch taps) and 1280 light and dark: reply typed mid-run, panel closed, then the answer arrives. The question opens fully on screen (336 px wide at 360). Keep and Esc keep the text; Replace then Undo restores it; the page stays usable. Browser Back with the question open leaves no dialog behind. No console errors, key not stored. `docs/design-review/qa6-17-panel-closed-360{,-dark}.png` |
| 18 | **FIXED** | 158 quotes across the saved leads set to a number, null, object, array, boolean and `{toLowerCase:1}`: both lead pages tried, overview, queue, history, analytics, activity, settings and landing load with no error screen or page error. 30 leads, edited draft, approved reply, CRM next step and audit entries are all unchanged. |

**Regression:** clean clone `npm ci`, lint, `tsc`, 51 unit, build, 34/34 Playwright locally (incl. 4 axe), `npm audit` 0 (`NODE_ENV` unset). Live Playwright 34/34, one run. Live security headers present; `/.env` and `/.git/config` 404; no key patterns in the new diff.
**Not verified:** own-key drafting against a real provider (mock only), Firefox/WebKit, real phones (touch emulated), screen reader, Lighthouse. Design review not repeated beyond the dialog shots (no style changes).

---

# QA: leadlens-ai 034e479, third pass (2 Dec 2026, QA & Security Engineer)

**Verdict: PASS.** Items 13-16 are fixed on live. No blocker; two minor defects remain (17, 18).
**Design review: no generic AI look: PASS.** Live https://leadlens-ai.pages.dev; the JS chunks referenced by the landing page (8) and the lead page (11) match a clean-clone build of 034e479 byte for byte.

## Items 13-16 on live
| # | Item | Result |
|---|---|---|
| 13 | Hand-written reply replaced without warning | **FIXED**, details below. |
| 14 | Palette reset test race | **FIXED.** 8/8 repeats, and passed in 3 full live runs. |
| 15 | 360px chart opens at oldest days | **FIXED.** Opens scrolled fully right; newest point and series labels visible. |
| 16 | Undo says "Undone" when leads were skipped | **FIXED.** Apply rules, reject one changed lead in a second tab, Undo: "Undone, except newer changes on 1 lead, which were kept." Rejection kept, rules restored. |

### Item 13 (own model mocked at api.openai.com)
| Case | Result |
|---|---|
| Regenerate on a hand-written reply | Asks first. Esc, Keep, and Enter on the default focus (Close) keep the text. Replace then Undo restores it; survives reload. Unedited drafts regenerate without asking, with Undo. |
| Own-model run on a hand-written reply | Asks before anything is sent (0 requests). Keep sends nothing; Replace then Undo restores the text. |
| Text typed while the model drafts | Asks when the answer arrives; Keep and Esc keep it; Replace then Undo restores it. Typing more after agreeing asks again. Typing in a second tab also asks. |
| Message changed mid-run (no automated test) | Draft untouched, "The message changed while the model was drafting" with Try again; retry works, and asks first if the reply was hand-written. |
| Decided, left the page, or 401 mid-run | Rejection kept with a notice; leaving cancels and keeps the draft; retry after 401 asks again. |
| Undo after typing on the new draft | Newer text kept, and the toast says so. |

## Open, minor (not blocking)
| # | Finding | File and suggested fix |
|---|---|---|
| 17 | **Invisible dialog freezes the lead page.** Own key: Run with my model, type in the reply, close "Draft with your own model" before the answer arrives. The confirm opens as a modal inside the closed panel (0 x 0), so nothing can be clicked or tapped. Esc recovers on a keyboard; on a phone only a reload. No text is lost. Reproduced at 1280 and 360 (`docs/design-review/qa5-defect17-invisible-dialog-360.png`). Not blocking: needs three steps in own-key mode and loses nothing, but fix it next. | `src/components/app/pages/lead.tsx`: render `LiveRun`'s `ReplaceDialog` outside the `<details>` (portal or lift the state), or open the panel when `ask` is set. Add an e2e step that closes the panel mid-run. |
| 18 | **Damaged evidence quote shows the error screen** (carried over). A non-string `quote` in saved data breaks that lead's page. | `src/lib/db.ts` `part()`: also require `i.quote === undefined \|\| typeof i.quote === "string"`, so the bad row is dropped like other damaged rows. |

**Why 18 is not blocking:** the app only writes string quotes, so it takes hand-edited or externally damaged storage. It is contained to that lead's page (another lead, overview, queue, history, analytics, activity and settings render), nothing executes or leaks, and Reset demo data on the error screen recovers (verified). The cost: Try again cannot help, and Reset discards the visitor's demo edits.

## Regression pass
| Area | Result |
|---|---|
| Clean clone | `npm ci`, build, lint, `tsc`, 50 unit, 32/32 Playwright locally (incl. 4 axe): pass. `npm audit` 0. (`NODE_ENV` unset.) |
| Live Playwright | 32/32 in each of 3 runs (2 workers), axe included. |
| 360 / 1280, light and dark | Landing, sign-in, app routes and the new dialog: no horizontal overflow, no console errors. |
| Security | CSP, nosniff, DENY, referrer policy, 404 on live. No external requests in the demo walk. Own key not in local or session storage after a run. No key-like strings in the tree or new commits. Only `dangerouslySetInnerHTML` is the theme script. |
| Not re-run by hand | CSV, share page and BYOK markup checks: that code is unchanged since 7c77404; covered only as far as the test suites go. |

## Design review: no generic AI look: PASS
- Fresh screenshots of 034e479: `docs/design-review/qa5-{1-landing,2-queue,3-lead,4-analytics,5-replace}-{light,dark}-{1280,360}.png` (checked as contact sheets).
- Graphite and lime identity and type system unchanged; the new confirm dialog uses them, with plain, specific wording.

## Not verified
Own-key drafting against a real provider (mock only); Firefox and WebKit; Lighthouse; screen reader; real print output and PDF; competitor facts in `research/COMPETITORS.md`. The developer's saved screenshots were not compared (the qa5 set is current).

---

# QA: leadlens-ai 7c77404, re-test of the eb4ac21 FAIL (2 Dec 2026, QA & Security Engineer)

**Verdict: FAIL.** All 12 reported items are fixed on live. One blocker remains (13): a hand-written reply is still silently lost on Regenerate and on an own-model run.
**Design review: no generic AI look: PASS.** Live https://leadlens-ai.pages.dev; the 8 JS chunks referenced by the landing page match a clean-clone build of 7c77404 byte for byte.

## Blocker
| # | Defect (reproduced on live) | File and suggested fix |
|---|---|---|
| 13 | **Regenerate replaces a hand-written draft with one click:** no confirm, no toast, no Undo, and Ctrl+Z did not bring it back. **"Run with my model" does the same**, including text typed while the request was still running (mocked provider); its toast only says the draft is ready. This is silent loss of work: keeping CRM edits and keeping drafts on re-score is right, but a button name is not a warning. | `src/components/app/pages/lead.tsx` `regen` and `LiveRun.go`: when the current draft differs from the generated one (`handWritten` in `lib/actions.ts`), ask "Replace your edited reply?" first; also make both undoable (`act(..., "Reply regenerated", true)`, same for `applyRun`; `undoChange` already restores draft and run). For the live run, check the latest draft when the answer arrives, or make the box read-only while drafting. |

## The 12 items
| # | Item | Result on live |
|---|---|---|
| 1 | Regenerate wipes CRM edits | **FIXED.** Stage, next step and notes survive two Regenerates; notes survive an own-model run. |
| 2 | Rules overwrite drafts | **FIXED.** Draft and CRM edits kept after Apply rules (score 76 to 88) and after "Edit and re-score"; preview says so. |
| 3 | Undo rolls back everything | **FIXED.** Later star kept; reply approved after a CRM rejection kept; later invite kept on member undo; rules and key revoke undo; "undone" audit entry. |
| 4 | Palette reset without confirm | **FIXED.** Opens the dialog; a second Enter did not delete. |
| 5 | Key survives sign-out | **FIXED.** Empty after sign-out to Mina or Dan, and after reset. |
| 6 | 360px chart unreadable | **FIXED.** 560px chart in a focusable box, keyboard scrolls, page stays 360px, end labels clear the line. |
| 7 | 360px stacked filters | **FIXED.** "Filters and sort" button with changed count; first lead on the first screen. |
| 8 | Drawer focus | **FIXED.** Focus moves in, page behind is not reachable, Esc closes and returns focus. |
| 9 | Viewer "Add a lead" | **FIXED.** Not offered on overview or in the palette. |
| 10 | Old `leadlens:v1` data | **FIXED.** Removed at sign-in; README states it. |
| 11 | Activity links 15px | **FIXED.** 44 x 44px. |
| 12 | e2e baseURL and row race | **FIXED** (both). A new test race appeared, see 14. |

## Minor, not blocking
| # | Finding | File and suggested fix |
|---|---|---|
| 14 | "palette reset asks before deleting" failed 3 of 6 runs against live (passes locally). It presses Ctrl+K before the app is ready; after waiting for the page heading the same steps worked 6/6. | `e2e/app.spec.ts` `signIn` or that test: wait for the `h1` before the key press. |
| 15 | 360px chart opens scrolled to the oldest days, so the newest point and the series labels are off screen until scrolled. "Show the numbers" is there. | `charts.tsx` LineChart: start scrolled to the right, or add a small legend. |
| 16 | By code only: Undo says "Undone" even when some leads were skipped because they were decided since. Skipping is the right choice. | `lib/actions.ts` `undoChange`: report the skipped count in the toast. |

## Regression pass
| Area | Result |
|---|---|
| Clean clone | `npm ci`, build, lint, `tsc`, 47 unit, 29/29 Playwright locally (incl. 4 axe, light/dark x 1280/360): pass. `npm audit` 0. (`NODE_ENV` must be unset, or dev tools are skipped.) |
| Live Playwright | 28/29 with 2 workers, axe included; the failure is 14. |
| 360 / 1280, light and dark | Landing, sign-in and all app routes: no horizontal overflow, no console errors, no undersized controls found at 360. |
| Core flows | Sign-in, sign-out, sign back in, signed-out redirect, viewer read-only, CRM approval survives reload; the rest through Playwright. |
| Security | CSP, nosniff, DENY, referrer policy, 404 on live. Demo walk: no external requests. Mocked model markup did not execute; key sent only to api.openai.com and not stored; 401 shows retry. Queue CSV formula cells prefixed, activity CSV clean. Share page: no email, message or inputs, no storage writes, junk link rejected. |
| Damaged data | Junk, `null`, wrong shape: fresh workspace. Bad evidence quote still shows the "Something went wrong" screen; five other field corruptions render. |

## Design review: no generic AI look: PASS
- Fresh screenshots of 7c77404: `docs/design-review/qa4-{1-landing,2-queue,3-lead,4-analytics}-{light,dark}-{1280,360}.png` (spot-checked).
- Graphite and lime identity, serif display with grotesk and mono, data-driven hero, designed dark theme, specific sample copy; no gradient hero, emoji or filler. The new filter button and chart keep the same system.

## Not verified
Own-key drafting against a real provider; Firefox and WebKit; Lighthouse; screen reader; real print output and PDF; competitor facts in `research/COMPETITORS.md`. The developer's saved screenshots were not retaken (the qa4 set above is current).

---

# QA: leadlens-ai eb4ac21, upgraded build (2 Dec 2026, QA & Security Engineer)

**Verdict: FAIL.** Security headers, gates and tests pass, but users can silently lose work (1-3), reset has an unconfirmed path (4) and the API key survives sign-out (5).
**Design review: no generic AI look: PASS.** Live https://leadlens-ai.pages.dev checked against a clean clone of eb4ac21 (the 8 JS chunks referenced by the landing page match byte for byte).

## Must fix (all reproduced on live)
| # | Defect | File and suggested fix |
|---|---|---|
| 1 | **Regenerate wipes CRM record edits.** L-04: set stage Nurture, own next step and notes, press Regenerate (a reply button): all three revert, stage back to "Sales qualified", no warning. "Run with my model" does the same to notes. | `src/lib/actions.ts` `fromRun`: `regenerate` and `applyRun` should replace only run and draft and keep `l.record`. |
| 2 | **Applying scoring rules overwrites hand-written drafts** on every open lead whose score or tier moves (L-04 edited reply replaced by the template). By code, CRM edits go too. The preview does not say so. | `actions.ts` `applyRules`/`rerun`: keep user-edited draft and record fields (track an `edited` flag), or list them in the preview as "will be replaced". Re-score should keep them too. |
| 3 | **Undo rolls back the whole workspace.** Archive L-01, star L-04 within 7 s, press Undo on the archive toast: the star is lost. By code, a later approval and its audit entry would be erased the same way. | `src/components/app/workspace.tsx` `useAct` (`update(() => s)`): undo only the leads/fields that action changed, on the latest state, and append an "undone" audit entry. Same pattern for member remove and key revoke. |
| 4 | **Command palette "Reset demo data" runs instantly** (type "reset", Enter): workspace deleted, sent to sign-in. Settings asks "This cannot be undone" first. | `src/components/app/shell.tsx` `PaletteBody`: open the same confirm dialog. |
| 5 | **Own API key survives sign-out.** Rhea enters a key, signs out, Mina (viewer) signs in: the key is still in the field. It is not in storage. | Clear key and set demo mode on sign out (`shell.tsx` UserMenu, `signin.tsx` "Sign out of this browser") and on reset; see `src/lib/ai-settings.tsx`. |

## Should fix (not blocking on their own)
| # | Defect | File and suggested fix |
|---|---|---|
| 6 | 360px analytics: line chart text scales to about 5px, unreadable. At 1280 the "Hot/Warm" end label sits on the line. | `src/components/kit/charts.tsx` LineChart: min width about 520px inside a focusable `overflow-x-auto`, and offset the end label. |
| 7 | 360px queue: six stacked filters push the first lead below the first screen. | `pages/queue.tsx`: collapse selects behind a "Filters" button below `sm`, or use two columns. |
| 8 | Mobile nav drawer is `aria-modal` but focus never moves into it; Tab stays behind it (Esc closes). | `shell.tsx`: use the `Dialog` component, or focus the first link and make the page `inert`. |
| 9 | Viewer: overview "Add a lead" goes to `?new=1` and nothing opens, no explanation. | `pages/overview.tsx`, `shell.tsx` palette: hide or disable without edit rights. |
| 10 | Returning visitor with older data (`leadlens:v1`): gets sign-in and a fresh sample workspace with no notice; the old key stays, even after Reset. | `src/lib/use-db.ts`: remove `leadlens:v1` on seed and reset; add one line to README Limits. |
| 11 | 360px activity: lead ref links are 15px tall. | `pages/activity.tsx`: `inline-flex min-h-11 items-center`. |
| 12 | Tests: `e2e/a11y.spec.ts:17` hardcodes localhost; `e2e/app.spec.ts:104` counts rows before they load (failed on live with 2 workers). | Use the configured `baseURL`; wait for a row before `count()`. |

## Passed
| Area | Result |
|---|---|
| Clean clone | `npm ci`, build, lint, `tsc`, 41 unit, 22 e2e (includes axe, 4 theme/width combinations): all pass. `npm audit` 0. No key patterns in git history. |
| Live e2e | 22/22 with 1 worker, a11y spec pointed at live. With 2 workers: bulk test race (12) and the axe tests hit localhost. |
| Flows (own scripts) | Sign-in, sign-out, sign back in; first-run guide 4/4, hide survives reload; queue tier/channel/sort/status filters; team invite; CRM approval survives reload; signed-out `/app` redirects; viewer cannot approve, archive or save settings. Bulk actions, lead evidence, history export, palette, print and simulated screens via e2e. |
| Damaged data | Junk, `null`, wrong shape: fresh workspace, no page errors. Six field-level corruptions: five render, one (bad evidence quote) shows the "Something went wrong" screen. |
| Security | CSP (`connect-src` self + 3 providers, `frame-ancestors 'none'`; `script-src` allows inline), nosniff, DENY, referrer policy on live. Demo walk: 0 external requests. Markup in lead text and mocked model output did not execute. Queue CSV formula cells prefixed with `'`. Share page: no email, message or inputs, writes no storage, junk link rejected. |
| BYOK (mocked) | One request to api.openai.com with the typed key; key not in storage; 401 shows an error with retry. |
| 360 / 1280, light and dark | No horizontal overflow and no console errors on landing, sign-in and all app routes. |
| Claims | README and on-screen labels match behaviour for templates, sample enrichment, simulated screens, share links and mock-only live mode. Exception: item 10 versus "Reset" restoring a clean sample workspace. |

## Design review: no generic AI look: PASS
- Screenshots: `docs/design-review/qa3-{1-landing,2-queue,3-lead,4-analytics}-{light,dark}-{1280,360}.png`.
- **Identity:** graphite and lime, porcelain paper, Instrument Serif with Schibsted Grotesk and Plex Mono; ranked fit/intent/urgency bars and score ring come from real sample data. No gradient hero, emoji icons or filler.
- **Type and spacing:** consistent across landing and app; dark theme is designed, not inverted.
- **Copy and empty states:** specific, fictional company named, sample and simulated labels everywhere.
- Weak spots are usability at 360px (6, 7), not generic styling.

## Not verified
Own-key drafting against a real provider; Firefox and WebKit; Lighthouse; screen reader; real print output and PDF; competitor facts in `research/COMPETITORS.md`.

---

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
