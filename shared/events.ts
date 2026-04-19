import { redis, redisSub } from "./redis";
import type {
  AdverseActionCandidate,
  CarePathwayResult,
  Classification,
  ResearchResult,
  UrgencyTier,
} from "./types";

// ── Event type map — defines all inter-agent events ──

interface EventMap {
  "adverse_action.detected": {
    caseId: string;
    userId: string;
    candidate: AdverseActionCandidate;
  };
  "case.classified": {
    caseId: string;
    classification: Classification;
  };
  "case.triaged": {
    caseId: string;
    urgency: UrgencyTier;
    classification: Classification;
  };
  "case.pathway_executed": {
    caseId: string;
    pathway: CarePathwayResult;
  };
  "case.researched": {
    caseId: string;
    research: ResearchResult;
  };
  "case.drafted": {
    caseId: string;
    appealText: string;
    appealUrl: string | null;
  };
  "case.approved": {
    caseId: string;
    method: string;
    userNotes: string | null;
  };
  "case.submitted": {
    caseId: string;
    method: string;
    trackingNumber: string | null;
  };
  "case.escalated": {
    caseId: string;
    tier: string;
    reason: string;
  };
  "case.resolved": {
    caseId: string;
    outcome: string;
    recoveredAmount: number | null;
  };
}

type EventName = keyof EventMap;

const CHANNEL_PREFIX = "overturn:events:";

export async function publishEvent<T extends EventName>(
  event: T,
  data: EventMap[T],
): Promise<void> {
  const channel = `${CHANNEL_PREFIX}${event}`;
  const payload = JSON.stringify({
    event,
    data,
    timestamp: new Date().toISOString(),
  });

  await redis.publish(channel, payload);
  console.log(`[events] published ${event}`, { caseId: (data as { caseId?: string }).caseId });
}

export function subscribeEvent<T extends EventName>(
  event: T,
  handler: (data: EventMap[T]) => Promise<void>,
): void {
  const channel = `${CHANNEL_PREFIX}${event}`;

  redisSub.subscribe(channel, (err) => {
    if (err) {
      console.error(`[events] failed to subscribe to ${event}:`, err.message);
      return;
    }
    console.log(`[events] subscribed to ${event}`);
  });

  redisSub.on("message", async (ch, message) => {
    if (ch !== channel) return;

    try {
      const parsed = JSON.parse(message) as { event: string; data: EventMap[T] };
      await handler(parsed.data);
    } catch (err) {
      console.error(`[events] error handling ${event}:`, err);
    }
  });
}
