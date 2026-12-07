import { expect, test, type Page } from "@playwright/test";

const collect = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
};

test("saved dark mode survives repeated reloads with no errors, under the live security policy", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collect(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  const first = await page.goto("/");
  if (!process.env.BASE_URL) expect(first?.headers()["content-security-policy"]).toContain("script-src");
  for (let i = 0; i < 30; i++) {
    await page.reload();
    await page.waitForTimeout(200);
    expect(errors).toEqual([]);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  }
});

test("dark mode stays even when React has to re-render the page", async ({ page }) => {
  const errors = collect(page);
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    // Force a hydration mismatch: change server text before React reads it.
    new MutationObserver((_, o) => {
      const h = document.querySelector("h1");
      if (h && document.readyState === "loading") { h.prepend("x"); o.disconnect(); }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect.poll(() => errors.length).toBeGreaterThan(0); // the forced mismatch really happened
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors.filter((e) => !e.includes("#418"))).toEqual([]);
});
