import type { Case } from "./api";

export type Method = "certified_mail" | "fax" | "portal";

interface Recommendation {
  method: Method;
  reason: string;
  insurerMatched: boolean;
}

interface InsurerRule {
  pattern: RegExp;
  method: Method;
  reason: string;
}

const INSURER_RULES: InsurerRule[] = [
  {
    pattern: /kaiser/i,
    method: "portal",
    reason: "Kaiser Permanente only accepts appeals through their member portal.",
  },
  {
    pattern: /cigna/i,
    method: "fax",
    reason: "Cigna processes appeals fastest via their appeals fax line.",
  },
  {
    pattern: /aetna|cvs health/i,
    method: "fax",
    reason: "Aetna's provider appeals unit prefers fax submissions.",
  },
  {
    pattern: /unitedhealth|united healthcare|uhc|optum/i,
    method: "portal",
    reason: "UnitedHealthcare appeals go through the myuhc portal for tracking.",
  },
  {
    pattern: /humana/i,
    method: "fax",
    reason: "Humana appeals are routed via fax to their grievance team.",
  },
  {
    pattern: /anthem|elevance|blue cross|blue shield|bcbs/i,
    method: "certified_mail",
    reason: "Blue Cross / Anthem plans require paper trail — certified mail is strongest.",
  },
  {
    pattern: /medicare|cms/i,
    method: "certified_mail",
    reason: "Medicare redetermination requires certified mail for timely filing proof.",
  },
  {
    pattern: /medicaid/i,
    method: "certified_mail",
    reason: "State Medicaid appeals require certified mail with delivery receipt.",
  },
  {
    pattern: /oscar/i,
    method: "portal",
    reason: "Oscar Health handles member appeals entirely through their app/portal.",
  },
  {
    pattern: /molina|centene|wellcare/i,
    method: "fax",
    reason: "Managed-care plans prefer fax for provider appeals.",
  },
];

export function recommendMethod(c: Case): Recommendation {
  const insurer = c.classification?.insurer ?? "";
  const framework = c.classification?.legalFramework ?? "";

  for (const rule of INSURER_RULES) {
    if (rule.pattern.test(insurer)) {
      return { method: rule.method, reason: rule.reason, insurerMatched: true };
    }
  }

  if (/erisa/i.test(framework)) {
    return {
      method: "certified_mail",
      reason: "ERISA plans require proof of timely filing — certified mail is safest.",
      insurerMatched: false,
    };
  }

  if (c.type === "prior_auth_rejection") {
    return {
      method: "fax",
      reason: "Prior-auth appeals are time-sensitive — fax lands same day.",
      insurerMatched: false,
    };
  }

  return {
    method: "certified_mail",
    reason: "Certified mail gives the strongest proof of delivery for any insurer.",
    insurerMatched: false,
  };
}

export function methodLabel(m: Method): string {
  return m === "certified_mail" ? "certified mail" : m === "fax" ? "fax" : "insurer portal";
}
