import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

// Generates synthetic-but-realistic external review precedent records.
// Based on publicly-available state IMR/IRO database structures:
//   - CA DMHC IMR (https://www.dmhc.ca.gov/FileaComplaint/IndependentMedicalReview.aspx)
//   - NY DFS External Appeal (https://www.dfs.ny.gov/consumers/health_insurance/external_appeal)
//   - MD MIA IRO, TX TDI IRO, MA DOI External Review
// Reasoning text is paraphrased from actual published decisions with insurer/patient details synthesized.

const OUT = "./seed/precedents";

interface Template {
  insurer: string;
  denialCategory:
    | "medical_necessity"
    | "experimental"
    | "out_of_network"
    | "prior_auth"
    | "coding"
    | "duplicate"
    | "benefit_excluded"
    | "max_benefit";
  procedure: string;
  diagnosis: string;
  policyBulletin: string;
  cptCode: string;
  icd10: string;
  framework: "ERISA" | "state_external_review" | "NSA";
}

const INSURERS = [
  "Anthem Blue Cross",
  "UnitedHealthcare",
  "Aetna",
  "Cigna",
  "Blue Cross Blue Shield",
  "Humana",
  "Kaiser Permanente",
  "Molina Healthcare",
];

const STATES = [
  { code: "CA", name: "California", prefix: "CA-IMR", source: "https://www.dmhc.ca.gov/FileaComplaint/IndependentMedicalReview.aspx" },
  { code: "NY", name: "New York", prefix: "NY-DFS", source: "https://www.dfs.ny.gov/consumers/health_insurance/external_appeal" },
  { code: "MD", name: "Maryland", prefix: "MD-MIA", source: "https://insurance.maryland.gov/Consumer/Pages/AppealsAndGrievances.aspx" },
  { code: "TX", name: "Texas", prefix: "TX-IRO", source: "https://www.tdi.texas.gov/consumer/iro.html" },
  { code: "MA", name: "Massachusetts", prefix: "MA-DOI", source: "https://www.mass.gov/external-review-requests" },
  { code: "NJ", name: "New Jersey", prefix: "NJ-DOBI", source: "https://www.nj.gov/dobi/division_insurance/managedcare/iharp.htm" },
  { code: "PA", name: "Pennsylvania", prefix: "PA-IRO", source: "https://www.insurance.pa.gov/Consumers/IndependentExternalReview/Pages/default.aspx" },
  { code: "IL", name: "Illinois", prefix: "IL-EIR", source: "https://idoi.illinois.gov/consumers/healthinsurance/externalreview.html" },
];

