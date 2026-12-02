# leadlens-ai PROGRESS
Done (2 Dec 2026): upgraded to the PRODUCT-UPGRADE bar: landing, demo sign-in, onboarding, queue, lead detail, history, analytics, scoring preview, activity, simulated team/billing/integrations, settings, palette, shortcuts, share, print, exports. Graphite/lime identity kept.
Done (2 Dec 2026): QA.md items 1-12 on eb4ac21 fixed, with regression tests for 1-5.
Gates: lint, tsc, 47 unit, build, 29 Playwright (incl. 4 axe, light/dark x 1280/360, all routes). Screenshots docs/design-review/ (older ones in old*/).
Decisions: scoring stays rules; state v3 in localStorage "leadlens:v3" ("leadlens:v1" is deleted, not migrated); roles checked in lib/actions.ts; CRM fields a person sets are pinned across new runs; re-score keeps hand-written drafts, Regenerate/live run replace the draft only; undo (lib/actions undoChange) reverts only its own action and logs it; own key cleared when the session changes; demo draft is a labelled template; no email or CRM writes.
Unverified: BYOK against a real provider (mock only); Firefox/WebKit/Lighthouse; screen reader; competitor facts marked unverified in research/COMPETITORS.md.
Deploy: wrangler pages deploy out --project-name leadlens-ai --branch main, then README header check.
Next: fix QA item 13 (hand-written reply replaced without warning), see QA.md; then re-check.
