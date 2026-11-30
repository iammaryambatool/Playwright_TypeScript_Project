import { test, expect } from "../../fixtures/api";
import { RationDmPage } from "../../pages/RationDmPage";
import { ApiResponse, RationDm } from "../../api/types";
import { toApiDate, toCardDate } from "../../utils/dates";
import { RATION_SLOT } from "../../utils/testData";

/*
 * CRUD on Inventory > Ration DM, driven through the UI and verified through the API.
 *
 * Rules of this screen that shape the tests:
 *  - Only ONE record per ration per date  -> every test gets its own ration slot,
 *    so tests can run in parallel without colliding.
 *  - DM Date defaults to today            -> all records are created for today.
 *  - Ration names can change              -> no names in the code; the `rationForTest`
 *    fixture picks a ration at run time, makes sure it has no record today,
 *    and deletes whatever the test created afterwards.
 */
const today = new Date();
const API_DATE = toApiDate(today); // "2026-11-30"
const CARD_DATE = toCardDate(today); // "11-30-2026"

test.describe("Ration DM - CRUD (UI + API)", () => {
  let rationDmPage: RationDmPage;

  test.beforeEach(async ({ loggedInPage }) => {
    rationDmPage = new RationDmPage(loggedInPage);
  });

  test("Create: user adds a record and it is saved", async ({
    loggedInPage,
    rationDmApi,
    rationForTest,
  }) => {
    const ration = await rationForTest(RATION_SLOT.uiCreate);

    await rationDmPage.goto();

    // Start listening BEFORE clicking, so we can't miss the response
    const saveResponsePromise = loggedInPage.waitForResponse(
      (r) => r.url().includes("PostRationDMI") && r.request().method() === "POST",
    );
    await rationDmPage.addRecord(ration.rationName, 41);
    const saved: ApiResponse<RationDm> = await (await saveResponsePromise).json();

    // UI
    await expect(rationDmPage.message("Ration DM record added successfully.")).toBeVisible();
    const card = rationDmPage.recordCard(ration.rationName, CARD_DATE);
    await expect(card).toHaveCount(1);
    await expect(rationDmPage.dryMatterOf(card)).toHaveText("41");

    // API: the record really exists with the right values
    const record = await rationDmApi.getById(saved.result.rationDMIID);
    expect(record).toBeDefined();
    expect(record!.rationID).toBe(ration.rationID);
    expect(record!.dmIdate).toContain(API_DATE);
    expect(record!.dmi).toBe(41);
  });

  test("Update: user edits dry matter and the change is saved", async ({
    rationDmApi,
    rationForTest,
  }) => {
    // Arrange through the API: fast, and doesn't depend on the create UI
    const ration = await rationForTest(RATION_SLOT.uiUpdate);
    const id = await rationDmApi.createAndGetId({
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 42,
    });

    await rationDmPage.goto();
    const card = rationDmPage.recordCard(ration.rationName, CARD_DATE);
    await expect(rationDmPage.dryMatterOf(card)).toHaveText("42");

    await rationDmPage.startEdit(card);
    // Edit mode loads the record into the form
    await expect(rationDmPage.updateFormHeading).toBeVisible();
    await expect(rationDmPage.dryMatterInput).toHaveValue("42");
    await rationDmPage.dryMatterInput.fill("43");
    await rationDmPage.updateButton.click();

    await expect(rationDmPage.message("Ration DM record updated successfully.")).toBeVisible();
    await expect(rationDmPage.dryMatterOf(card)).toHaveText("43");

    // Same record (same id) was updated, not a new one created
    expect((await rationDmApi.getById(id))?.dmi).toBe(43);
  });

  test("Delete: user confirms and the record is removed", async ({
    rationDmApi,
    rationForTest,
  }) => {
    const ration = await rationForTest(RATION_SLOT.uiDelete);
    const id = await rationDmApi.createAndGetId({
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 44,
    });

    await rationDmPage.goto();
    const card = rationDmPage.recordCard(ration.rationName, CARD_DATE);
    await expect(card).toHaveCount(1);

    await rationDmPage.startDelete(card);
    await expect(rationDmPage.confirmDialog).toContainText(
      "Are you sure you want to delete this record?",
    );
    await rationDmPage.confirmDeleteButton.click();

    await expect(rationDmPage.message("Record Deleted Successfully.")).toBeVisible();
    await expect(card).toHaveCount(0);
    expect(await rationDmApi.getById(id)).toBeUndefined();
  });

  test("Delete: cancelling the confirmation keeps the record", async ({
    rationDmApi,
    rationForTest,
  }) => {
    const ration = await rationForTest(RATION_SLOT.uiCancelDelete);
    const id = await rationDmApi.createAndGetId({
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 45,
    });

    await rationDmPage.goto();
    const card = rationDmPage.recordCard(ration.rationName, CARD_DATE);

    await rationDmPage.startDelete(card);
    await rationDmPage.cancelDeleteButton.click();

    await expect(rationDmPage.confirmDialog).toBeHidden();
    await expect(card).toHaveCount(1);
    expect(await rationDmApi.getById(id)).toBeDefined();
  });

  test("Validation: saving an empty form shows Required errors and sends nothing", async ({
    loggedInPage,
  }) => {
    await rationDmPage.goto();

    // Fail the test if the app tries to save anything
    let saveRequestSent = false;
    loggedInPage.on("request", (r) => {
      if (r.url().includes("PostRationDMI")) saveRequestSent = true;
    });

    await rationDmPage.clearAllButton.click();
    await rationDmPage.addButton.click();

    await expect(rationDmPage.requiredErrors).toHaveCount(2); // Ration and Dry matter
    expect(saveRequestSent).toBe(false);
  });

  test("Validation: a second record for the same ration and date is rejected", async ({
    rationDmApi,
    rationForTest,
  }) => {
    const ration = await rationForTest(RATION_SLOT.uiDuplicate);
    await rationDmApi.createAndGetId({
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 46,
    });

    await rationDmPage.goto();
    await rationDmPage.addRecord(ration.rationName, 47);

    await expect(rationDmPage.message("Record already exists.")).toBeVisible();
    // Still exactly one card, with the original value
    const card = rationDmPage.recordCard(ration.rationName, CARD_DATE);
    await expect(card).toHaveCount(1);
    await expect(rationDmPage.dryMatterOf(card)).toHaveText("46");
  });
});
