import { test, expect, type Page } from "@playwright/test";

const KEY = "leadlens:v3";
const signIn = async (page: Page, who = "Rhea Kapoor") => {
  await page.goto("/signin/");
  await page.getByRole("button", { name: new RegExp(`Continue as ${who}`) }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); // the app is ready for keyboard shortcuts
};
const lead = async (page: Page, id: string) => { await page.goto(`/app/lead/?id=${id}`); await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible(); };
const alert = (page: Page) => page.locator("main [role=alert]");

test("landing ranks real sample leads and opens the demo in one click", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("which lead to call first");
  const hero = page.getByRole("list", { name: "Ranked sample leads" });
  await expect(hero.locator("li").first()).toContainText("100");
  await page.getByRole("link", { name: "Open the live demo" }).click();
  await page.getByRole("button", { name: /Continue as Rhea/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("signed-out visitors are sent to sign-in", async ({ page }) => {
  await page.goto("/app/queue/");
  await expect(page).toHaveURL(/\/signin\/$/);
});

test("value flow: reasons, both approval gates, history export, persistence", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-01");
  const trace = page.getByRole("list", { name: "Agent steps" });
  for (const t of ["enrich", "score", "draft_reply", "crm_record"]) await expect(trace).toContainText(t);
  await expect(trace).toContainText("sample data");
  await expect(page.getByText("template, not an LLM").first()).toBeVisible();
  await expect(page.locator("main mark.evidence").first()).toBeVisible();
  await expect(page.getByLabel("Draft reply (editable)")).not.toHaveValue(/\[calendar link\]/);
  await page.getByLabel("Draft reply (editable)").fill("Hi, book here: [ Calendar   Link ]");
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(alert(page)).toContainText("calendar link");
  await page.getByLabel("Draft reply (editable)").fill("Hi Priya, book here: https://cal.example/calloway");
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.getByRole("button", { name: "Reopen reply" })).toBeVisible();
  // approving the reply does not write the CRM record
  await expect(page.getByRole("button", { name: "Approve CRM record" })).toBeVisible();
  await page.getByRole("button", { name: "Approve CRM record" }).click();
  await expect(page.getByRole("button", { name: "Reopen record" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Reopen record" })).toBeVisible();
  await page.goto("/app/history/");
  for (const [name, file] of [[/CRM CSV/, "leadlens-crm.csv"], [/CRM JSON/, "leadlens-crm.json"]] as const) {
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    expect((await dl).suggestedFilename()).toBe(file);
  }
  await page.goto("/app/activity/");
  await expect(page.getByRole("cell", { name: "CRM record approved" }).first()).toBeVisible();
});

test("non-leads get no reply and record edits are validated", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-05");
  await expect(page.getByText(/^No reply drafted:/)).toBeVisible();
  await lead(page, "L-06");
  await page.getByLabel("Next step").fill("x");
  await page.getByRole("button", { name: "Approve CRM record" }).click();
  await expect(page.getByText(/Next step needs/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Reopen record" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reject record" }).click();
  await expect(page.getByRole("button", { name: "Reopen record" })).toBeVisible();
});

test("edit and re-score, then regenerate", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-02");
  await page.getByRole("button", { name: "Edit and re-score" }).click();
  await page.getByLabel("Message").fill("Just saying hello to your team today.");
  await page.getByRole("button", { name: "Save and re-score" }).click();
  await expect(page.getByText("Just saying hello to your team today.")).toBeVisible();
  const box = page.getByLabel("Draft reply (editable)");
  const before = await box.inputValue();
  await page.getByRole("button", { name: "Regenerate" }).click();
  await expect(box).toBeVisible();
  await expect.poll(() => box.inputValue()).not.toBe(before);
});

test("add a lead: validation and XSS-safe rendering", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/?new=1");
  await page.getByRole("button", { name: "Score this lead" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("name");
  await page.getByLabel("Name", { exact: true }).fill("<img src=x onerror=alert(1)>");
  await page.getByRole("dialog").getByLabel("Email").fill("x@kestrelcloud.example");
  await page.getByLabel("Message").fill("We need a proposal and pricing asap <script>alert(1)</script>");
  await page.getByRole("button", { name: "Score this lead" }).click();
  await expect(page).toHaveURL(/id=C-1/);
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.getByText("Kestrel Cloud").first()).toBeVisible();
});

test("bulk actions never touch rows hidden by a filter", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  const rows = page.getByRole("list", { name: "Leads", exact: true }).locator("li");
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  await page.getByLabel("Select all shown").check();
  await expect(page.getByRole("status").filter({ hasText: "selected" })).toContainText(`${all} selected`);
  await page.getByLabel("Search", { exact: true }).fill("tidewater");
  await expect(rows).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "selected" })).toContainText("1 selected");
  await page.getByRole("group", { name: "Bulk actions" }).getByRole("button", { name: "Archive" }).click();
  await page.getByLabel("Search", { exact: true }).fill("");
  await expect(rows).toHaveCount(all - 1);
});

