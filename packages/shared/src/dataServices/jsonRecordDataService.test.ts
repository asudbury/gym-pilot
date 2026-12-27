import { describe, expect, it } from "vitest";
import { normalizeFavoriteStorageValue } from "./jsonRecordDataService";

describe("json record data helpers", () => {
  it("normalizes favorites payload into favorites and folders", () => {
    const normalized = normalizeFavoriteStorageValue({
      favorites: [{ path: "/foo", label: "Foo", folder: "  Strength  " }],
      folders: ["  A ", "A", "B"],
    });

    expect(normalized.favorites).toEqual([
      { path: "/foo", label: "Foo", folder: "Strength" },
    ]);
    expect(normalized.folders).toEqual(["A", "B"]);
  });
});
