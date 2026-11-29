import { Page, Locator } from "@playwright/test";

export class DashboardPage {
  readonly page: Page;
  readonly logoutButton: Locator;
  readonly ConfirmLogoutButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.logoutButton = page.getByTitle("Logout");
    this.ConfirmLogoutButton = page
      .getByRole("dialog")
      .getByRole("button", { name: "Logout" });
  }

  async logout() {
    await this.logoutButton.click();
    await this.ConfirmLogoutButton.click();
  }
}
