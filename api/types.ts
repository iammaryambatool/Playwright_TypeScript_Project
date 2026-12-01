import { z } from "zod";
import {
  InventoryItemSchema,
  LoginResultSchema,
  RationDmSchema,
  RationSchema,
} from "./schemas";

/** Every response from this API is wrapped in the same envelope. */
export interface ApiResponse<T> {
  result: T;
  success: boolean;
  message: string;
  errors: unknown;
  traceId: string | null;
  timestamp: string;
}

/** List endpoints add paging fields next to the usual envelope. */
export interface PagedResponse<T> extends ApiResponse<T[]> {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
}

// Data types are GENERATED from the Zod schemas (api/schemas.ts),
// so the type and the run-time check can never disagree.
export type LoginResult = z.infer<typeof LoginResultSchema>;
export type InventoryItem = z.infer<typeof InventoryItemSchema>;
export type Ration = z.infer<typeof RationSchema>;
export type RationDm = z.infer<typeof RationDmSchema>;

// ---------- Request bodies (we build these ourselves, so plain types are enough) ----------

export interface LoginRequest {
  username: string;
  password: string;
  appId: number;
}

/** Body for create (no rationDMIID) and update (with rationDMIID). */
export interface SaveRationDmRequest {
  rationDMIID?: number;
  rationID: number;
  dmIdate: string; // "YYYY-MM-DD"
  dmi: number;
}
