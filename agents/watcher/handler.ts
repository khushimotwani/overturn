import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { createLogger } from "../../shared/logger";
import type { AdverseActionCandidate } from "../../shared/types";
import { AdverseActionCandidateSchema } from "../../shared/types";

const log = createLogger("watcher");

// Known insurer email domains
const INSURER_DOMAINS = [
  "anthem.com",
  "uhc.com",
  "unitedhealthcare.com",
  "aetna.com",
  "bcbs.com",
  "cigna.com",
  "humana.com",
  "kaiser.org",
  "centene.com",
  "molina.com",
  "evicore.com",
  "optum.com",
];

interface ManualIngestInput {
  userId: string;
  rawText: string;
  source?: string;
}

export async function handleManualIngest(
  input: ManualIngestInput,
): Promise<{ caseId: string; status: string }> {
  const candidate: AdverseActionCandidate = {
    source: (input.source as "gmail" | "usps" | "knot") ?? "gmail",
    rawText: input.rawText,
    receivedAt: new Date().toISOString(),
  };

  AdverseActionCandidateSchema.parse(candidate);

  // Create case in detected state
  const [newCase] = await sql`
    INSERT INTO cases (user_id, type, status, adverse_action_doc)
    VALUES (${input.userId}, 'claim_denial', 'detected', ${input.rawText})
    RETURNING id
  `;

  const caseId = newCase!.id as string;

  // Log event
  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'watcher', 'adverse_action_detected', ${JSON.stringify(candidate)})
  `;

  // Publish for classifier
  await publishEvent("adverse_action.detected", {
    caseId,
    userId: input.userId,
    candidate,
  });

  log.info("Manual ingest processed", { caseId });

  return { caseId, status: "detected" };
}

export async function handleGmailCheck(): Promise<Array<{ caseId: string }>> {
  // TODO: Implement Gmail API polling
  // 1. Fetch recent emails from insurer domains
  // 2. Filter for denial/EOB keywords
  // 3. Extract text + attachments
  // 4. Create cases and publish events

  log.info("Gmail check triggered — not yet implemented");
  return [];
}

export function isInsurerDomain(domain: string): boolean {
  return INSURER_DOMAINS.some((d) => domain.endsWith(d));
}
