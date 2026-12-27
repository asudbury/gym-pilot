import { afterEach, describe, expect, it, vi } from "vitest";
import { createUUID, isValidUuid, normalizeUserRoles } from "./utils";

describe("createUUID", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a valid UUID", () => {
    expect(isValidUuid(createUUID())).toBe(true);
  });

  it("builds a valid version 4 UUID when randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: crypto.getRandomValues.bind(crypto),
    });

    const uuid = createUUID();

    expect(isValidUuid(uuid)).toBe(true);
    expect(uuid[14]).toBe("4");
    expect(["8", "9", "a", "b"]).toContain(uuid[19]);
  });
});

describe("normalizeUserRoles", () => {
  it("keeps only known roles", () => {
    expect(normalizeUserRoles(["trainer", "owner", "admin"])).toEqual([
      "trainer",
      "admin",
    ]);
  });

  it("falls back to the given role, then to client", () => {
    expect(normalizeUserRoles(["owner"], "trainer")).toEqual(["trainer"]);
    expect(normalizeUserRoles(null)).toEqual(["client"]);
  });
});
