# leadlens-ai PROGRESS
Done (2 Dec 2026): upgraded to the PRODUCT-UPGRADE bar: landing, demo sign-in, onboarding, queue, lead detail, history, analytics, scoring preview, activity, simulated team/billing/integrations, settings, palette, shortcuts, share, print, exports. Graphite/lime identity kept.
Done (2 Dec 2026): QA.md items 1-12 on eb4ac21 fixed, with regression tests for 1-5.
Done (2 Dec 2026): QA items 13-16 from the 7c77404 re-test: confirm before replacing a hand-written reply, Regenerate and live draft undoable, undo toast reports kept newer work, 360px chart opens at newest days, e2e waits for the app.
Gates: lint, tsc, 50 unit, build, 32 Playwright (incl. 4 axe, light/dark x 1280/360, all routes) local and 3x on live. Screenshots docs/design-review/ (older ones in old*/).
Decisions: scoring stays rules; state v3 in localStorage "leadlens:v3" ("leadlens:v1" is deleted, not migrated); roles checked in lib/actions.ts; CRM fields a person sets are pinned across new runs; re-score keeps hand-written drafts; Regenerate/live run ask before replacing one (applyRun refuses unagreed text); undo (lib/actions undoChange) reverts only its own action and logs it; own key cleared when the session changes; demo draft is a labelled template; no email or CRM writes.
Unverified: BYOK against a real provider (mock only); Firefox/WebKit/Lighthouse; screen reader; competitor facts marked unverified in research/COMPETITORS.md.
Deploy: wrangler pages deploy out --project-name leadlens-ai --branch main, then README header check.
Next: no blocker (QA PASS on 034e479); fix minor QA items 17 (invisible dialog) and 18 (bad quote).
