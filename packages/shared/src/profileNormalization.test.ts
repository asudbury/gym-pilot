import { describe, expect, it } from "vitest";
import {
  createEmptyProfileSnapshot,
  groupRolesByUserId,
  normalizeProfileAccessTier,
  normalizeProfileRoles,
  normalizeProfileSnapshotRow,
  profileRowToSupabaseProfile,
  rolesFromRoleRows,
} from "./profileNormalization";

describe("normalizeProfileAccessTier", () => {
  it("accepts paid tiers in any case and with spaces", () => {
    expect(normalizeProfileAccessTier(" Gold ")).toBe("gold");
    expect(normalizeProfileAccessTier("silver")).toBe("silver");
    expect(normalizeProfileAccessTier("BRONZE")).toBe("bronze");
  });

  it("treats anything else as free", () => {
    expect(normalizeProfileAccessTier("platinum")).toBe("free");
    expect(normalizeProfileAccessTier(null)).toBe("free");
    expect(normalizeProfileAccessTier(3)).toBe("free");
  });
});

describe("normalizeProfileRoles", () => {
  it("keeps only known roles and never adds a default", () => {
    expect(normalizeProfileRoles(["trainer", "boss", "", 7, "admin"])).toEqual([
      "trainer",
      "admin",
    ]);
    expect(normalizeProfileRoles([])).toEqual([]);
    expect(normalizeProfileRoles("admin")).toEqual([]);
  });
});

describe("role rows", () => {
  const rows = [
    { user_id: "a", role: "client" },
    { user_id: "b", role: "trainer" },
    { user_id: "a", role: "admin" },
    { user_id: "b", role: "nonsense" },
    { role: "admin" },
    null,
  ];

  it("reads the roles from a user's rows", () => {
    expect(rolesFromRoleRows(rows.slice(0, 1))).toEqual(["client"]);
    expect(rolesFromRoleRows(null)).toEqual([]);
  });

  it("groups rows by user id and drops rows without one", () => {
    expect(Object.fromEntries(groupRolesByUserId(rows))).toEqual({
      a: ["client", "admin"],
      b: ["trainer"],
    });
  });
});

describe("normalizeProfileSnapshotRow", () => {
  it("maps columns and fills gaps", () => {
    const snapshot = normalizeProfileSnapshotRow({
      friendly_name: "Sam",
      account_tier: "Gold",
      is_frozen: 1,
      access_ends_at: "2027-01-01",
      roles: ["client"],
      gym_name: 42,
    });

    expect(snapshot).toEqual({
      ...createEmptyProfileSnapshot(),
      friendlyName: "Sam",
      accountTier: "gold",
      isFrozen: true,
      accessEndsAt: "2027-01-01",
      roles: ["client"],
    });
  });

  it("turns an empty row into the empty snapshot", () => {
    expect(normalizeProfileSnapshotRow({})).toEqual(
      createEmptyProfileSnapshot(),
    );
  });
});

describe("profileRowToSupabaseProfile", () => {
  it("maps a row and attaches the given roles", () => {
    expect(
      profileRowToSupabaseProfile(
        {
          id: 1,
          user_id: "u1",
          friendly_name: "Sam",
          account_tier: null,
          is_frozen: null,
          created_at: "2026-01-01",
        },
        ["trainer"],
      ),
    ).toEqual({
      id: "1",
      user_id: "u1",
      friendly_name: "Sam",
      application_name: null,
      gym_brand: null,
      gym_name: null,
      account_tier: "free",
      access_ends_at: null,
      is_frozen: false,
      roles: ["trainer"],
      trainer_id: null,
      must_change_password: false,
      created_at: "2026-01-01",
      updated_at: undefined,
    });
  });
});
