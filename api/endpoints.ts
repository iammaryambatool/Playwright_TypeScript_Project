/**
 * All API paths in one place. They are relative to API_BASE_URL,
 * so no leading slash (a leading "/" would drop any path in the base URL).
 */
export const ENDPOINTS = {
  authenticate: "UserManagementAPI8/api/v1/account/authenticate",
  inventory: (locationId: number) =>
    `CattleViewAPI8/api/v1/Dashboard/Location/${locationId}/Inventory`,
} as const;
