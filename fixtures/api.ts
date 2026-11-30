import { test as base, request, APIRequestContext, Page } from "@playwright/test";
import { AuthApi } from "../api/AuthApi";
import { InventoryApi } from "../api/InventoryApi";
import { RationDmApi } from "../api/RationDmApi";
import { LoginResult } from "../api/types";
import { requireEnv } from "../utils/env";

/** localStorage keys the CattleView frontend reads to decide who is logged in. */
const STORAGE_KEYS = {
  token: "CATTLE_VIEW_ACCESS_TOKEN",
  defaultLocation: "CATTLE_VIEW_DEFAULT_LOCATION",
} as const;

type TestFixtures = {
  /** Request context pointed at the API, WITHOUT a token (for login and negative tests). */
  apiRequest: APIRequestContext;
  authApi: AuthApi;
  inventoryApi: InventoryApi;
  /** Browser page that starts already logged in (token injected, no login UI). */
  loggedInPage: Page;
  rationDmApi: RationDmApi;
  /** Register Ration DM records a test creates; they are deleted after the test, even if it fails. */
  rationDmCleanup: { track: (rationDMIID: number) => void };
};

type WorkerFixtures = {
  /** Result of logging in through the API once per worker: token, user, default location. */
  session: LoginResult;
  /** Request context that sends "Authorization: Bearer <token>" on every call. */
  authRequest: APIRequestContext;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // ---------- Worker scope: created ONCE per worker, shared by all its tests ----------

  // Log in through the API once. The built-in `request` fixture is per-test,
  // so a worker fixture creates (and disposes) its own request context.
  session: [
    async ({}, use) => {
      const loginContext = await request.newContext({ baseURL: requireEnv("API_BASE_URL") });
      const session = await new AuthApi(loginContext).getSession(
        requireEnv("CV_USERNAME"),
        requireEnv("CV_PASSWORD"),
      );
      await loginContext.dispose();
      await use(session);
    },
    { scope: "worker" },
  ],

  authRequest: [
    async ({ session }, use) => {
      const authContext = await request.newContext({
        baseURL: requireEnv("API_BASE_URL"),
        extraHTTPHeaders: { Authorization: `Bearer ${session.jwtToken}` },
      });
      await use(authContext); // tests run here
      await authContext.dispose();
    },
    { scope: "worker" },
  ],

  // ---------- Test scope: created fresh for every test ----------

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

  rationDmApi: async ({ authRequest, session }, use) => {
    await use(new RationDmApi(authRequest, session.defaultLocationId));
  },

  // Setup: an empty list. Test: calls track(id) for each record it creates.
  // Teardown (after use): deletes them through the API — this runs even when
  // the test fails, so the shared dev environment doesn't fill up with test data.
  rationDmCleanup: async ({ rationDmApi }, use) => {
    const createdIds: number[] = [];
    await use({ track: (id) => createdIds.push(id) });
    for (const id of createdIds) {
      await rationDmApi.delete(id); // already-deleted ids just return success: false
    }
  },

  // Hybrid: reuse the API login and hand it to the browser.
  // addInitScript runs inside the browser BEFORE the app's own JavaScript,
  // so the app finds the token on start-up and treats the user as logged in.
  loggedInPage: async ({ page, session }, use) => {
    await page.addInitScript(
      ({ keys, token, locationId }) => {
        // This function runs in the browser, so it can only use the values passed in.
        localStorage.setItem(keys.token, token);
        localStorage.setItem(keys.defaultLocation, String(locationId));
      },
      { keys: STORAGE_KEYS, token: session.jwtToken, locationId: session.defaultLocationId },
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";