test("queue keyboard: / focuses search, j and k move between leads", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-lead]").first()).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator("a[data-lead]").first()).toBeFocused();
  await page.keyboard.press("j");
  await expect(page.locator("a[data-lead]").nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/lead\/\?id=/);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-lead]").first()).toBeVisible();
  await page.keyboard.press("/");
  await expect(page.getByLabel("Search", { exact: true })).toBeFocused();
});

test("command palette jumps to a page", async ({ page }) => {
  await signIn(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("analytics");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/analytics/);
  await expect(page.getByRole("heading", { level: 1, name: "Analytics" })).toBeVisible();
});

test("scoring rules: preview changes nothing until applied", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/scoring/");
  await page.getByLabel("Hot from (score)").fill("99");
  await page.getByLabel("Warm from (score)").fill("98");
  await page.getByRole("button", { name: "Preview changes" }).click();
  await expect(page.getByText("Not applied yet")).toBeVisible();
  const hot = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).rules.hotAt, KEY);
  expect(await hot()).toBe(70);
  await page.getByRole("button", { name: "Apply rules" }).click();
  await expect.poll(hot).toBe(99);
});

test("sign out then sign in as a viewer stays signed in and is read-only", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin\/$/);
  await page.getByRole("button", { name: /Continue as Mina/ }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/app\/$/);
  await lead(page, "L-01");
  await expect(page.getByRole("button", { name: "Approve reply" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Approve CRM record" })).toBeDisabled();
});

test("share link is read-only, omits the email and says unapproved", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await lead(page, "L-01");
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText(/Share link copied/)).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
  await expect(page.getByText("SAMPLE demo data, unverified.")).toBeVisible();
  await expect(page.getByText("Reply: NOT APPROVED")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("@");
  await expect(page.getByRole("button", { name: /Approve|Reject|Star|Archive/ })).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("SAMPLE demo data, unverified.")).toBeVisible();
  await expect(page.getByText("CRM record: NOT APPROVED")).toBeVisible();
  await page.goto("/share/?d=junk");
  await expect(page.getByText("This share link cannot be read")).toBeVisible();
});

test("printing a lead keeps the sample and not-approved labels", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-01");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText(/SAMPLE data · reply status: NOT APPROVED · CRM record status: NOT APPROVED/)).toBeVisible();
  await expect(page.getByText(/^DRAFT, NOT APPROVED:/)).toBeVisible();
});

test("damaged saved data does not crash", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  for (const bad of ["{oops", '{"v":3,"leads":{"a":null},"order":[null],"members":[null]}']) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, bad]);
    await page.goto("/app/");
    await expect(page).toHaveURL(/\/signin\/$/);
    await page.getByRole("button", { name: /Continue as Rhea/ }).click();
    await expect(page).toHaveURL(/\/app\/$/);
  }
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.leads["L-01"].run = {}; s.audit = 5; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-lead]").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("simulated screens say so and the demo key is not stored in full", async ({ page }) => {
  await signIn(page);
  for (const [path, text] of [["team", /Simulated: sample people/], ["billing", /Simulated: invented plans/], ["integrations", /Simulated: nothing here connects/], ["activity", /Simulated: it is kept/]] as const) {
    await page.goto(`/app/${path}/`);
    await expect(page.getByText(text)).toBeVisible();
  }
  await page.goto("/app/integrations/");
  await page.getByRole("button", { name: "Create demo key" }).click();
  await page.getByLabel("Key name").fill("test");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const key = (await page.locator("dialog code").textContent())!;
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).not.toContain(key);
});

test("impact calculator is labelled an example and validates input", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/analytics/");
  await expect(page.getByText("EXAMPLE, not a measurement")).toBeVisible();
  await page.getByLabel("Inbound leads per month").fill("abc");
  await expect(page.getByText(/Enter numbers only/)).toBeVisible();
});

test("own-key mode: asks for a key, drafts through a mocked provider, never stores the key", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ choices: [{ message: { content: '{"reply":"Mocked model reply. [calendar link]"}' } }] }) }));
  await signIn(page);
  await lead(page, "L-01");
  await page.getByText("Draft with your own model").click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByText("Enter your API key first.")).toBeVisible();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByLabel("Draft reply (editable)")).toHaveValue(/Mocked model reply/);
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("sk-test");
});

