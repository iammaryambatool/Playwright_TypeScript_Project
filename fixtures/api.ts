import { test as base, request, APIRequestContext, Page } from "@playwright/test";
import { AuthApi } from "../api/AuthApi";
import { InventoryApi } from "../api/InventoryApi";
import { RationDmApi } from "../api/RationDmApi";
import { LoginResult, Ration } from "../api/types";
import { requireEnv } from "../utils/env";
import { toApiDate } from "../utils/dates";
import { RationSlot } from "../utils/testData";

/** Cookies saved from a request context (Playwright's "storage state"). */
type StorageState = Awaited<ReturnType<APIRequestContext["storageState"]>>;

/** Everything one API login gives us. */
export interface AuthSession {
  /** User details from the login response (id, username, default location, token expiry). */
  user: LoginResult;
  /** The HttpOnly AccessToken / RefreshToken cookies the server set. */
  storageState: StorageState;
}

/**
 * localStorage values the CattleView frontend checks on start-up.
 * The token itself is in an HttpOnly cookie (JavaScript can't read it), so the
 * app keeps its expiry + user info here. Without them it redirects to /login,
 * and without the location the dashboard shows no data.
 */
const STORAGE_KEYS = {
  tokenExpiry: "CATTLE_VIEW_ACCESS_TOKEN_EXPIRY",
  userInfo: "CATTLE_VIEW_USER_INFO",
  defaultLocation: "CATTLE_VIEW_DEFAULT_LOCATION",
} as const;

type TestFixtures = {
  /** Request context pointed at the API, WITHOUT login cookies (for login and negative tests). */
  apiRequest: APIRequestContext;
  authApi: AuthApi;
  inventoryApi: InventoryApi;
  /** Browser page that starts already logged in (cookies + app state injected, no login UI). */
  loggedInPage: Page;
  rationDmApi: RationDmApi;
  /**
   * Gives the test the ration for its slot, with NO Ration DM record for today.
   * After the test (even if it fails) any record for that ration and today is deleted.
   */
  rationForTest: (slot: RationSlot) => Promise<Ration>;
};

type WorkerFixtures = {
  /** Result of logging in through the API once per worker: user details + login cookies. */
  session: AuthSession;
  /** Request context that sends the login cookies on every call. */
  authRequest: APIRequestContext;
  /** Rations with unique names, sorted by id — fetched once per worker. */
  uniqueRations: Ration[];
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // ---------- Worker scope: created ONCE per worker, shared by all its tests ----------

  // Log in through the API once. The server answers with HttpOnly cookies, which
  // the request context stores; storageState() copies them so other contexts
  // (API and browser) can reuse the same login.
  session: [
    async ({}, use) => {
      const loginContext = await request.newContext({ baseURL: requireEnv("API_BASE_URL") });
      const user = await new AuthApi(loginContext).getSession(
        requireEnv("CV_USERNAME"),
        requireEnv("CV_PASSWORD"),
      );
      const storageState = await loginContext.storageState();
      await loginContext.dispose();

      if (!storageState.cookies.some((c) => c.name === "AccessToken")) {
        throw new Error("Login succeeded but the server set no AccessToken cookie");
      }
      await use({ user, storageState });
    },
    { scope: "worker" },
  ],

  // An API context that starts with the login cookies, so every call is authenticated.
  authRequest: [
    async ({ session }, use) => {
      const authContext = await request.newContext({
        baseURL: requireEnv("API_BASE_URL"),
        storageState: session.storageState,
      });
      await use(authContext); // tests run here
      await authContext.dispose();
    },
    { scope: "worker" },
  ],

  uniqueRations: [
    async ({ authRequest, session }, use) => {
      const rations = await new RationDmApi(authRequest, session.user.defaultLocationId).getUniqueRations();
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
    await use(new RationDmApi(authRequest, session.user.defaultLocationId));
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

  // Hybrid: reuse the API login in the browser, without going through the login form.
  //  1. Cookies: the browser sends AccessToken with every API call (same as after a real login).
  //  2. localStorage: addInitScript runs BEFORE the app's own JavaScript, so on start-up
  //     the app finds the expiry, user and location it expects and treats the user as logged in.
  loggedInPage: async ({ page, session }, use) => {
    await page.context().addCookies(session.storageState.cookies);

    const { user } = session;
    await page.addInitScript(
      ({ keys, expiry, userInfo, locationId }) => {
        // This function runs in the browser, so it can only use the values passed in.
        localStorage.setItem(keys.tokenExpiry, expiry);
        localStorage.setItem(keys.userInfo, userInfo);
        localStorage.setItem(keys.defaultLocation, locationId);
      },
      {
        keys: STORAGE_KEYS,
        // The app stores the expiry as epoch milliseconds; the API returns an ISO date
        expiry: String(Date.parse(user.accessTokenExpiresAt)),
        userInfo: JSON.stringify({ id: user.id, username: user.username, email: user.email }),
        locationId: String(user.defaultLocationId),
      },
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";
