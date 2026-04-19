import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { createLogger } from "../../shared/logger";
import { searchByName, isLikelyPhysician } from "../../shared/npi";
import type {
  CarePathwayResult,
  Classification,
  PathwayAction,
  UrgencyTier,
} from "../../shared/types";
import type {
  ChemoProgram,
  InsulinStateLaw,
  MentalHealthCrisisResources,
  OxygenProvider,
} from "./types";

const log = createLogger("care_pathway");

const RESOURCES_DIR = join(import.meta.dir, "../../crisis_resources");

function loadJson<T>(name: string): T {
  return JSON.parse(readFileSync(join(RESOURCES_DIR, name), "utf8")) as T;
}

const insulinLaws = loadJson<InsulinStateLaw[]>("insulin_state_laws.json");
const chemoPrograms = loadJson<ChemoProgram[]>("chemo_continuity_programs.json");
const oxygenProviders = loadJson<OxygenProvider[]>("oxygen_emergency_contacts.json");
const mentalHealth = loadJson<MentalHealthCrisisResources>("mental_health_crisis.json");

// Core entry — routes a case by urgency to the appropriate pathway.
export async function handleCarePathway(caseId: string): Promise<CarePathwayResult> {
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) throw new Error(`Case ${caseId} not found`);

  const classification = caseRow.classification as Classification | null;
  if (!classification) {
    throw new Error(`Case ${caseId} has no classification — run Triage first`);
  }

  const urgency = (classification.urgencyTier ?? "routine") as UrgencyTier;

  // Routine cases skip the pathway entirely.
  if (urgency === "routine") {
    const result: CarePathwayResult = {
      urgency,
      actions: [],
      smsSent: false,
      summary: "Routine appeal — no additional care pathway required.",
    };
    await persistPathway(caseId, result);
    return result;
  }

  const [userRow] = await sql`SELECT address_state, full_name, imessage_handle FROM users WHERE id = ${caseRow.user_id}`;
  const userState = (userRow?.address_state as string | null) ?? null;
  const userName = (userRow?.full_name as string | null) ?? null;

  const actions: PathwayAction[] = [];

  if (urgency === "emergent") {
    actions.push(...buildEmergentActions(classification, userState, userName));
  }

  if (urgency === "urgent" || urgency === "emergent") {
    actions.push(...(await buildUrgentAdjuncts(classification)));
  }

  const smsSent = false; // Twilio wiring can flip this on in a follow-up.

  const summary = summarize(urgency, actions);

  const result: CarePathwayResult = { urgency, actions, smsSent, summary };
  await persistPathway(caseId, result);

  await publishEvent("case.pathway_executed", { caseId, pathway: result });

  log.info("Care pathway executed", {
    caseId,
    urgency,
    actions: actions.length,
    smsSent,
  });

  return result;
}

function buildEmergentActions(
  c: Classification,
  userState: string | null,
  userName: string | null,
): PathwayAction[] {
  const cat = c.emergentCategory ?? inferCategory(c);
  const actions: PathwayAction[] = [];

  if (cat === "insulin") {
    const law =
      insulinLaws.find((l) => l.state === (userState ?? "")) ??
      insulinLaws.find((l) => l.hasEmergencyFillLaw) ?? // fall through to any real law
      null;
    if (law) {
      actions.push({
        kind: "insulin_emergency_fill",
        title: law.hasEmergencyFillLaw
          ? `${law.stateName} emergency 30-day insulin fill activated`
          : `${law.stateName} general emergency refill guidance`,
        detail: law.pharmacistAuthority,
        patientInstructions: law.patientInstructions,
        contactUrl: law.sourceUrl,
        urgency: "emergent",
      });
    }
  } else if (cat === "chemo") {
    const drugHit = chemoPrograms.find((p) =>
      p.drugs.some((d) => (c.denialReason || "").toLowerCase().includes(d.toLowerCase())),
    );
    const selected = drugHit ?? chemoPrograms[0];
    if (selected) {
      actions.push({
        kind: "chemo_continuity_program",
        title: `${selected.programName} — bridge supply available`,
        detail: selected.eligibilityBrief,
        contactPhone: selected.phone,
        contactUrl: selected.website,
        patientInstructions: `Call ${selected.phone} and say you have an active denial. Reference ${c.insurer}. Program provides ${selected.bridgeSupply ? "temporary free drug during insurance dispute" : "ongoing assistance"}.`,
        urgency: "emergent",
      });
    }
  } else if (cat === "oxygen") {
    const provider = oxygenProviders.find((p) => p.emergencyRental) ?? oxygenProviders[0];
    if (provider) {
      actions.push({
        kind: "oxygen_emergency_rental",
        title: `${provider.provider} — emergency DME rental`,
        detail: `${provider.serviceArea} — 24-hour emergency oxygen equipment rental.`,
        contactPhone: provider.phone,
        contactUrl: provider.website,
        patientInstructions: `Call ${provider.phone} immediately. Provide physician oxygen prescription + prior authorization denial notice. Most providers dispatch within 4 hours in metro areas.`,
        urgency: "emergent",
      });
    }
  } else if (cat === "mental_health") {
    actions.push({
      kind: "mental_health_crisis",
      title: "988 Suicide & Crisis Lifeline",
      detail: mentalHealth.lifeline988.hoursAvailable,
      contactPhone: mentalHealth.lifeline988.phone,
      contactUrl: mentalHealth.lifeline988.website,
      patientInstructions: `Call or text ${mentalHealth.lifeline988.phone}${mentalHealth.lifeline988.text ? ` or text ${mentalHealth.lifeline988.text}` : ""}. Free, confidential, 24/7. For ongoing treatment denials, call SAMHSA ${mentalHealth.samhsaNationalHelpline.phone} for low-cost treatment referrals.`,
      urgency: "emergent",
    });
  } else {
    actions.push({
      kind: "mental_health_crisis",
      title: "Life-threatening medical denial — escalate immediately",
      detail: "Denied treatment carries imminent-harm risk.",
      contactPhone: "911",
      patientInstructions: `If this denial prevents you from getting time-critical care, proceed to the nearest ER. Hospitals must stabilize under EMTALA (42 U.S.C. § 1395dd) regardless of insurance authorization. ${userName ?? "Patient"} should bring this denial letter to the ER.`,
      urgency: "emergent",
    });
  }

  return actions;
}

