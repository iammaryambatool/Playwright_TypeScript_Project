import { test as base, request, APIRequestContext } from "@playwright/test";
import { AuthApi } from "../api/AuthApi";
import { InventoryApi } from "../api/InventoryApi";
import { requireEnv } from "../utils/env";

type TestFixtures = {
  /** Request context pointed at the API, WITHOUT a token (for login and negative tests). */
  apiRequest: APIRequestContext;
  authApi: AuthApi;
  inventoryApi: InventoryApi;
};

type WorkerFixtures = {
  /** Request context that sends "Authorization: Bearer <token>" on every call. */
  authRequest: APIRequestContext;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // Worker scope: log in ONCE per worker and share the token with all its tests.
  // The built-in `request` fixture is per-test, so we create our own contexts here.
  authRequest: [
    async ({}, use) => {
      const baseURL = requireEnv("API_BASE_URL");

      const loginContext = await request.newContext({ baseURL });
      const token = await new AuthApi(loginContext).getToken(
        requireEnv("CV_USERNAME"),
        requireEnv("CV_PASSWORD"),
      );
      await loginContext.dispose();

      const authContext = await request.newContext({
        baseURL,
        extraHTTPHeaders: { Authorization: `Bearer ${token}` },
      });
      await use(authContext); // tests run here
      await authContext.dispose();
    },
    { scope: "worker" },
  ],

  apiRequest: async ({}, use) => {
    const context = await request.newContext({ baseURL: requireEnv("API_BASE_URL") });
    await use(context);
    await context.dispose();
  },

  authApi: async ({ apiRequest }, use) => {
    await use(new AuthApi(apiRequest));
  },

  inventoryApi: async ({ authRequest }, use) => {
    await use(new InventoryApi(authRequest));
  },
});

export { expect } from "@playwright/test";
