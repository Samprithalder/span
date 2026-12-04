import { test, expect } from "@playwright/test";

test.describe("Span M1 Smoke Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("home page loads with hero and globe", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Plan trips visually");
    await expect(page.locator('[data-testid="canvas"], [data-testid="globe"]')).toBeVisible();
    await expect(page.locator("text=Start a new trip")).toBeVisible();
  });

  test("navigation works", async ({ page }) => {
    await page.click('a[href="/explore"]');
    await expect(page).toHaveURL(/\/explore/);
    await expect(page.locator("h1")).toContainText("Explore destinations");

    await page.click('a[href="/search/flights"]');
    await expect(page).toHaveURL(/\/search\/flights/);
    await expect(page.locator("h1")).toContainText("Search flights");

    await page.click('a[href="/search/stays"]');
    await expect(page).toHaveURL(/\/search\/stays/);
    await expect(page.locator("h1")).toContainText("Search stays");

    await page.click('a[href="/tools/currency"]');
    await expect(page).toHaveURL(/\/tools\/currency/);
    await expect(page.locator("h1")).toContainText("Currency converter");

    await page.click('a[href="/research"]');
    await expect(page).toHaveURL(/\/research/);
    await expect(page.locator("h1")).toContainText("Destination research");
  });

  test("flight search form works", async ({ page }) => {
    await page.goto("/search/flights");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=From")).toBeVisible();
    await expect(page.locator("text=To")).toBeVisible();

    // Select origin
    await page.click('button:has-text("JFK")');
    // Select destination
    await page.click('button:has-text("LHR")');

    await page.click('button:has-text("Search Flights")');
    await page.waitForLoadState("networkidle");

    // Should show results
    await expect(page.locator("text=flights found")).toBeVisible({ timeout: 10000 });
  });

  test("stay search form works", async ({ page }) => {
    await page.goto("/search/stays");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Destination")).toBeVisible();
    await expect(page.locator("text=Check-in")).toBeVisible();

    await page.click('button:has-text("Search Stays")');
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=stays found")).toBeVisible({ timeout: 10000 });
  });

  test("currency converter works", async ({ page }) => {
    await page.goto("/tools/currency");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Currency Converter")).toBeVisible();

    // Fill amount
    await page.fill('input[type="number"]', "100");
    await page.waitForTimeout(500);

    // Should show conversion result
    await expect(page.locator("text=EUR")).toBeVisible();
  });

  test("research page works", async ({ page }) => {
    await page.goto("/research");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Destination research")).toBeVisible();

    // Search
    await page.fill('input[placeholder*="Search"]', "Paris");
    await page.click('button:has-text("Search")');
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=results")).toBeVisible({ timeout: 10000 });
  });

  test("trip creation flow", async ({ page }) => {
    await page.goto("/trips/new");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Create a new trip")).toBeVisible();

    // Step 1: Basics
    await page.fill('input[placeholder*="Trip Title"]', "Test Trip");
    await page.fill('input[type="date"]:first-of-type', "2026-02-01");
    await page.fill('input[type="date"]:last-of-type', "2026-02-10");
    await page.click('button:has-text("Continue")');

    // Step 2: Destinations
    await page.fill('input[placeholder*="Add destination"]', "Paris, France");
    await page.click('button:has-text("Add")');
    await expect(page.locator("text=Paris")).toBeVisible();
    await page.click('button:has-text("Continue")');

    // Step 3: Review
    await expect(page.locator("text=Test Trip")).toBeVisible();
    await page.click('button:has-text("Create Trip")');

    // Should redirect to trip page
    await expect(page).toHaveURL(/\/trips\/trip-/);
    await expect(page.locator("text=Test Trip")).toBeVisible();
  });

  test("trip detail page shows timeline", async ({ page }) => {
    // First create a trip
    await page.goto("/trips/new");
    await page.fill('input[placeholder*="Trip Title"]', "Smoke Test Trip");
    await page.fill('input[type="date"]:first-of-type', "2026-03-01");
    await page.fill('input[type="date"]:last-of-type', "2026-03-05");
    await page.click('button:has-text("Continue")');
    await page.fill('input[placeholder*="Add destination"]', "Tokyo, Japan");
    await page.click('button:has-text("Add")');
    await page.click('button:has-text("Continue")');
    await page.click('button:has-text("Create Trip")');

    await page.waitForURL(/\/trips\/trip-/);
    const tripUrl = page.url();

    // Reload to test direct access
    await page.goto(tripUrl);
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Smoke Test Trip")).toBeVisible();
    await expect(page.locator("text=Day 1")).toBeVisible();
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