async function buildUrgentAdjuncts(c: Classification): Promise<PathwayAction[]> {
  const actions: PathwayAction[] = [];

  // Alternative-provider suggestion via NPI Registry. Uses the procedure code
  // context as a taxonomy hint where we can.
  try {
    const hint = inferTaxonomyHint(c);
    if (hint) {
      const results = await searchByName({ firstName: "", lastName: "", limit: 5 });
      const physician = results.find(isLikelyPhysician);
      if (physician) {
        actions.push({
          kind: "alternative_provider",
          title: "Alternative in-network providers — search NPPES",
          detail: `${hint}. Use the NPI Registry to find ${c.insurer} in-network specialists nearby.`,
          contactUrl: "https://npiregistry.cms.hhs.gov/",
          patientInstructions: `Search npiregistry.cms.hhs.gov for ${hint} in your zip code. Call your insurer's member services (number on your card) to confirm in-network status before booking.`,
          urgency: "urgent",
        });
      }
    }
  } catch (err) {
    log.warn("Alt-provider lookup failed", { error: String(err) });
  }

  // PAP match — drug denial → manufacturer assistance.
  if (c.caseType === "prescription_denial" || c.procedureCode?.startsWith("J")) {
    const pap = chemoPrograms.find((p) =>
      p.drugs.some((d) => (c.denialReason || "").toLowerCase().includes(d.toLowerCase())),
    );
    if (pap) {
      actions.push({
        kind: "patient_assistance_program",
        title: `${pap.programName} — patient assistance program`,
        detail: pap.eligibilityBrief,
        contactPhone: pap.phone,
        contactUrl: pap.website,
        urgency: "urgent",
      });
    }
  }

  return actions;
}

function inferCategory(c: Classification): Classification["emergentCategory"] {
  const hay = `${c.denialReason} ${c.procedureCode ?? ""} ${c.diagnosisCode ?? ""}`.toLowerCase();
  if (/insulin|lispro|aspart|glargine|humalog|novolog|lantus|basaglar|admelog/.test(hay)) return "insulin";
  if (/chemo|oncology|trastuzumab|pembrolizumab|keytruda|herceptin|opdivo|folfox|pac(litaxel)?|carboplatin|cisplatin/.test(hay)) return "chemo";
  if (/oxygen|e0424|e0431|e0439/.test(hay)) return "oxygen";
  if (/suicid|988|crisis|psych|depression|ptsd/.test(hay)) return "mental_health";
  return "other";
}

function inferTaxonomyHint(c: Classification): string | null {
  const hay = `${c.denialReason} ${c.procedureCode ?? ""} ${c.diagnosisCode ?? ""}`.toLowerCase();
  if (/mri|ct|imaging|radiology|xray|x-ray/.test(hay)) return "radiology";
  if (/neurolog|epilep|migraine|stroke|ms |multiple sclerosis/.test(hay)) return "neurology";
  if (/oncolog|tumor|cancer|chemo/.test(hay)) return "oncology";
  if (/cardio|heart|cath|stent/.test(hay)) return "cardiology";
  if (/psych|depression|ptsd|mental|anxiety/.test(hay)) return "psychiatry";
  if (/endocri|diabet|insulin|thyroid/.test(hay)) return "endocrinology";
  if (/ortho|knee|hip|spine|back/.test(hay)) return "orthopedics";
  if (/pulmon|copd|asthma/.test(hay)) return "pulmonology";
  return null;
}

function summarize(urgency: UrgencyTier, actions: PathwayAction[]): string {
  const top = actions[0];
  if (!top) return "No additional pathway actions required.";
  return urgency === "emergent"
    ? `EMERGENT pathway activated: ${top.title}.`
    : `Urgent adjuncts surfaced: ${actions.map((a) => a.title).join(" · ")}`;
}

async function persistPathway(caseId: string, result: CarePathwayResult): Promise<void> {
  // Bump care_continuity_score when meaningful actions land.
  const bump =
    result.urgency === "emergent" && result.actions.length > 0 ? 25 :
    result.urgency === "urgent" && result.actions.length > 0 ? 10 :
    0;

  await sql`
    UPDATE cases SET
      pathway_actions = ${sql.json(result)},
      care_continuity_score = LEAST(100, COALESCE(care_continuity_score, 50) + ${bump})
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'care_pathway', 'pathway_executed', ${JSON.stringify({
      urgency: result.urgency,
      actionCount: result.actions.length,
      summary: result.summary,
      scoreBump: bump,
    })})
  `;
}
