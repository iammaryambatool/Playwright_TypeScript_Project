/**
 * All API paths in one place. They are relative to API_BASE_URL,
 * so no leading slash (a leading "/" would drop any path in the base URL).
 */
export const ENDPOINTS = {
  authenticate: "UserManagementAPI8/api/v1/account/authenticate",
  inventory: (locationId: number) =>
    `CattleViewAPI8/api/v1/Dashboard/Location/${locationId}/Inventory`,

  // Inventory > Ration DM screen
  rations: "CattleViewAPI8/api/v1/MillOps/GetRation", // GET ?locationId=
  rationDmList: "CattleViewAPI8/api/v1/RationDMI/GetRationDMI", // POST (paged list)
  rationDmSave: "CattleViewAPI8/api/v1/RationDMI/PostRationDMI", // POST (create, or update when rationDMIID is sent)
  rationDmDelete: "CattleViewAPI8/api/v1/RationDMI/DeleteRationDMI", // DELETE ?locationId=&rationDMIID=
} as const;
