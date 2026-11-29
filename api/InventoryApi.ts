import { APIRequestContext, APIResponse } from "@playwright/test";
import { ENDPOINTS } from "./endpoints";

/**
 * API client for the dashboard inventory endpoint.
 * It doesn't handle tokens itself: pass it a request context that already
 * sends the Authorization header (the `authRequest` fixture), or one without
 * it (the `apiRequest` fixture) to test unauthorized access.
 */
export class InventoryApi {
  constructor(private readonly request: APIRequestContext) {}

  async getInventory(locationId: number): Promise<APIResponse> {
    return this.request.get(ENDPOINTS.inventory(locationId));
  }
}
