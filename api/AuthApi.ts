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

  /** Logs in and returns the whole login result (token, user id, default location...). Throws if login fails. */
  async getSession(username: string, password: string): Promise<LoginResult> {
    const response = await this.login(username, password);
    if (!response.ok()) {
      throw new Error(`Login failed with status ${response.status()}`);
    }
    const body: ApiResponse<LoginResult> = await response.json();
    return body.result;
  }

  /** Logs in and returns only the JWT token. Throws if login fails. */
  async getToken(username: string, password: string): Promise<string> {
    const session = await this.getSession(username, password);
    return session.jwtToken;
  }
}
