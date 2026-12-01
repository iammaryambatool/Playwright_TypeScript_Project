import { test, expect } from "../../fixtures/api";
import { DashboardPage } from "../../pages/DashboardPage";
import { LoginPage } from "../../pages/LoginPage";
import { ApiResponse, InventoryItem } from "../../api/types";

test.describe("Dashboard (hybrid: API login + UI checks)", () => {
  test("User logged in via API lands on the dashboard without the login form", async ({
    loggedInPage,
  }) => {
    const dashboardPage = new DashboardPage(loggedInPage);
    const loginPage = new LoginPage(loggedInPage);

    await dashboardPage.goto();

    await expect(loggedInPage).toHaveURL(/dashboard/);
    await expect(dashboardPage.heading).toBeVisible();
    await expect(loginPage.loginButton).toBeHidden();
  });

  test("Inventory Summary total head matches the Inventory API", async ({
    loggedInPage,
    inventoryApi,
    session,
  }) => {
    // 1. Expected value from the API (the source of truth)
    const response = await inventoryApi.getInventory(session.user.defaultLocationId);
    expect(response.status()).toBe(200);
    const body: ApiResponse<InventoryItem[]> = await response.json();
    const apiTotalHead = body.result.reduce((sum, item) => sum + item.head, 0);

    // 2. Actual value from the UI
    const dashboardPage = new DashboardPage(loggedInPage);
    await dashboardPage.goto();

    // The widget first shows "00" and updates when its API call returns.
    // toHaveText retries, so it waits for the real value (no hard wait needed).
    // The UI pads to at least 2 digits ("00"), so we do the same.
    const expected = String(apiTotalHead).padStart(2, "0");
    await expect(dashboardPage.totalHeadHeading).toHaveText(`Total Head : ${expected}`);
  });

  test("Opening the dashboard without a token sends the user to login", async ({ page }) => {
    // Plain `page`: nothing injected, so the user is not logged in
    const dashboardPage = new DashboardPage(page);
    const loginPage = new LoginPage(page);

    await dashboardPage.goto();

    await expect(page).toHaveURL(/login/);
    await expect(loginPage.loginButton).toBeVisible();
  });
});
