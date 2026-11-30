import { test as base, request, APIRequestContext, Page } from "@playwright/test";
import { AuthApi } from "../api/AuthApi";
import { InventoryApi } from "../api/InventoryApi";
import { RationDmApi } from "../api/RationDmApi";
import { LoginResult, Ration } from "../api/types";
import { requireEnv } from "../utils/env";
import { toApiDate } from "../utils/dates";
import { RationSlot } from "../utils/testData";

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
  /**
   * Gives the test the ration for its slot, with NO Ration DM record for today.
   * After the test (even if it fails) any record for that ration and today is deleted.
   */
  rationForTest: (slot: RationSlot) => Promise<Ration>;
};

type WorkerFixtures = {
  /** Result of logging in through the API once per worker: token, user, default location. */
  session: LoginResult;
  /** Request context that sends "Authorization: Bearer <token>" on every call. */
  authRequest: APIRequestContext;
  /** Rations with unique names, sorted by id — fetched once per worker. */
  uniqueRations: Ration[];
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

  uniqueRations: [
    async ({ authRequest, session }, use) => {
      const rations = await new RationDmApi(authRequest, session.defaultLocationId).getUniqueRations();
      await use(rations);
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

  // A fixture that returns a FUNCTION, so each test can say which slot it needs.
  //  - Setup (inside the function): pick the ration for the slot and delete any
  //    record it already has today (e.g. left over from a crashed run).
  //  - Teardown (after use): delete any record for those rations today. This runs
  //    even when the test fails, and also removes records created through the UI.
  rationForTest: async ({ uniqueRations, rationDmApi }, use, testInfo) => {
    const today = toApiDate(new Date());
    const usedRations: Ration[] = [];

    await use(async (slot) => {
      const ration = uniqueRations[slot];
      if (!ration) {
        throw new Error(`No ration for slot ${slot}: only ${uniqueRations.length} unique rations exist`);
      }
      await rationDmApi.deleteIfExists(ration.rationID, today);
      usedRations.push(ration);
      // Shown in the HTML report, so a failure tells you which ration was used
      testInfo.annotations.push({ type: "ration", description: `${ration.rationName} (id ${ration.rationID})` });
      return ration;
    });

    for (const ration of usedRations) {
      await rationDmApi.deleteIfExists(ration.rationID, today);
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
