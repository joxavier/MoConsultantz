import { describe, expect, it } from "vitest";
import { projectAssetValue } from "./AssetTrendModel";

describe("projectAssetValue", () => {
  it("compounds a 6% annual return over three years from a base of 100", () => {
    expect(projectAssetValue(6, 3)).toBeCloseTo(119.1016, 4);
  });

  it("keeps the base value unchanged at year zero", () => {
    expect(projectAssetValue(8, 0)).toBe(100);
  });

  it("supports negative return assumptions", () => {
    expect(projectAssetValue(-10, 2)).toBeCloseTo(81, 4);
  });

  it("rejects a negative time horizon", () => {
    expect(() => projectAssetValue(5, -1)).toThrow("non-negative time horizon");
  });
});
