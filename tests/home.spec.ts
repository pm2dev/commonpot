import { expect, test } from "@playwright/test";

for (const width of [390, 768]) {
  test(`home explains paycheck planning at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/paycheck/i);
    await expect(page.getByText("Commonpot", { exact: true })).toBeVisible();

    const summary = page.getByText("View bills", { exact: true });
    const bills = page.getByRole("listitem");
    await page.keyboard.press("Tab");
    await expect(summary).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(bills).toHaveText(["Rent $825", "Electricity $92", "Streaming $16"]);
    await expect(bills.first()).toBeVisible();
    await expect(page.getByRole("definition")).toHaveText(["$934", "$542"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);

    await summary.tap();
    await expect(bills).toHaveCount(0);
  });
}
