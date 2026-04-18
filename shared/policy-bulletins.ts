// Curated lookup of major insurer Clinical Policy Bulletins.
// Denial letters cite these by number ("per Aetna CPB 0070", "per UHC MCG-0123").
// We match on insurer + bulletin id or keyword and surface the plaintext summary
// into the researcher's context so the LLM can contradict the cited policy with
// its own language.

export interface PolicyBulletin {
  id: string;
  insurer: string;
  title: string;
  url: string;
  summary: string;
  keywords: string[];
}

const BULLETINS: PolicyBulletin[] = [
  {
    id: "CPB-0070",
    insurer: "aetna",
    title: "Continuous Glucose Monitors (CGM)",
    url: "https://www.aetna.com/cpb/medical/data/1_99/0070.html",
    summary:
      "Aetna CPB 0070 considers personal CGMs medically necessary for members with Type 1 diabetes OR insulin-treated Type 2 diabetes when documented with either (a) recurrent hypoglycemia OR (b) inadequate glycemic control despite testing ≥4×/day. Note: blanket denials requiring prior failure of fingerstick testing conflict with Medicare LCD L33822 and the 2023 ADA Standards of Care, which list CGM as first-line for insulin-dependent diabetes.",
    keywords: ["cgm", "continuous glucose", "95249", "95250", "95251", "e10", "e11"],
  },
  {
    id: "CPB-0244",
    insurer: "aetna",
    title: "Bariatric Surgery",
    url: "https://www.aetna.com/cpb/medical/data/200_299/0244.html",
    summary:
      "Aetna CPB 0244 covers bariatric surgery for BMI ≥40, or BMI 35-39.9 with comorbidities, following 3-6 months documented conservative weight loss attempts. A 6-month supervised diet requirement has been successfully challenged as not consistent with NIH consensus or ASMBS guidelines.",
    keywords: ["bariatric", "gastric bypass", "sleeve gastrectomy", "43644", "43775", "43846"],
  },
  {
    id: "CG-GENE-10",
    insurer: "anthem",
    title: "Genetic Testing for Hereditary Cancer",
    url: "https://www.anthem.com/provider/policies/clinical-guidelines/",
    summary:
      "Anthem CG-GENE-10 covers BRCA1/2 and multi-gene panel testing when NCCN criteria are met (personal history of cancer <50, bilateral breast cancer, triple-negative breast cancer, ovarian cancer, first-degree relative with known pathogenic variant, etc.). Denials citing 'experimental' for NCCN-category-1 testing are reversible.",
    keywords: ["brca", "genetic testing", "81162", "81211", "81432"],
  },
  {
    id: "RAD-00041",
    insurer: "anthem",
    title: "MRI of the Lumbar Spine",
    url: "https://www.anthem.com/provider/policies/clinical-guidelines/",
    summary:
      "Anthem RAD.00041 covers lumbar MRI when ≥6 weeks conservative treatment failed AND clinical exam supports radiculopathy, cauda equina, or red-flag features. Peer-reviewed literature (NASS, ACR Appropriateness Criteria) supports MRI without requiring repeated imaging trials.",
    keywords: ["lumbar", "mri", "72148", "72149", "m54.1", "m54.17"],
  },
  {
    id: "MCG-0025",
    insurer: "unitedhealthcare",
    title: "Prior Authorization — Specialty Drugs (Oncology)",
    url: "https://www.uhcprovider.com/en/policies-protocols/commercial-policies/commercial-medical-drug-policies.html",
    summary:
      "UHC requires PA for most specialty oncology drugs including pembrolizumab (Keytruda, J9271). For FDA-approved indications listed in NCCN Drugs & Biologics Compendium (categories 1, 2A, 2B), denial as 'experimental/investigational' is contrary to UHC's own off-label policy and the Medicare Anti-Discrimination provisions at 42 USC §1395w-104(c)(6).",
    keywords: ["keytruda", "pembrolizumab", "j9271", "oncology", "melanoma", "c43"],
  },
  {
    id: "UHC-2023R0005A",
    insurer: "unitedhealthcare",
    title: "Emergency Services — Prudent Layperson",
    url: "https://www.uhcprovider.com/en/policies-protocols/commercial-policies.html",
    summary:
      "UHC must apply the 'prudent layperson' standard (42 CFR §438.114 / ACA §2719A) when adjudicating ER claims: any condition a reasonable person would believe requires immediate care qualifies regardless of final diagnosis. Denials based solely on diagnosis codes post-encounter violate this standard and the No Surprises Act balance-billing protections for OON providers at in-network facilities.",
    keywords: ["emergency", "er", "prudent layperson", "nsa", "no surprises", "99283", "99284", "99285"],
  },
  {
    id: "CPB-0140",
    insurer: "aetna",
    title: "Skilled Nursing Facility Care",
    url: "https://www.aetna.com/cpb/medical/data/100_199/0140.html",
    summary:
      "SNF admission is medically necessary when the member requires daily skilled nursing or rehabilitation that cannot be safely provided at home. Aetna's 'custodial' denials for documented rehab goals are reversible under Jimmo v. Sebelius (2013) — the 'improvement standard' was eliminated; maintenance therapy to prevent deterioration is covered.",
    keywords: ["snf", "skilled nursing", "rehab", "jimmo", "99304", "99305"],
  },
  {
    id: "BCBS-CAM-213",
    insurer: "blue cross blue shield",
    title: "Autism Spectrum Disorder — Applied Behavior Analysis (ABA)",
    url: "https://www.bcbs.com/about-us/our-companies/blue-cross-and-blue-shield-association/clinical-policies",
    summary:
      "BCBS policies typically cover ABA for ASD diagnosis (ICD-10 F84.0) with a validated assessment. Blanket denials citing hour caps (<25 hrs/week) or developmental age ceilings are frequently overturned citing state autism mandates (45+ states) and ERISA parity requirements.",
    keywords: ["autism", "aba", "f84", "97151", "97153", "97155"],
  },
  {
    id: "CIGNA-0501",
    insurer: "cigna",
    title: "Physical Therapy — Medical Necessity Criteria",
    url: "https://static.cigna.com/assets/chcp/resourceLibrary/medicalResourcesList/medicalCoveragePolicies/medical/mm_0501_coveragepositioncriteria_physical_therapy.pdf",
    summary:
      "Cigna covers PT when documented functional deficits, physician order, and measurable goals exist. Denials citing 'plateau' are contrary to Jimmo v. Sebelius; ongoing maintenance PT is covered to prevent deterioration. Visit caps are presumptive, not absolute — additional visits are payable with documentation.",
    keywords: ["physical therapy", "pt", "97110", "97112", "97530"],
  },
  {
    id: "HUMANA-MCG-2024-03",
    insurer: "humana",
    title: "GLP-1 Agonists for Weight Management",
    url: "https://www.humana.com/legal/medical-coverage-policies",
    summary:
      "Humana covers GLP-1s (semaglutide, tirzepatide) for Type 2 diabetes unconditionally and for obesity (BMI ≥30, or ≥27 with comorbidity) when formulary criteria are met. Off-label denials for documented Type 2 diabetes with A1C >7.0 are reversible citing ADA Standards of Care.",
    keywords: ["wegovy", "ozempic", "mounjaro", "zepbound", "semaglutide", "tirzepatide", "e11", "e66"],
  },
];

