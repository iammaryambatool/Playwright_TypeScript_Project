/**
 * Which "slot" of the unique-rations list each Ration DM test uses.
 *
 * Tests don't hard-code ration names (they can be renamed). Instead, the
 * `rationForTest` fixture gives each test the ration at its slot in a stable,
 * sorted list. Because the app allows one record per ration per date, every
 * test that writes data needs its OWN slot — keep them all here so a clash is obvious.
 */
export const RATION_SLOT = {
  uiCreate: 0,
  uiUpdate: 1,
  uiDelete: 2,
  uiCancelDelete: 3,
  uiDuplicate: 4,
  apiCrud: 5,
  apiDuplicate: 6,
} as const;

export type RationSlot = (typeof RATION_SLOT)[keyof typeof RATION_SLOT];
