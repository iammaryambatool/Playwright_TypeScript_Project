import { Page, Locator } from "@playwright/test";
import { requireEnv } from "../utils/env";

/** Inventory > Ration DM: an add/update form on top and a list of record cards below. */
export class RationDmPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly totalRecords: Locator;

  // Form
  readonly addFormHeading: Locator;
  readonly updateFormHeading: Locator;
  readonly rationSelect: Locator;
  readonly dmDateInput: Locator;
  readonly dryMatterInput: Locator;
  readonly addButton: Locator;
  readonly updateButton: Locator;
  readonly clearAllButton: Locator;
  readonly requiredErrors: Locator;

  // Delete confirmation
  readonly confirmDialog: Locator;
  readonly confirmDeleteButton: Locator;
  readonly cancelDeleteButton: Locator;

  // List
  readonly recordCards: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "Ration DM", level: 1 });
    this.totalRecords = page.getByRole("heading", { name: /Total Records/ });

    this.addFormHeading = page.getByRole("heading", { name: "Add New Record" });
    this.updateFormHeading = page.getByRole("heading", { name: "Update Record" });
    // Ant Design widgets: the select and buttons have no accessible names, so we use their ids
    this.rationSelect = page.locator("#ration");
    this.dmDateInput = page.locator("#dm_date");
    this.dryMatterInput = page.getByRole("spinbutton", { name: "Dry matter" });
    this.addButton = page.locator("#add_btn");
    this.updateButton = page.locator("#edit_btn");
    this.clearAllButton = page.locator("#clearAll");
    this.requiredErrors = page.locator(".ant-form-item-explain", { hasText: "Required" });

    this.confirmDialog = page.getByRole("dialog");
    this.confirmDeleteButton = this.confirmDialog.getByRole("button", { name: "Delete" });
    this.cancelDeleteButton = this.confirmDialog.getByRole("button", { name: "Cancel" });

    // Each card is <div class="ant-row" id="rationDM_0">. The index in the id changes
    // when the list changes, so we never use it — cards are found by their content.
    this.recordCards = page.locator('div.ant-row[id^="rationDM_"]');
  }

  async goto(): Promise<void> {
    const origin = new URL(requireEnv("BASE_URL")).origin;
    await this.page.goto(`${origin}/cattleview8/inventory/rationdm/all`);
    await this.totalRecords.waitFor(); // list has loaded
  }

  /** Toast message shown after save/delete, e.g. "Ration DM record added successfully." */
  message(text: string): Locator {
    return this.page.locator(".ant-message").getByText(text);
  }

  /** The card for a ration on a date (only one can exist per ration per date). */
  recordCard(rationName: string, cardDate: string): Locator {
    return this.recordCards
      .filter({ has: this.page.locator(`[id$="_ration"][title="${rationName}"]`) })
      .filter({ has: this.page.locator(`[id$="_dm_date"][title="${cardDate}"]`) });
  }

  dryMatterOf(card: Locator): Locator {
    return card.locator('[id$="_dry_mattter"]'); // (sic) the app's id has three t's
  }

  async selectRation(rationName: string): Promise<void> {
    await this.rationSelect.click();
    await this.rationSelect.fill(rationName); // type to filter the long list
    await this.page
      .locator(".ant-select-dropdown:visible .ant-select-item-option")
      .and(this.page.locator(`[title="${rationName}"]`))
      .click();
  }

  /** Fills the form and clicks the add (+) button. DM Date keeps its default: today. */
  async addRecord(rationName: string, dryMatter: number): Promise<void> {
    await this.selectRation(rationName);
    await this.dryMatterInput.fill(String(dryMatter));
    await this.addButton.click();
  }

  /** Clicks the pencil icon: the record is loaded into the form ("Update Record"). */
  async startEdit(card: Locator): Promise<void> {
    await card.locator('[id$="_edit"]').click();
  }

  /** Clicks the trash icon. Confirm or cancel with the dialog buttons. */
  async startDelete(card: Locator): Promise<void> {
    await card.locator('[id$="_delete"]').click();
  }
}
