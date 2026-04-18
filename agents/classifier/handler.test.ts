import { describe, it, expect } from "bun:test";
import { ClassificationSchema } from "../../shared/types";

describe("classifier schema", () => {
  it("validates correct classification", () => {
    const input = {
      caseType: "claim_denial",
      legalFramework: "erisa",
      insurer: "Anthem",
      diagnosisCode: "M54.5",
      procedureCode: "99213",
      denialReason: "Not medically necessary",
      claimAmount: 4237.5,
      deadlineDate: "2026-10-15",
      confidence: 0.92,
      reasoning: "Clear ERISA medical necessity denial.",
    };

    const result = ClassificationSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it("rejects unknown caseType", () => {
    const input = {
      caseType: "random_thing",
      legalFramework: "erisa",
      insurer: "Anthem",
      denialReason: "reason",
      deadlineDate: "2026-10-15",
      confidence: 0.5,
      reasoning: "reason",
    };

    const result = ClassificationSchema.safeParse(input);
    expect(result.success).toBe(false);
  });

  it("rejects confidence out of range", () => {
    const input = {
      caseType: "claim_denial",
      legalFramework: "erisa",
      insurer: "Anthem",
      denialReason: "reason",
      deadlineDate: "2026-10-15",
      confidence: 1.5,
      reasoning: "reason",
    };

    const result = ClassificationSchema.safeParse(input);
    expect(result.success).toBe(false);
  });
});
