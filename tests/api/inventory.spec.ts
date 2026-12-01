import { test, expect } from "../../fixtures/api";
import { InventoryApi } from "../../api/InventoryApi";
import { ApiResponse, InventoryItem } from "../../api/types";
import { requireEnv } from "../../utils/env";

const LOCATION_ID = Number(process.env.LOCATION_ID ?? 1);

test.describe("Dashboard Inventory API Tests", () => {
  test("Authorized user gets inventory for a location", async ({ inventoryApi }) => {
    const response = await inventoryApi.getInventory(LOCATION_ID);

    expect(response.status()).toBe(200);
    const responseBody: ApiResponse<InventoryItem[]> = await response.json();
    expect(responseBody.success).toBe(true);
    expect(Array.isArray(responseBody.result)).toBe(true);
    expect(responseBody.result.length).toBeGreaterThan(0);

    // Check the shape of every item, not just the first one
    for (const item of responseBody.result) {
      expect(typeof item.breedGroupCode).toBe("string");
      expect(typeof item.animalType).toBe("string");
      expect(item.head).toBeGreaterThanOrEqual(0);
    }
  });

  test("Unknown location returns an empty list", async ({ inventoryApi }) => {
    const response = await inventoryApi.getInventory(999999);

    expect(response.status()).toBe(200);
    const responseBody: ApiResponse<InventoryItem[]> = await response.json();
    expect(responseBody.result).toEqual([]);
  });

  test("Request without a login cookie is rejected", async ({ apiRequest }) => {
    // apiRequest has no cookies: it never logged in
    const response = await new InventoryApi(apiRequest).getInventory(LOCATION_ID);

    expect(response.status()).toBe(401);
  });

  test("Request with an invalid access token cookie is rejected", async ({ playwright }) => {
    // A context that sends a fake AccessToken cookie on every call
    const badTokenRequest = await playwright.request.newContext({
      baseURL: requireEnv("API_BASE_URL"),
      extraHTTPHeaders: { Cookie: "AccessToken=not.a.real.token" },
    });

    const response = await new InventoryApi(badTokenRequest).getInventory(LOCATION_ID);

    expect(response.status()).toBe(401);
    await badTokenRequest.dispose();
  });
});
