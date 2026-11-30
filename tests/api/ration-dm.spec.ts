import { test, expect } from "../../fixtures/api";
import { ApiResponse, PagedResponse, RationDm } from "../../api/types";
import { toApiDate } from "../../utils/dates";

const API_DATE = toApiDate(new Date());

test.describe("Ration DM API", () => {
  test("List returns a paged result", async ({ rationDmApi }) => {
    const response = await rationDmApi.list(0, 5);

    expect(response.status()).toBe(200);
    const body: PagedResponse<RationDm> = await response.json();
    expect(body.success).toBe(true);
    expect(body.pageSize).toBe(5);
    expect(body.result.length).toBeLessThanOrEqual(5);
    expect(body.totalRecords).toBeGreaterThanOrEqual(body.result.length);
  });

  test("Create, read, update and delete a record", async ({ rationDmApi, rationDmCleanup }) => {
    const ration = await rationDmApi.findRationByName("OldRation30");
    await rationDmApi.deleteIfExists(ration.rationID, API_DATE);

    // CREATE
    const createResponse = await rationDmApi.save({
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 51,
    });
    expect(createResponse.status()).toBe(200);
    const created: ApiResponse<RationDm> = await createResponse.json();
    const id = created.result.rationDMIID;
    rationDmCleanup.track(id);
    expect(created.result.dmi).toBe(51);
    expect(created.result.ration.rationName).toBe(ration.rationName);

    // READ
    expect((await rationDmApi.getById(id))?.dmi).toBe(51);

    // UPDATE (same endpoint, with the id)
    const updateResponse = await rationDmApi.save({
      rationDMIID: id,
      rationID: ration.rationID,
      dmIdate: API_DATE,
      dmi: 52,
    });
    expect(updateResponse.status()).toBe(200);
    const updated: ApiResponse<RationDm> = await updateResponse.json();
    expect(updated.result.rationDMIID).toBe(id); // same record, not a new one
    expect((await rationDmApi.getById(id))?.dmi).toBe(52);

    // DELETE
    const deleteResponse = await rationDmApi.delete(id);
    expect(deleteResponse.status()).toBe(200);
    expect((await deleteResponse.json()).result).toBe(true);
    expect(await rationDmApi.getById(id)).toBeUndefined();
  });

  test("Duplicate ration and date returns 400 'Record already exists.'", async ({
    rationDmApi,
    rationDmCleanup,
  }) => {
    const ration = await rationDmApi.findRationByName("OldRation20");
    await rationDmApi.deleteIfExists(ration.rationID, API_DATE);
    rationDmCleanup.track(
      await rationDmApi.createAndGetId({ rationID: ration.rationID, dmIdate: API_DATE, dmi: 53 }),
    );

    const response = await rationDmApi.save({ rationID: ration.rationID, dmIdate: API_DATE, dmi: 54 });

    expect(response.status()).toBe(400);
    const body: ApiResponse<null> = await response.json();
    expect(body.success).toBe(false);
    expect(body.errors).toEqual(["Record already exists."]);
  });

  test("Deleting a record that doesn't exist reports failure", async ({ rationDmApi }) => {
    const response = await rationDmApi.delete(999999);

    // Observed behaviour: HTTP 200 with success: false (a 404 would be more RESTful)
    expect(response.status()).toBe(200);
    const body: ApiResponse<null> = await response.json();
    expect(body.success).toBe(false);
    expect(body.errors).toEqual(["Record doesn't exists."]);
  });
});
