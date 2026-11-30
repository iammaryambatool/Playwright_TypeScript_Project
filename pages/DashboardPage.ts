import { Page, Locator } from "@playwright/test";
import { requireEnv } from "../utils/env";

export class DashboardPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly totalHeadHeading: Locator;
  readonly logoutButton: Locator;
  readonly confirmLogoutButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "Dashboard", level: 1 });
    // Inside the "Inventory Summary" widget, e.g. "Total Head : 17869"
    this.totalHeadHeading = page.getByRole("heading", { name: /Total Head/ });
    this.logoutButton = page.getByTitle("Logout");
    this.confirmLogoutButton = page
      .getByRole("dialog")
      .getByRole("button", { name: "Logout" });
  }

  /** Opens the dashboard directly. The app's routes are lowercase (/cattleview8/dashboard). */
  async goto(): Promise<void> {
    const origin = new URL(requireEnv("BASE_URL")).origin;
    await this.page.goto(`${origin}/cattleview8/dashboard`);
  }

  async logout(): Promise<void> {
    await this.logoutButton.click();
    await this.confirmLogoutButton.click();
  }
}