test("360px: no horizontal overflow on any page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const fits = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  };
  for (const p of ["/", "/signin/"]) await fits(p);
  await signIn(page);
  for (const p of ["", "queue/", "lead/?id=L-01", "history/", "analytics/", "scoring/", "activity/", "team/", "integrations/", "billing/", "settings/"]) await fits(`/app/${p}`);
  await page.goto("/app/queue/");
  await page.getByLabel("Select all shown").check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "bulk bar").toBeLessThanOrEqual(360);
});

test("regenerate and apply rules keep the user's own CRM edits and draft", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-04");
  await page.getByLabel("Next step").fill("Call on Friday after lunch");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await expect(page.getByLabel("Next step")).toHaveValue("Call on Friday after lunch");
  await page.getByLabel("Draft reply (editable)").fill("Written by hand");
  await page.goto("/app/scoring/");
  await page.getByLabel("Hot from (score)").fill("99");
  await page.getByLabel("Warm from (score)").fill("98");
  await page.getByRole("button", { name: "Preview changes" }).click();
  await expect(page.getByText(/you edited yourself are kept/)).toBeVisible();
  await page.getByRole("button", { name: "Apply rules" }).click();
  await lead(page, "L-04");
  await expect(page.getByLabel("Draft reply (editable)")).toHaveValue("Written by hand");
  await expect(page.getByLabel("Next step")).toHaveValue("Call on Friday after lunch");
});

test("undo reverts only that action and is logged", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-lead]").first()).toBeVisible();
  const star = page.getByRole("button", { name: /^Star / });
  const target = page.getByRole("list", { name: "Leads", exact: true }).locator("li").first();
  await target.getByRole("checkbox").check();
  const name = (await star.first().getAttribute("aria-label"))!;
  await page.getByRole("group", { name: "Bulk actions" }).getByRole("button", { name: "Archive" }).click();
  const other = page.getByRole("list", { name: "Leads", exact: true }).locator("li").first().getByRole("button", { name: /^Star / });
  const otherName = (await other.getAttribute("aria-label"))!;
  const was = await other.getAttribute("aria-pressed");
  await other.click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: otherName, exact: true })).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await page.getByRole("link", { name: /Activity/ }).first().click();
  await expect(page.getByRole("cell", { name: "undone" })).toBeVisible();
});

test("palette reset asks before deleting", async ({ page }) => {
  await signIn(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("reset");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Reset the demo workspace?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).not.toBeNull();
});

const mockModel = async (page: Page, hold?: Promise<void>) => {
  await page.route("https://api.openai.com/**", async (r) => { await hold; await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ choices: [{ message: { content: '{"reply":"Mocked model reply. [calendar link]"}' } }] }) }); });
};
const ownKey = async (page: Page) => {
  await page.getByText("Draft with your own model").click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
};
const replaceDialog = (page: Page) => page.getByRole("dialog", { name: "Replace your edited reply?" });

test("regenerate asks before replacing a hand-written reply, and can be undone", async ({ page }) => {
  await signIn(page);
  await lead(page, "L-01");
  const box = page.getByLabel("Draft reply (editable)");
  await box.fill("Written by hand");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await replaceDialog(page).getByRole("button", { name: "Keep my reply" }).click();
  await expect(box).toHaveValue("Written by hand");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(box).not.toHaveValue("Written by hand");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toHaveValue("Written by hand");
});

test("own-model run asks before replacing a hand-written reply, and can be undone", async ({ page }) => {
  await mockModel(page);
  await signIn(page);
  await lead(page, "L-01");
  const box = page.getByLabel("Draft reply (editable)");
  await box.fill("Written by hand");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await replaceDialog(page).getByRole("button", { name: "Keep my reply" }).click();
  await expect(box).toHaveValue("Written by hand");
  await page.getByRole("button", { name: "Run with my model" }).click();
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(box).toHaveValue(/Mocked model reply/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toHaveValue("Written by hand");
});

test("text typed while the model is drafting is not replaced without asking", async ({ page }) => {
  let release!: () => void;
  await mockModel(page, new Promise<void>((r) => { release = r; }));
  await signIn(page);
  await lead(page, "L-01");
  const box = page.getByLabel("Draft reply (editable)");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByText("Drafting with your model")).toBeVisible();
  await box.fill("Typed while waiting");
  release();
  await replaceDialog(page).getByRole("button", { name: "Keep my reply" }).click();
  await expect(box).toHaveValue("Typed while waiting");
});

for (const how of ["sign out", "reset"] as const) test(`own API key is forgotten after ${how}`, async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Settings", exact: true }).first().click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
  if (how === "sign out") {
    await page.getByRole("button", { name: /Account menu/ }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
  } else {
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
  }
  // client-side navigation only: a full load would clear memory by itself
  await page.getByRole("button", { name: /Continue as Rhea/ }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).first().click();
  await expect(page.getByRole("radio", { name: "Use my own key" })).not.toBeChecked();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await expect(page.getByLabel("API key")).toHaveValue("");
});

