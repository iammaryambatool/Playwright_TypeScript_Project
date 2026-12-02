import { Page } from "@playwright/test";
import { test, expect } from "../../fixtures/api";
import { DashboardPage } from "../../pages/DashboardPage";
import { InventoryItem } from "../../api/types";

/*
 * Dashboard "Inventory Summary" widget with a MOCKED Inventory API.
 *
 * page.route() intercepts the browser's request and answers it ourselves
 * (route.fulfill), so the real server is never called. That lets us test states
 * that are hard to create with real data (empty, exact numbers, server errors)
 * and checks the FRONTEND logic in isolation. The hybrid test in dashboard.spec.ts
 * covers the real backend; these cover the edge cases.
 */

// Any location id; "**" matches the host and API prefix
const INVENTORY_URL = "**/Dashboard/Location/*/Inventory";

/** Same envelope the real API uses, so the frontend parses it normally. */
const envelope = (result: unknown, success = true, message = "Success") => ({
  result,
  success,
  message,
  errors: success ? null : [message],
  traceId: null,
  timestamp: new Date().toISOString(),
});

/**
 * Answers every Inventory request with a fake response. Must be called BEFORE
 * the page loads, or the real request has already gone out.
 * Returns a counter, so tests can prove the mock was really used.
 */
async function mockInventory(page: Page, response: { status?: number; json: unknown }) {
  const calls = { count: 0 };
  await page.route(INVENTORY_URL, async (route) => {
    calls.count++;
    await route.fulfill({ status: response.status ?? 200, json: response.json });
  });
  return calls;
}

test.describe("Dashboard - Inventory Summary (mocked API)", () => {
  test("Shows 00 when there is no inventory", async ({ loggedInPage }) => {
    const calls = await mockInventory(loggedInPage, { json: envelope([]) });

    const dashboardPage = new DashboardPage(loggedInPage);
    await dashboardPage.goto();

    await expect(dashboardPage.totalHeadHeading).toHaveText("Total Head : 00");
    expect(calls.count).toBeGreaterThan(0); // the widget really used our mock
  });

  test("Adds up the head count of every inventory item", async ({ loggedInPage }) => {
    const items: InventoryItem[] = [
      { breedGroupCode: "TEST-A", animalType: "STR", head: 100 },
      { breedGroupCode: "TEST-B", animalType: "HFR", head: 23 },
    ];
    const calls = await mockInventory(loggedInPage, { json: envelope(items) });

    const dashboardPage = new DashboardPage(loggedInPage);
    await dashboardPage.goto();

    // Numbers we chose, not shared dev data, so the frontend's sum is checked exactly
    await expect(dashboardPage.totalHeadHeading).toHaveText("Total Head : 123");
    expect(calls.count).toBeGreaterThan(0);
  });

  test("Dashboard stays usable when the Inventory API fails", async ({ loggedInPage }) => {
    await mockInventory(loggedInPage, {
      status: 500,
      json: envelope(null, false, "Internal Server Error"),
    });

    const dashboardPage = new DashboardPage(loggedInPage);
    const inventoryResponse = loggedInPage.waitForResponse(INVENTORY_URL);
    await dashboardPage.goto();
    await inventoryResponse;

    // Observed behaviour: no error message is shown — the widget falls back to 00,
    // the same as an empty inventory (raised with the team: users can't tell
    // "no cattle" from "failed to load"). The rest of the page still works:
    await expect(dashboardPage.heading).toBeVisible();
    await expect(dashboardPage.totalHeadHeading).toHaveText("Total Head : 00");
    await expect(loggedInPage.getByRole("heading", { name: "Arrivals" })).toBeVisible();
  });

  // Known bug, documented with test.fail(): this test is EXPECTED to fail today.
  // When the bug is fixed, it will "unexpectedly pass" and the report will flag
  // it, reminding us to remove test.fail().
  test(
    "No uncaught JavaScript errors when the Inventory API fails",
    {
      annotation: {
        type: "known bug",
        description:
          "On a 500 from the Inventory API the frontend throws '(0 , d.Ay) is not a function' while handling the error",
      },
    },
    async ({ loggedInPage }) => {
      test.fail();

      const pageErrors: string[] = [];
      loggedInPage.on("pageerror", (error) => pageErrors.push(error.message));
      await mockInventory(loggedInPage, {
        status: 500,
        json: envelope(null, false, "Internal Server Error"),
      });

      const dashboardPage = new DashboardPage(loggedInPage);
      const inventoryResponse = loggedInPage.waitForResponse(INVENTORY_URL);
      await dashboardPage.goto();
      await inventoryResponse;
      await expect(dashboardPage.totalHeadHeading).toHaveText("Total Head : 00"); // response handled

      expect(pageErrors).toEqual([]);
    },
  );
});
