import { z } from "zod";

/*
 * Response schemas: the shape of each API response, checked at RUN TIME.
 *
 * A TypeScript interface only exists while compiling: `const body: Foo = await
 * response.json()` checks nothing. These schemas validate the real JSON, and the
 * TypeScript types in types.ts are generated from them (z.infer), so the shape
 * is written once and is both type-checked and run-time checked.
 *
 * z.object() ignores extra fields the API adds; it fails on missing fields,
 * wrong types and wrong formats.
 */

/** Every response is wrapped in the same envelope; only `result` changes. */
export const apiResponse = <T extends z.ZodType>(result: T) =>
  z.object({
    result,
    success: z.boolean(),
    message: z.string(),
    errors: z.unknown(),
    traceId: z.string().nullable(),
    timestamp: z.string(),
  });

/** List endpoints add paging fields next to the envelope. */
export const pagedResponse = <T extends z.ZodType>(item: T) =>
  apiResponse(z.array(item)).extend({
    pageNumber: z.number().int().nonnegative(),
    pageSize: z.number().int().positive(),
    totalRecords: z.number().int().nonnegative(),
  });

// ---------- Auth ----------

export const LoginResultSchema = z.object({
  id: z.number().int().positive(),
  username: z.string().min(1),
  email: z.email(),
  fullName: z.string(),
  defaultLocationId: z.number().int().positive(),
  // Security rule as a schema rule: the token is only sent as an HttpOnly
  // cookie and must never appear in the body (readable by JavaScript).
  jwtToken: z.null(),
  accessTokenExpiresAt: z.iso.datetime(), // e.g. "2026-12-01T14:32:29.1792802Z"
});
export const LoginResponseSchema = apiResponse(LoginResultSchema);

/** Failed login: no user data at all. */
export const LoginFailedResponseSchema = apiResponse(z.null());

// ---------- Dashboard inventory ----------

export const InventoryItemSchema = z.object({
  breedGroupCode: z.string(),
  animalType: z.string(),
  head: z.number().int().nonnegative(),
});
export const InventoryResponseSchema = apiResponse(z.array(InventoryItemSchema));

// ---------- Ration DM ----------

export const RationSchema = z.object({
  rationID: z.number().int().nonnegative(),
  rationName: z.string(),
  active: z.boolean(),
});
export const RationsResponseSchema = apiResponse(z.array(RationSchema));

export const RationDmSchema = z.object({
  rationDMIID: z.number().int().positive(),
  locationID: z.number().int().positive(),
  rationID: z.number().int().nonnegative(),
  dmIdate: z.iso.datetime({ local: true }), // "2026-11-30T00:00:00" — no timezone
  dmi: z.number().nonnegative(),
  ration: RationSchema,
});
export const RationDmResponseSchema = apiResponse(RationDmSchema);
export const RationDmListSchema = pagedResponse(RationDmSchema);