test("360px: filters collapse, the drawer takes focus, the reply-time chart fits", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer.locator("a").first()).toBeFocused();
  for (let i = 0; i < 16; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !document.activeElement?.closest("main, header"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-lead]").first()).toBeInViewport();
  await expect(page.getByLabel("Tier")).toBeHidden();
  await page.getByRole("button", { name: /Filters and sort/ }).click();
  await expect(page.getByLabel("Tier")).toBeVisible();
  await page.goto("/app/analytics/");
  const strip = page.getByRole("region", { name: "Hot replies" }).getByRole("img");
  await expect(strip).toBeVisible();
  expect((await strip.boundingBox())!.width).toBeGreaterThanOrEqual(260);
  await expect(page.getByRole("list", { name: "Tier funnel" }).getByRole("listitem")).toHaveCount(5);
});

test("viewer is not offered adding a lead; old saved data is removed", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("leadlens:v1", "{}"));
  await signIn(page, "Mina");
  await expect(page.getByRole("link", { name: "Add a lead" })).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("add a lead");
  await expect(page.getByRole("option", { name: /Add a lead/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("leadlens:v1"))).toBeNull();
});

test("closing the own-model panel mid-run still shows the replace question", async ({ page }) => {
  let release!: () => void;
  await mockModel(page, new Promise<void>((r) => { release = r; }));
  await signIn(page);
  await lead(page, "L-01");
  const box = page.getByLabel("Draft reply (editable)");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByText("Drafting with your model")).toBeVisible();
  await box.fill("Typed while waiting");
  await page.getByText("Draft with your own model").click(); // close the panel
  release();
  await expect(replaceDialog(page)).toBeVisible();
  await replaceDialog(page).getByRole("button", { name: "Keep my reply" }).click();
  await expect(replaceDialog(page)).toBeHidden();
  await box.fill("Page still responds");
  await expect(box).toHaveValue("Page still responds");
});

test("a damaged evidence quote does not show the error screen or lose edits", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await lead(page, "L-01");
  const box = page.getByLabel("Draft reply (editable)");
  await box.fill("My edited reply");
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.leads["L-01"].run.score.intent.items[0].quote = 42; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await page.reload();
  await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible();
  await expect(box).toHaveValue("My edited reply");
  expect(errors).toEqual([]);
});

test("desktop split view: clicking a lead shows its verdict beside the list, and the reply opens in a drawer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  await page.getByRole("list", { name: "Leads", exact: true }).getByRole("link", { name: /Priya Anand/ }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  const verdict = page.getByRole("region", { name: "Score verdict" });
  await expect(verdict.getByRole("heading", { name: "Priya Anand" })).toBeVisible();
  await verdict.getByRole("button", { name: "Review reply" }).click();
  await expect(page.getByRole("dialog", { name: "Reply to Priya Anand" }).getByLabel("Draft reply (editable)")).toBeVisible();
  await page.getByRole("button", { name: "Close reply" }).click();
  await verdict.getByRole("link", { name: "Open full lead" }).click();
  await expect(page).toHaveURL(/id=L-01/);
});

test("the guide is a pill that can be put away", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: /^Guide \d\/4/ }).click();
  await page.getByRole("button", { name: "Hide guide" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Guide / })).toHaveCount(0);
});

test("phone: top sample draft approves unedited from the pinned bar, actions sit in one menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page);
  await lead(page, "L-01");
  await expect(page.getByRole("heading", { name: /Why 100/ })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Share" })).toBeHidden();
  await page.getByRole("button", { name: "Actions" }).click();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await page.getByRole("button", { name: "Actions" }).click();
  const bar = page.getByRole("group", { name: "Pinned approval" });
  await bar.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.getByRole("button", { name: "Reopen reply" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Approve CRM record" })).toBeInViewport();
});

test("1280x720: reply approval is on screen without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await signIn(page);
  await lead(page, "L-01");
  await expect(page.getByRole("button", { name: "Approve reply" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.getByRole("button", { name: "Approve CRM record" })).toBeInViewport({ ratio: 1 });
});

test("phone: the pinned approval bar sits flush on the tab bar", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page);
  await lead(page, "L-01");
  const bar = await page.getByRole("group", { name: "Pinned approval" }).boundingBox();
  const tabs = await page.getByRole("navigation", { name: "Quick" }).boundingBox();
  expect(Math.abs(bar!.y + bar!.height - tabs!.y)).toBeLessThan(1);
});

test("landing: picking a lead shows its own score sheet", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("list", { name: "Ranked sample leads" }).getByRole("button", { name: /Elena Novak/ }).click();
  await expect(page.getByRole("article", { name: "Score sheet for Elena Novak" })).toBeVisible();
});
