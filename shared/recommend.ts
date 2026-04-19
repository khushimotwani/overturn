import type { Classification } from "./types";

export type SubmissionMethod = "certified_mail" | "fax" | "portal";

interface Rule {
  pattern: RegExp;
  method: SubmissionMethod;
}

const INSURER_RULES: Rule[] = [
  { pattern: /kaiser/i, method: "portal" },
  { pattern: /cigna/i, method: "fax" },
  { pattern: /aetna|cvs health/i, method: "fax" },
  { pattern: /unitedhealth|united healthcare|uhc|optum/i, method: "portal" },
  { pattern: /humana/i, method: "fax" },
  { pattern: /anthem|elevance|blue cross|blue shield|bcbs/i, method: "certified_mail" },
  { pattern: /medicare|cms/i, method: "certified_mail" },
  { pattern: /medicaid/i, method: "certified_mail" },
  { pattern: /oscar/i, method: "portal" },
  { pattern: /molina|centene|wellcare/i, method: "fax" },
];

export function recommendMethod(
  classification: Classification | null,
  caseType?: string,
): SubmissionMethod {
  const insurer = classification?.insurer ?? "";
  const framework = classification?.legalFramework ?? "";

  for (const rule of INSURER_RULES) {
    if (rule.pattern.test(insurer)) return rule.method;
  }
  // Unknown insurer → portal stub; certified mail would 422 on Lob
  // (fallback address has no valid state).
  if (!insurer || /^unknown/i.test(insurer)) return "portal";
  if (/erisa/i.test(framework)) return "certified_mail";
  if (caseType === "prior_auth_rejection") return "fax";
  return "certified_mail";
}
