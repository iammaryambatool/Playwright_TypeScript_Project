import { test, expect } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage";
import { DashboardPage } from "../../pages/DashboardPage";

test.describe("Login and Logout Tests", () => {
  test("User can login with valid credentials", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.gotoLoginPage();
    await loginPage.login(process.env.CV_USERNAME!, process.env.CV_PASSWORD!);

    await expect(page).toHaveURL(/.*dashboard/);
  });

  test("User cannot login with invalid credentials", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.gotoLoginPage();

    await loginPage.login("invalid_username", "invalid_password");

    await expect(page).toHaveURL(/.*login/);
    await expect(loginPage.invalidCredentialsMessage).toBeVisible();
  });

  test("User can logout after logging in", async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboardPage = new DashboardPage(page);
    await loginPage.gotoLoginPage();
    await loginPage.login(process.env.CV_USERNAME!, process.env.CV_PASSWORD!);

    await expect(page).toHaveURL(/.*dashboard/);
    await dashboardPage.logout();

    await expect(page).toHaveURL(/.*login/);
  });
});
