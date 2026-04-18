import { describe, it, expect } from "bun:test";
import { isInsurerDomain } from "./handler";

describe("insurer domain detection", () => {
  it("detects known insurer domains", () => {
    expect(isInsurerDomain("claims@anthem.com")).toBe(true);
    expect(isInsurerDomain("donotreply@uhc.com")).toBe(true);
    expect(isInsurerDomain("billing@aetna.com")).toBe(true);
  });

  it("rejects unknown domains", () => {
    expect(isInsurerDomain("friend@gmail.com")).toBe(false);
    expect(isInsurerDomain("news@nytimes.com")).toBe(false);
  });
});
