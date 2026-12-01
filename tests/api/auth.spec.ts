import { APIResponse } from "@playwright/test";
import { test, expect } from "../../fixtures/api";
import { ApiResponse, LoginResult } from "../../api/types";
import { requireEnv } from "../../utils/env";

/** All Set-Cookie headers of a response (there can be several, so use headersArray). */
function setCookieHeaders(response: APIResponse): string[] {
  return response
    .headersArray()
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);
}

test.describe("Auth API Tests", () => {
  test("User can login with valid credentials", async ({ authApi }) => {
    const username = requireEnv("CV_USERNAME");
    const response = await authApi.login(username, requireEnv("CV_PASSWORD"));

    expect(response.status()).toBe(200);
    const responseBody: ApiResponse<LoginResult> = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody.result.username).toBe(username);
    expect(Date.parse(responseBody.result.accessTokenExpiresAt)).toBeGreaterThan(Date.now());
  });

  test("Login sets the access token as a secure HttpOnly cookie, not in the body", async ({
    authApi,
  }) => {
    const response = await authApi.login(requireEnv("CV_USERNAME"), requireEnv("CV_PASSWORD"));
    expect(response.status()).toBe(200);

    const accessCookie = setCookieHeaders(response).find((c) => c.startsWith("AccessToken="));
    expect(accessCookie, "AccessToken cookie should be set").toBeDefined();
    // HttpOnly: page JavaScript can't read it (protects against XSS token theft)
    expect(accessCookie).toMatch(/;\s*httponly/i);
    // Secure: only sent over HTTPS
    expect(accessCookie).toMatch(/;\s*secure/i);

    // The token must not be exposed to JavaScript through the response body either
    const responseBody: ApiResponse<LoginResult> = await response.json();
    expect(responseBody.result.jwtToken).toBeNull();
  });

  test("User cannot login with invalid credentials", async ({ authApi }) => {
    const response = await authApi.login("invalid_user_123", "wrong_password");

    expect(response.status()).toBe(401);
    const responseBody: ApiResponse<null> = await response.json();
    expect(responseBody.success).toBe(false);
    expect(responseBody.result).toBeNull();
    expect(responseBody.message).toBe("Invalid login credentials.");
    // ...and no session cookie is handed out
    expect(setCookieHeaders(response).some((c) => c.startsWith("AccessToken="))).toBe(false);
  });
});
