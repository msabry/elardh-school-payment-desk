import { describe, expect, it } from "vitest";
import { equalShares, splitError } from "@/lib/split-payments";

describe("multi-child payment allocation", () => {
  it("defaults to two equal children", () => expect(equalShares(100)).toEqual([50, 50]));
  it("supports adding a third and more children", () => {
    expect(equalShares(90, 3)).toEqual([30, 30, 30]);
    expect(equalShares(100, 4)).toEqual([25, 25, 25, 25]);
  });
  it("preserves every piastre for indivisible totals", () => expect(equalShares(100, 3)).toEqual([33.34, 33.33, 33.33]));
  it("accepts unequal manual shares that match the total", () => expect(splitError(100, [{kidId:"1",amount:40},{kidId:"2",amount:60}])).toBeNull());
  it("rejects a sum different from the payment", () => expect(splitError(100, [{kidId:"1",amount:50},{kidId:"2",amount:60}])).not.toBeNull());
  it("rejects the same child twice", () => expect(splitError(100, [{kidId:"1",amount:50},{kidId:"1",amount:50}])).not.toBeNull());
  it("requires at least two selected children", () => {
    expect(splitError(100, [{kidId:"1",amount:100}])).not.toBeNull();
    expect(splitError(100, [{kidId:"1",amount:50},{kidId:"",amount:50}])).not.toBeNull();
  });
  it("rejects zero, nonfinite and sub-piastre shares", () => {
    for (const amount of [0, NaN, Infinity, 0.001]) expect(splitError(100, [{kidId:"1",amount},{kidId:"2",amount:100}])).not.toBeNull();
  });
});
