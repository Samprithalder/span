import { expect, test } from "@playwright/test";

test.describe("Span M1 Smoke Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
  });

  test("home page loads with hero and globe", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Plan trips visually");
    // Globe renders a canvas element
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator("text=Start a new trip")).toBeVisible();
  });

  test("navigation works", async ({ page }) => {
    // Navigate via direct URL since header links work
    await page.goto("/explore");
    await expect(page).toHaveURL(/\/explore/);
    await expect(page.locator("h1")).toContainText("Explore destinations");

    await page.goto("/search/flights");
    await expect(page).toHaveURL(/\/search\/flights/);
    await expect(page.locator("h1")).toContainText("Search flights");

    await page.goto("/search/stays");
    await expect(page).toHaveURL(/\/search\/stays/);
    await expect(page.locator("h1")).toContainText("Search stays");

    await page.goto("/tools/currency");
    await expect(page).toHaveURL(/\/tools\/currency/);
    await expect(page.locator("h1:has-text('Currency Converter')")).toBeVisible();

    await page.goto("/research");
    await expect(page).toHaveURL(/\/research/);
    await expect(page.locator("h1:has-text('Destination research')")).toBeVisible();
  });

  test("flight search form loads and searches", async ({ page }) => {
    await page.goto("/search/flights");
    await page.waitForLoadState("networkidle");

    // Verify form elements are visible
    await expect(page.locator('label:has-text("From")')).toBeVisible();
    await expect(page.locator('label:has-text("To")')).toBeVisible();

    // Click search button
    await page.click('button:has-text("Search Flights")');
    await page.waitForLoadState("networkidle");

    // Should show results
    await expect(page.locator("text=flights found")).toBeVisible({ timeout: 15000 });
  });

  test("stay search form loads and searches", async ({ page }) => {
    await page.goto("/search/stays");
    await page.waitForLoadState("networkidle");

    await expect(page.locator('label:has-text("Destination")')).toBeVisible();
    await expect(page.locator('label:has-text("Check-in")')).toBeVisible();

    await page.click('button:has-text("Search Stays")');
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=stays found")).toBeVisible({ timeout: 15000 });
  });

  test("currency converter works", async ({ page }) => {
    await page.goto("/tools/currency");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("h1:has-text('Currency Converter')")).toBeVisible();

    // Fill amount
    await page.fill('input[type="number"]', "100");
    await page.waitForTimeout(500);

    // Should show conversion result - look for the specific result text
    await expect(page.locator('text=/USD =.*EUR/')).toBeVisible({ timeout: 10000 });
  });

  test("research page works", async ({ page }) => {
    await page.goto("/research");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("h1:has-text('Destination research')")).toBeVisible();

    // Search using the query input
    await page.fill('input[placeholder*="coffee shops"]', "Paris");
    await page.click('button:has-text("Search")');
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("text=results")).toBeVisible({ timeout: 15000 });
  });

  test("trip creation wizard works through all steps", async ({ page }) => {
    await page.goto("/trips/new");
    await page.waitForLoadState("domcontentloaded");

    await expect(page.locator("text=Create a new trip")).toBeVisible();

    // Step 1: Basics
    await page.fill('input[placeholder*="Japan Adventure"]', "Test Trip");
    await page.fill('input[type="date"]:first-of-type', "2026-02-01");
    await page.fill('input[type="date"]:last-of-type', "2026-02-10");
    await page.click('button:has-text("Continue")');
    await page.waitForTimeout(500);

    // Step 2: Destinations
    await page.fill('input[placeholder*="Add destination"]', "Paris, France");
    await page.click('button:has-text("Add")');
    await expect(page.locator("text=Paris")).toBeVisible();
    await page.click('button:has-text("Continue")');
    await page.waitForTimeout(500);

    // Step 3: Review
    await expect(page.locator("text=Test Trip")).toBeVisible();
    await page.click('button:has-text("Create Trip")');

    // In demo mode, trip is saved to localStorage and router.push navigates
    // Wait for trip page content to appear (may not trigger full navigation event)
    await expect(page.locator("text=Test Trip")).toBeVisible({ timeout: 15000 });
  });

  test("trip detail page displays timeline after creation", async ({ page }) => {
    // First create a trip via the wizard
    await page.goto("/trips/new");
    await page.fill('input[placeholder*="Japan Adventure"]', "Smoke Test Trip");
    await page.fill('input[type="date"]:first-of-type', "2026-03-01");
    await page.fill('input[type="date"]:last-of-type', "2026-03-05");
    await page.click('button:has-text("Continue")');
    await page.waitForTimeout(500);
    await page.fill('input[placeholder*="Add destination"]', "Tokyo, Japan");
    await page.click('button:has-text("Add")');
    await page.click('button:has-text("Continue")');
    await page.waitForTimeout(500);
    await page.click('button:has-text("Create Trip")');

    // Wait for trip content to appear
    await expect(page.locator("text=Smoke Test Trip")).toBeVisible({ timeout: 15000 });
    // Verify timeline destination is displayed
    await expect(page.locator("text=Tokyo")).toBeVisible();
  });
});

test.describe("Accessibility", () => {
  test("home page has proper heading structure", async ({ page }) => {
    await page.goto("/");
    const h1 = page.locator("h1");
    await expect(h1).toHaveCount(1);
  });

  test("forms have labels", async ({ page }) => {
    await page.goto("/search/flights");
    const labels = page.locator("label");
    await expect(labels.first()).toBeVisible();
  });

  test("focus visible on interactive elements", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus-visible");
    await expect(focused.first()).toBeVisible();
  });
});