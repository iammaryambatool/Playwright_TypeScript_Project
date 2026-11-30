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
   * The app allows only ONE record per ration per date. Delete any leftover
   * (e.g. from a test run that crashed before cleanup) so the test can start clean.
   */
  async deleteIfExists(rationID: number, apiDate: string): Promise<void> {
    const leftovers = (await this.getAll()).filter(
      (r) => r.rationID === rationID && r.dmIdate.startsWith(apiDate),
    );
    for (const record of leftovers) await this.delete(record.rationDMIID);
  }

  /** Finds a ration by its exact name. Throws if there isn't exactly one (names repeat in this app). */
  async findRationByName(name: string): Promise<Ration> {
    const body: ApiResponse<Ration[]> = await (await this.getRations()).json();
    const matches = body.result.filter((r) => r.rationName === name);
    if (matches.length !== 1) {
      throw new Error(`Expected exactly one ration named "${name}", found ${matches.length}`);
    }
    return matches[0];
  }
}
