import { APIRequestContext, APIResponse } from "@playwright/test";
import { ENDPOINTS } from "./endpoints";
import { ApiResponse, PagedResponse, Ration, RationDm, SaveRationDmRequest } from "./types";

/**
 * API client for the Inventory > Ration DM screen.
 * Pass it an authenticated request context (the `authRequest` fixture).
 */
export class RationDmApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly locationId: number,
  ) {}

  // ---------- Raw calls: return the response so tests can check status codes ----------

  async list(pageNumber = 0, pageSize = 40): Promise<APIResponse> {
    return this.request.post(ENDPOINTS.rationDmList, {
      data: { locationId: String(this.locationId), pageNumber, pageSize },
    });
  }

  /** Create when `rationDMIID` is missing, update when it is present (same endpoint). */
  async save(record: SaveRationDmRequest): Promise<APIResponse> {
    return this.request.post(ENDPOINTS.rationDmSave, {
      data: { locationId: String(this.locationId), ...record },
    });
  }

  async delete(rationDMIID: number): Promise<APIResponse> {
    return this.request.delete(ENDPOINTS.rationDmDelete, {
      params: { locationId: this.locationId, rationDMIID },
    });
  }

  async getRations(): Promise<APIResponse> {
    return this.request.get(ENDPOINTS.rations, { params: { locationId: this.locationId } });
  }

  // ---------- Helpers for test setup (arrange) and verification ----------

  /** Reads every page of the list. */
  async getAll(): Promise<RationDm[]> {
    const pageSize = 200;
    const all: RationDm[] = [];
    for (let pageNumber = 0; ; pageNumber++) {
      const response = await this.list(pageNumber, pageSize);
      if (!response.ok()) throw new Error(`Listing Ration DM failed: ${response.status()}`);
      const body: PagedResponse<RationDm> = await response.json();
      all.push(...body.result);
      if (body.result.length === 0 || all.length >= body.totalRecords) return all;
    }
  }

  async getById(rationDMIID: number): Promise<RationDm | undefined> {
    return (await this.getAll()).find((r) => r.rationDMIID === rationDMIID);
  }

  /** Creates a record and returns its id. Throws with the server's errors if it fails. */
  async createAndGetId(record: Omit<SaveRationDmRequest, "rationDMIID">): Promise<number> {
    const response = await this.save(record);
    const body: ApiResponse<RationDm | null> = await response.json();
    if (!response.ok() || !body.result) {
      throw new Error(`Creating Ration DM failed (${response.status()}): ${JSON.stringify(body.errors)}`);
    }
    return body.result.rationDMIID;
  }

  /**
   * The app allows only ONE record per ration per date. Deletes every record
   * for this ration on this date — used before a test (leftovers from a crashed
   * run) and after it (whatever the test created, through the UI or the API).
   */
  async deleteIfExists(rationID: number, apiDate: string): Promise<void> {
    const existing = (await this.getAll()).filter(
      (r) => r.rationID === rationID && r.dmIdate.startsWith(apiDate),
    );
    for (const record of existing) await this.delete(record.rationDMIID);
  }

  /**
   * Rations that tests can safely use, in a STABLE order (sorted by id):
   *  - active
   *  - name appears exactly once (names repeat in this app, e.g. 138 x "Automation"),
   *    so the UI can select it by name without ambiguity
   *  - name has only plain characters, so it's safe inside a CSS [title="..."] selector
   * Every worker computes the same list, so "slot 1" means the same ration everywhere.
   */
  async getUniqueRations(): Promise<Ration[]> {
    const response = await this.getRations();
    if (!response.ok()) throw new Error(`Listing rations failed: ${response.status()}`);
    const body: ApiResponse<Ration[]> = await response.json();

    const nameCount = new Map<string, number>();
    for (const r of body.result) {
      nameCount.set(r.rationName, (nameCount.get(r.rationName) ?? 0) + 1);
    }

    return body.result
      .filter((r) => r.active)
      .filter((r) => nameCount.get(r.rationName) === 1)
      .filter((r) => /^[\w .-]+$/.test(r.rationName))
      .sort((a, b) => a.rationID - b.rationID);
  }
}
