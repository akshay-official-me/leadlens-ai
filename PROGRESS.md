# leadlens-ai PROGRESS
Done (2 Dec 2026): upgraded to the PRODUCT-UPGRADE bar: landing, demo sign-in, onboarding, queue, lead detail, history, analytics, scoring preview, activity, simulated team/billing/integrations, settings, palette, shortcuts, share, print, exports. Graphite/lime identity kept.
Done (2 Dec 2026): QA.md items 1-12 on eb4ac21 fixed, with regression tests for 1-5.
Done (2 Dec 2026): QA items 13-16 from the 7c77404 re-test: confirm before replacing a hand-written reply, Regenerate and live draft undoable, undo toast reports kept newer work, 360px chart opens at newest days, e2e waits for the app.
Done (2 Dec 2026): QA items 17 (replace question no longer hidden in the closed own-model panel) and 18 (bad evidence quote is dropped, lead and edits kept), with regression tests.
Done (5 Dec 2026): design audit fixes: queue-first split view (ranked list, verdict, reply drawer) replaces sidebar, First run and 4 cards; top tabs + mobile bottom bar; one score palette with legend; analytics = funnel + time-to-reply vs target; labelled lead actions.
Gates: tsc, lint, 51 unit, build, 36 Playwright (incl. 4 axe, light/dark x 1280/360, all routes) local. Screenshots docs/design-review/ (queue, analytics, lead retaken 5 Dec; qa*/old*/ are history).
Decisions: scoring stays rules; state v3 in localStorage "leadlens:v3" ("leadlens:v1" is deleted, not migrated); roles checked in lib/actions.ts; CRM fields a person sets are pinned across new runs; re-score keeps hand-written drafts; Regenerate/live run ask before replacing one (applyRun refuses unagreed text); undo (lib/actions undoChange) reverts only its own action and logs it; own key cleared when the session changes; demo draft is a labelled template; no email or CRM writes.
Unverified: BYOK against a real provider (mock only); Firefox/WebKit/Lighthouse; screen reader; competitor facts marked unverified in research/COMPETITORS.md.
Deploy: wrangler pages deploy out --project-name leadlens-ai --branch main, then README header check.
Next: QA written PASS on the 5 Dec redesign.

Theme guard (7 Dec): theme script moved from a hand-written <head> to the top of <body>; ThemeKeeper re-applies it without eval; browser tests serve out/ with public/_headers.
