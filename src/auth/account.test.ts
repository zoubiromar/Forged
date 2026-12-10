import { describe, expect, it } from "vitest";
import { friendlyError, isNetworkError } from "./account";

describe("friendlyError", () => {
  it("explains each way creating an account or logging in can fail", () => {
    expect(friendlyError({ code: "user_already_exists", status: 422, message: "User already registered" })).toMatch(/already has an account/);
    expect(friendlyError({ message: "User already registered" })).toMatch(/already has an account/);
    expect(friendlyError({ code: "invalid_credentials", status: 400, message: "Invalid login credentials" })).toBe("Wrong email or password.");
    expect(friendlyError({ code: "weak_password", status: 422, message: "Password should be at least 8 characters." })).toMatch(/at least 8/);
    expect(friendlyError({ message: "Password should be at least 8 characters." })).toMatch(/at least 8/);
    expect(friendlyError({ code: "over_request_rate_limit", status: 429 })).toMatch(/Too many tries/);
    expect(friendlyError({ name: "AuthRetryableFetchError", status: 503, message: "Service Unavailable" })).toMatch(/isn't answering/);
    expect(friendlyError({ weird: true })).toMatch(/Something went wrong/);
  });

  it("recognizes being offline in every browser's wording", () => {
    expect(friendlyError({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toMatch(/offline/);
    for (const message of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource.", "TypeError: fetch failed"]) {
      expect(isNetworkError({ message })).toBe(true);
    }
    expect(isNetworkError({ name: "TimeoutError", message: "signal timed out" })).toBe(true);
    expect(isNetworkError({ message: "AbortError: signal is aborted without reason" })).toBe(true);
    expect(isNetworkError({ message: "permission denied for table forge_state" })).toBe(false);
  });
});