export function findBulletins(args: {
  insurer: string;
  denialReason: string;
  procedureCode?: string;
  diagnosisCode?: string;
  rawText?: string;
}): PolicyBulletin[] {
  const insurer = args.insurer.toLowerCase();
  const haystack = [
    args.denialReason,
    args.procedureCode ?? "",
    args.diagnosisCode ?? "",
    args.rawText ?? "",
  ]
    .join(" ")
    .toLowerCase();

  // First pass — insurer-specific bulletin id explicitly cited.
  const citedIdMatch = haystack.match(/\b(cpb[-\s]?\d{3,4}|cg[-\w]+|rad\.?\d+|mcg[-\w]+|bulletin\s+\d+)\b/i);
  const citedId = citedIdMatch?.[1]?.toLowerCase().replace(/\s+/g, "-");

  const scored = BULLETINS.map((b) => {
    const insurerMatch = insurer.includes(b.insurer) || b.insurer.includes(insurer);
    const idMatch = citedId ? b.id.toLowerCase().replace(/\s+/g, "-").includes(citedId) : false;
    const keywordHits = b.keywords.filter((k) => haystack.includes(k)).length;
    const score = (insurerMatch ? 2 : 0) + (idMatch ? 5 : 0) + keywordHits;
    return { bulletin: b, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((s) => s.bulletin);
}

export function bulletinsAsPolicyClauses(bulletins: PolicyBulletin[]): string[] {
  return bulletins.map((b) => `${b.id} (${b.title}): ${b.summary}`);
}