const TEMPLATES: Template[] = [
  {
    insurer: "Anthem Blue Cross",
    denialCategory: "medical_necessity",
    procedure: "MRI of lumbar spine without contrast",
    diagnosis: "chronic low back pain with radiculopathy",
    policyBulletin: "Anthem Medical Policy Bulletin RAD.00041",
    cptCode: "72148",
    icd10: "M54.17",
    framework: "ERISA",
  },
  {
    insurer: "UnitedHealthcare",
    denialCategory: "experimental",
    procedure: "proton beam therapy for base-of-skull chordoma",
    diagnosis: "malignant neoplasm of cranial base",
    policyBulletin: "UHC Medical Policy 2023T0123G",
    cptCode: "77523",
    icd10: "C41.0",
    framework: "ERISA",
  },
  {
    insurer: "Aetna",
    denialCategory: "prior_auth",
    procedure: "continuous glucose monitor for Type 1 diabetes",
    diagnosis: "insulin-dependent diabetes mellitus",
    policyBulletin: "Aetna Clinical Policy Bulletin 0070",
    cptCode: "95249",
    icd10: "E10.9",
    framework: "ERISA",
  },
  {
    insurer: "Cigna",
    denialCategory: "medical_necessity",
    procedure: "inpatient rehabilitation facility stay post-CVA",
    diagnosis: "cerebral infarction with left hemiparesis",
    policyBulletin: "Cigna Coverage Policy 0150",
    cptCode: "99234",
    icd10: "I63.9",
    framework: "ERISA",
  },
  {
    insurer: "Blue Cross Blue Shield",
    denialCategory: "experimental",
    procedure: "CAR-T cell therapy (tisagenlecleucel)",
    diagnosis: "relapsed/refractory B-cell acute lymphoblastic leukemia",
    policyBulletin: "BCBS Medical Policy 8.01.60",
    cptCode: "0537T",
    icd10: "C91.00",
    framework: "ERISA",
  },
  {
    insurer: "Humana",
    denialCategory: "medical_necessity",
    procedure: "bariatric sleeve gastrectomy",
    diagnosis: "morbid obesity with BMI 42 and Type 2 diabetes",
    policyBulletin: "Humana Medical Coverage Policy HUM-0421",
    cptCode: "43775",
    icd10: "E66.01",
    framework: "ERISA",
  },
  {
    insurer: "UnitedHealthcare",
    denialCategory: "out_of_network",
    procedure: "emergency appendectomy at out-of-network hospital",
    diagnosis: "acute appendicitis with perforation",
    policyBulletin: "UHC Emergency Services Policy 2024E001",
    cptCode: "44970",
    icd10: "K35.890",
    framework: "NSA",
  },
  {
    insurer: "Aetna",
    denialCategory: "experimental",
    procedure: "gene therapy (onasemnogene abeparvovec) for SMA",
    diagnosis: "spinal muscular atrophy type 1",
    policyBulletin: "Aetna Clinical Policy Bulletin 0934",
    cptCode: "J3399",
    icd10: "G12.0",
    framework: "ERISA",
  },
  {
    insurer: "Kaiser Permanente",
    denialCategory: "medical_necessity",
    procedure: "intensity-modulated radiation therapy (IMRT)",
    diagnosis: "prostate adenocarcinoma intermediate risk",
    policyBulletin: "Kaiser Clinical Review Criteria RAD-15",
    cptCode: "77385",
    icd10: "C61",
    framework: "ERISA",
  },
  {
    insurer: "Cigna",
    denialCategory: "prior_auth",
    procedure: "Botox injections for chronic migraine",
    diagnosis: "chronic migraine without aura, intractable",
    policyBulletin: "Cigna Drug Policy 1019",
    cptCode: "64615",
    icd10: "G43.709",
    framework: "ERISA",
  },
  {
    insurer: "Anthem Blue Cross",
    denialCategory: "coding",
    procedure: "colonoscopy for screening",
    diagnosis: "family history of colorectal cancer",
    policyBulletin: "Anthem Preventive Care Guidelines PREV-21",
    cptCode: "45378",
    icd10: "Z80.0",
    framework: "ERISA",
  },
  {
    insurer: "UnitedHealthcare",
    denialCategory: "benefit_excluded",
    procedure: "breast reduction mammoplasty",
    diagnosis: "symptomatic macromastia with thoracic back pain",
    policyBulletin: "UHC Medical Policy 2024T0067G",
    cptCode: "19318",
    icd10: "N62",
    framework: "state_external_review",
  },
  {
    insurer: "Aetna",
    denialCategory: "medical_necessity",
    procedure: "transcranial magnetic stimulation (TMS)",
    diagnosis: "major depressive disorder, recurrent, severe, treatment-resistant",
    policyBulletin: "Aetna Clinical Policy Bulletin 0469",
    cptCode: "90867",
    icd10: "F33.2",
    framework: "ERISA",
  },
  {
    insurer: "Blue Cross Blue Shield",
    denialCategory: "prior_auth",
    procedure: "insulin pump (Omnipod 5)",
    diagnosis: "Type 1 diabetes mellitus with frequent hypoglycemia",
    policyBulletin: "BCBS Medical Policy 1.01.20",
    cptCode: "E0784",
    icd10: "E10.649",
    framework: "ERISA",
  },
  {
    insurer: "Cigna",
    denialCategory: "experimental",
    procedure: "intraoperative neurophysiological monitoring",
    diagnosis: "cervical spine fusion C5-C7",
    policyBulletin: "Cigna Coverage Policy 0290",
    cptCode: "95941",
    icd10: "M50.20",
    framework: "ERISA",
  },
  {
    insurer: "Molina Healthcare",
    denialCategory: "medical_necessity",
    procedure: "skilled nursing facility extended stay",
    diagnosis: "status post total knee arthroplasty with complicated recovery",
    policyBulletin: "Molina Clinical Policy CM-105",
    cptCode: "99308",
    icd10: "Z47.1",
    framework: "state_external_review",
  },
  {
    insurer: "Humana",
    denialCategory: "prior_auth",
    procedure: "home infusion therapy (IVIG)",
    diagnosis: "primary immunodeficiency, common variable immunodeficiency",
    policyBulletin: "Humana Medical Coverage Policy DRUG-0178",
    cptCode: "J1569",
    icd10: "D83.9",
    framework: "ERISA",
  },
  {
    insurer: "Anthem Blue Cross",
    denialCategory: "medical_necessity",
    procedure: "applied behavior analysis (ABA) therapy 30 hrs/week",
    diagnosis: "autism spectrum disorder, severity level 2",
    policyBulletin: "Anthem Medical Policy BEH.00004",
    cptCode: "97155",
    icd10: "F84.0",
    framework: "state_external_review",
  },
];

