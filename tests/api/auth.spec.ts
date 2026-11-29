import { test, expect } from "../../fixtures/api";
import { ApiResponse, LoginResult } from "../../api/types";
import { requireEnv } from "../../utils/env";

test.describe("Auth API Tests", () => {
  test("User can login with valid credentials", async ({ authApi }) => {
    const username = requireEnv("CV_USERNAME");
    const response = await authApi.login(username, requireEnv("CV_PASSWORD"));

    expect(response.status()).toBe(200);
    const responseBody: ApiResponse<LoginResult> = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody).toHaveProperty("result.jwtToken");
    expect(responseBody.result.jwtToken).toBeTruthy();
    expect(responseBody.result.username).toBe(username);
  });

  test("User cannot login with invalid credentials", async ({ authApi }) => {
    const response = await authApi.login("invalid_user_123", "wrong_password");

    expect(response.status()).toBe(401);
    const responseBody: ApiResponse<null> = await response.json();
    expect(responseBody.success).toBe(false);
    expect(responseBody.result).toBeNull();
    expect(responseBody.message).toBe("Invalid login credentials.");
  });
});
