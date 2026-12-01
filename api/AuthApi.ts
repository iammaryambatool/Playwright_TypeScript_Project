import { APIRequestContext, APIResponse } from "@playwright/test";
import { ENDPOINTS } from "./endpoints";
import { ApiResponse, LoginResult } from "./types";

/** CattleView's application id, sent with every login request. */
const CATTLE_VIEW_APP_ID = 1;

/** API client for authentication — the "page object" for the login endpoint. */
export class AuthApi {
  constructor(private readonly request: APIRequestContext) {}

  /** Sends the login request and returns the raw response, so tests can check status codes. */
  async login(username: string, password: string): Promise<APIResponse> {
    return this.request.post(ENDPOINTS.authenticate, {
      data: { username, password, appId: CATTLE_VIEW_APP_ID },
    });
  }

  /**
   * Logs in and returns the user details (id, default location, token expiry...).
   * Throws if login fails.
   *
   * The token itself is NOT in the response: the server sets it as HttpOnly
   * cookies (AccessToken + RefreshToken). The request context stores those
   * cookies automatically, so later calls on the SAME context are logged in.
   */
  async getSession(username: string, password: string): Promise<LoginResult> {
    const response = await this.login(username, password);
    if (!response.ok()) {
      throw new Error(`Login failed with status ${response.status()}`);
    }
    const body: ApiResponse<LoginResult> = await response.json();
    return body.result;
  }
}