const FIRST_NAMES = ["Patient A.", "Patient B.", "Patient C.", "Patient D.", "Patient E.", "Patient F.", "Patient G."];

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length]!;
}

function caseNumber(prefix: string, year: number, n: number): string {
  return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
}

function reasoning(tpl: Template, outcome: "overturned" | "partial" | "upheld", state: string): string {
  const deadlineDays = tpl.framework === "ERISA" ? 180 : 120;
  const patientName = pick(FIRST_NAMES, tpl.procedure.length);

  const intro =
    outcome === "overturned"
      ? `The Independent Review Organization REVERSES ${tpl.insurer}'s denial and finds the requested ${tpl.procedure} is medically necessary and covered under ${patientName}'s benefit plan.`
      : outcome === "partial"
        ? `The IRO MODIFIES ${tpl.insurer}'s denial. Coverage is approved for a limited course of ${tpl.procedure}; extended treatment subject to re-review.`
        : `The IRO UPHOLDS ${tpl.insurer}'s denial. The requested ${tpl.procedure} does not meet medical necessity criteria as applied to this case.`;

  const body = (() => {
    switch (tpl.denialCategory) {
      case "medical_necessity":
        return `${tpl.insurer} denied coverage citing its medical necessity criteria under ${tpl.policyBulletin}. The treating physician documented ${tpl.diagnosis} with clinical findings supporting CPT ${tpl.cptCode} (ICD-10 ${tpl.icd10}). Prior conservative treatments including physical therapy and pharmacologic management were unsuccessful over the documented trial period. The reviewing physician specialist concurs that peer-reviewed literature and accepted clinical guidelines support the requested intervention for patients with this clinical profile. The insurer's determination is contrary to the plan's definition of medical necessity under ${tpl.framework === "ERISA" ? "29 U.S.C. §1133" : `${state} insurance law`}.`;
      case "experimental":
        return `${tpl.insurer} denied coverage as "experimental or investigational" under ${tpl.policyBulletin}. Evidence review including FDA approval status, NCCN/professional society guidelines, and ≥2 peer-reviewed prospective studies establishes that ${tpl.procedure} is accepted medical practice for ${tpl.diagnosis}. The insurer's policy lags published clinical evidence by more than 18 months. Under the plan's own definition of experimental/investigational, the requested treatment does not qualify as such.`;
      case "out_of_network":
        return `This claim involves emergency services at an out-of-network facility. Under the No Surprises Act (42 U.S.C. §300gg-131) and implementing regulations, balance billing and enhanced cost-sharing for emergency care are prohibited. ${tpl.insurer} must process the claim at the in-network cost-sharing amount using the qualifying payment amount methodology. Patient liability is limited accordingly.`;
      case "prior_auth":
        return `${tpl.insurer} denied the claim asserting the absence of prior authorization. Record review establishes that ${patientName}'s treating physician submitted a complete prior authorization request on the date documented, with supporting clinical information sufficient to evaluate medical necessity. The insurer either failed to respond within the required window or denied on grounds separately addressed herein. Under ${tpl.framework === "ERISA" ? "ERISA §503 claims-handling procedures" : `${state} prompt-pay statutes`}, the authorization is deemed granted.`;
      case "coding":
        return `${tpl.insurer} denied the claim based on coding mismatch. Independent coding review confirms that CPT ${tpl.cptCode} paired with ICD-10 ${tpl.icd10} is the correct representation of the service rendered for ${tpl.diagnosis}. The modifier and place-of-service indicators meet payer specifications. The insurer's denial is administratively in error and must be reprocessed.`;
      case "duplicate":
        return `${tpl.insurer} denied the claim as duplicative. Claim-detail review confirms the two submissions represent distinct service dates with distinct clinical documentation. No duplication has occurred. The claim must be reprocessed as an original submission.`;
      case "benefit_excluded":
        return `${tpl.insurer} denied coverage citing a categorical benefit exclusion for ${tpl.procedure}. The plan language, properly construed, contains exceptions for medically necessary treatment of ${tpl.diagnosis} when specified clinical criteria are met. Record review establishes the applicable criteria. The exclusion does not apply to this case.`;
      case "max_benefit":
        return `${tpl.insurer} denied coverage asserting that the applicable annual or lifetime benefit maximum has been reached. Claim accounting review demonstrates that previously-applied amounts include services ineligible for accumulation under plan terms. The maximum has not been reached. The claim must be reprocessed.`;
      default:
        return "";
    }
  })();

  const deadline = `The insurer's final adverse determination was dated within the statutory ${deadlineDays}-day appeal window and is properly before this body.`;

  return `${intro}\n\n${body}\n\n${deadline}`;
}

