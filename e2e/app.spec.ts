import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => { await page.goto("/"); await page.evaluate(() => localStorage.clear()); await page.reload(); });
const open = (page: Page, id: string) => page.getByRole("button", { name: new RegExp(`^${id} `) }).click();

test("value in 30s: lead → score reasons → approve both gates → export", async ({ page }) => {
  await expect(page.locator("h1")).toContainText("which lead to call first");
  await expect(page.getByText("Try it in 30 seconds")).toBeVisible();
  await open(page, "L-01");
  const trace = page.getByRole("list", { name: "Agent steps" });
  for (const t of ["enrich", "score", "draft_reply", "crm_record"]) await expect(trace).toContainText(t);
  await expect(trace).toContainText("sample data, no web lookup");
  await expect(page.getByText("template, not an LLM").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Score\b/ }).locator("..").getByText("Hot")).toBeVisible();
  // nothing is written before approval
  await page.getByRole("tab", { name: "CRM export" }).click();
  await expect(page.getByText("Nothing approved yet")).toBeVisible();
  await page.getByRole("tab", { name: "Leads" }).click();
  await page.getByLabel("Draft reply (editable)").fill("Hi Priya, happy to talk. Book here: https://cal.example/calloway");
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.getByText("Marked as sent in the audit log")).toBeVisible();
  await page.getByRole("button", { name: "Approve CRM record" }).click();
  await expect(page.getByText("Added to the CRM export below")).toBeVisible();
  await page.getByRole("tab", { name: "CRM export" }).click();
  await expect(page.getByLabel("CSV preview")).toContainText("Tidewater Pay");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download CSV/ }).click();
  expect((await dl).suggestedFilename()).toBe("leadlens-crm.csv");
  const dj = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download JSON/ }).click();
  expect((await dj).suggestedFilename()).toBe("leadlens-crm.json");
  await page.reload();
  await page.getByRole("tab", { name: "Audit log" }).click();
  await expect(page.getByRole("cell", { name: "CRM record approved" })).toBeVisible();
});

test("reply cannot be approved with the calendar placeholder", async ({ page }) => {
  await open(page, "L-02");
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("calendar link");
  await expect(page.getByText("Marked as sent")).toHaveCount(0);
});

test("spam and job-seeker leads are disqualified with no reply", async ({ page }) => {
  await open(page, "L-05");
  await expect(page.getByText(/unsolicited vendor pitch/).first()).toBeVisible();
  await expect(page.getByText(/^No reply drafted:/)).toBeVisible();
  await open(page, "L-08");
  await expect(page.getByText(/Job or internship/).first()).toBeVisible();
});

test("editing the CRM record is validated and rejecting writes nothing", async ({ page }) => {
  await open(page, "L-06");
  await page.getByLabel("Next step").fill("x");
  await page.getByRole("button", { name: "Approve CRM record" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("Next step");
  await page.getByRole("button", { name: "Reject" }).last().click();
  await expect(page.getByText("Rejected. Nothing written.")).toBeVisible();
  await page.getByRole("tab", { name: "CRM export" }).click();
  await expect(page.getByText("Nothing approved yet")).toBeVisible();
});

test("custom lead: validation, XSS-safe rendering", async ({ page }) => {
  await page.getByText("Add your own lead").click();
  await page.getByRole("button", { name: "Score this lead" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("name");
  await page.getByLabel("Name", { exact: true }).fill("<img src=x onerror=alert(1)>");
  await page.getByLabel("Email").fill("x@kestrelcloud.example");
  await page.getByLabel("Message").fill("We need a proposal and pricing asap <script>alert(1)</script>");
  await page.getByRole("button", { name: "Score this lead" }).click();
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.getByText("Kestrel Cloud").first()).toBeVisible();
});

test("impact panel is labelled as an example and validates input", async ({ page }) => {
  await page.getByRole("tab", { name: "Impact example" }).click();
  await expect(page.getByText("EXAMPLE, not a measurement")).toBeVisible();
  await page.getByLabel("Inbound leads per month").fill("abc");
  await expect(page.locator("main [role=alert]")).toContainText("numbers only");
});

test("live mode without a key shows an error, key is not stored", async ({ page }) => {
  await page.getByText(/^AI mode:/).click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await open(page, "L-01");
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("API key");
  await page.getByLabel(/API key/i).fill("sk-test-not-real-123");
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("sk-test");
});

test("360px: logo on one line, no horizontal overflow, 44px targets", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  expect((await page.getByText("LeadLens AI", { exact: true }).first().boundingBox())!.height).toBeLessThan(30);
  await open(page, "L-04");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const b of await page.getByRole("tab").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("first lead is above the fold at 1280x720", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, "L-01");
  expect((await page.getByRole("heading", { name: /Priya Anand/ }).boundingBox())!.y).toBeLessThan(720);
});

test("first paint: the top-ranked lead is already scored and the hero matches real data", async ({ page }) => {
  await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Score 100 out of 100" })).toBeVisible();
  const hero = page.getByRole("list", { name: "Ranked sample leads" });
  await expect(hero.locator("li").first()).toContainText("100");
  await expect(page.locator("section.hero")).not.toContainText("82");
});

test("placeholder gate tolerates spacing and case", async ({ page }) => {
  await page.getByLabel("Draft reply (editable)").fill("Hi, book here: [ Calendar   Link ]");
  await page.getByRole("button", { name: "Approve reply" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("calendar link");
});

test("360px: selecting a lead brings the detail into view", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: /^L-04 / }).click();
  const detail = page.getByRole("heading", { name: /^Score\b/ });
  await expect(detail).toBeVisible();
  await expect.poll(async () => detail.evaluate((e) => e.getBoundingClientRect().top), { timeout: 4000 }).toBeLessThan(800);
  await expect.poll(async () => detail.evaluate((e) => e.getBoundingClientRect().top), { timeout: 4000 }).toBeGreaterThan(-200);
});
