import { describe, it, expect } from "bun:test";

// Integration tests — require live DB + Redis
// Skip if INTEGRATION env not set
const runIntegration = process.env.INTEGRATION === "1";

describe.skipIf(!runIntegration)("end-to-end flow", () => {
  it("ingests denial → classifies → researches → drafts", async () => {
    const denial = await Bun.file("tests/fixtures/sample-denial-1.txt").text();

    const ingestResponse = await fetch("http://localhost:3001/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: "00000000-0000-0000-0000-000000000001",
        rawText: denial,
        source: "gmail",
      }),
    });

    expect(ingestResponse.ok).toBe(true);
    const { caseId } = (await ingestResponse.json()) as { caseId: string };
    expect(caseId).toBeDefined();

    // Wait for pipeline (event-driven)
    await Bun.sleep(10_000);

    const caseResponse = await fetch(`http://localhost:3010/api/cases/${caseId}`);
    expect(caseResponse.ok).toBe(true);
    const { case: finalCase } = (await caseResponse.json()) as {
      case: { status: string; drafted_appeal_text: string | null };
    };

    expect(["drafted", "pending_approval"].includes(finalCase.status)).toBe(true);
    expect(finalCase.drafted_appeal_text).toBeTruthy();
  }, 30_000);
});