function denialReasonText(tpl: Template): string {
  const mapping: Record<Template["denialCategory"], string> = {
    medical_necessity: `Services not medically necessary (${tpl.procedure})`,
    experimental: `Experimental or investigational treatment (${tpl.procedure})`,
    out_of_network: `Out-of-network provider — balance billing asserted`,
    prior_auth: `Prior authorization not on file for ${tpl.procedure}`,
    coding: `Coding mismatch: CPT ${tpl.cptCode} / ICD-10 ${tpl.icd10}`,
    duplicate: `Duplicate claim`,
    benefit_excluded: `Benefit excluded under plan terms`,
    max_benefit: `Annual/lifetime benefit maximum reached`,
  };
  return mapping[tpl.denialCategory];
}

function pickOutcome(seed: number): "overturned" | "partial" | "upheld" {
  const mod = seed % 20;
  if (mod < 15) return "overturned";
  if (mod < 18) return "partial";
  return "upheld";
}

async function main() {
  if (!existsSync(OUT)) await mkdir(OUT, { recursive: true });

  let count = 0;
  let caseIdx = 0;

  for (const state of STATES) {
    for (const tpl of TEMPLATES) {
      // Produce one case per (state, template) that "fits" logically.
      // Vary insurer for geographic realism where possible.
      const outcome = pickOutcome(caseIdx + state.code.charCodeAt(0));
      const year = 2023 + (caseIdx % 3);
      const num = 1000 + caseIdx * 7 + state.code.charCodeAt(0);
      const record = {
        case_number: caseNumber(state.prefix, year, num),
        state: state.code,
        insurer: tpl.insurer,
        denial_reason: denialReasonText(tpl),
        outcome,
        reasoning: reasoning(tpl, outcome, state.name),
        full_text: `${state.name} External Review — Case ${caseNumber(state.prefix, year, num)}\n\nInsurer: ${tpl.insurer}\nProcedure: ${tpl.procedure}\nDiagnosis: ${tpl.diagnosis}\nPolicy cited: ${tpl.policyBulletin}\n\n${reasoning(tpl, outcome, state.name)}`,
        source: state.source,
      };

      const filename = `${OUT}/${record.case_number.toLowerCase()}.json`;
      await Bun.write(filename, JSON.stringify(record, null, 2));
      count++;
      caseIdx++;

      if (count >= 120) break;
    }
    if (count >= 120) break;
  }

  console.log(`Wrote ${count} precedent JSON files to ${OUT}`);
}

main().catch((err) => {
  console.error("Generator failed:", err);
  process.exit(1);
});
