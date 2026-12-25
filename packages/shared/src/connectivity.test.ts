import { describe, expect, it } from "vitest";
import { isNetworkError } from "./connectivity";

describe("isNetworkError", () => {
  it.each([
    new TypeError("Failed to fetch"),
    new TypeError("Load failed"),
    { message: "TypeError: Failed to fetch", code: "" },
    { name: "AuthRetryableFetchError", message: "{}" },
  ])("recognises an unreachable backend: %o", (error) => {
    expect(isNetworkError(error)).toBe(true);
  });

  it.each([
    { message: "new row violates row-level security policy", code: "42501" },
    new Error("Could not save workout items"),
    null,
    "Failed to fetch",
  ])("leaves other errors alone: %o", (error) => {
    expect(isNetworkError(error)).toBe(false);
  });
});
