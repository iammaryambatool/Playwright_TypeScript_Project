/** Every response from this API is wrapped in the same envelope. */
export interface ApiResponse<T> {
  result: T;
  success: boolean;
  message: string;
  errors: unknown;
  traceId: string | null;
  timestamp: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  appId: number;
}

export interface LoginResult {
  id: number;
  username: string;
  email: string;
  fullName: string;
  defaultLocationId: number;
  /** No longer filled: the token now comes as an HttpOnly "AccessToken" cookie. */
  jwtToken: string | null;
  /** When the AccessToken cookie expires (ISO date-time, UTC). */
  accessTokenExpiresAt: string;
}

export interface InventoryItem {
  breedGroupCode: string;
  animalType: string;
  head: number;
}

/** List endpoints add paging fields next to the usual envelope. */
export interface PagedResponse<T> extends ApiResponse<T[]> {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
}

export interface Ration {
  rationID: number;
  rationName: string;
  active: boolean;
}

/** One record on the Ration DM screen: dry matter (dmi) for a ration on a date. */
export interface RationDm {
  rationDMIID: number;
  locationID: number;
  rationID: number;
  dmIdate: string; // e.g. "2026-11-30T00:00:00"
  dmi: number;
  ration: Ration;
}

/** Body for create (no rationDMIID) and update (with rationDMIID). */
export interface SaveRationDmRequest {
  rationDMIID?: number;
  rationID: number;
  dmIdate: string; // "YYYY-MM-DD"
  dmi: number;
}
