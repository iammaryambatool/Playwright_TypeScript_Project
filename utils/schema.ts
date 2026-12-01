import { expect } from "@playwright/test";
import { z } from "zod";

/**
 * Asserts that `data` matches `schema` and returns it, typed.
 *
 * Uses safeParse + expect (not parse), so a mismatch shows up in reports as a
 * normal assertion failure with a readable message, e.g.
 *   ✖ Invalid input: expected number, received string
 *     → at result[0].head
 */
export function expectSchema<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  expect(
    result.success,
    result.success ? undefined : `Response does not match the schema:\n${z.prettifyError(result.error)}`,
  ).toBe(true);
  return result.data as z.infer<T>;
}
