/**
 * Date helpers. They use the LOCAL date (not toISOString(), which is UTC):
 * the app's date picker defaults to the browser's local "today", so near
 * midnight a UTC date could be a different day and break the tests.
 */
const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-11-30" — the format the API expects. */
export function toApiDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "11-30-2026" — the format shown on the Ration DM record cards. */
export function toCardDate(date: Date): string {
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${date.getFullYear()}`;
}
