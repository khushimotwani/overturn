import postgres from "postgres";
import { embedText, toPgVector } from "../shared/embed";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

// Bulk-load precedent records from ./seed/precedents/*.json.
// Embeds each record locally via Xenova/all-MiniLM-L6-v2 (384-dim).
// No external API key required — model cached in node_modules after first run.

interface PrecedentRecord {
  case_number: string;
  state: string;
  insurer: string;
  denial_reason: string;
  outcome: "overturned" | "upheld" | "partial";
  reasoning: string;
  full_text: string;
  source: string;
}

async function main() {
  console.log("Loading precedents from seed/precedents/...");

  const glob = new Bun.Glob("./seed/precedents/*.json");
  let count = 0;
  let embedCount = 0;

  for await (const file of glob.scan(".")) {
    const contents = (await Bun.file(file).json()) as PrecedentRecord;

    const embedInput = `${contents.insurer} ${contents.denial_reason} ${contents.reasoning}`;
    const vec = await embedText(embedInput);
    const pgvec = toPgVector(vec);
    embedCount++;

    await sql`
      INSERT INTO precedents (
        case_number, state, insurer, denial_reason,
        outcome, reasoning, full_text, source, embedding
      )
      VALUES (
        ${contents.case_number}, ${contents.state}, ${contents.insurer},
        ${contents.denial_reason}, ${contents.outcome}, ${contents.reasoning},
        ${contents.full_text}, ${contents.source}, ${pgvec}::vector
      )
      ON CONFLICT (case_number) DO UPDATE SET
        embedding = EXCLUDED.embedding,
        reasoning = EXCLUDED.reasoning,
        full_text = EXCLUDED.full_text
    `;

    count++;
    if (count % 10 === 0) console.log(`  ${count} records processed (${embedCount} embeddings)`);
  }

  console.log(`Loaded ${count} precedents (${embedCount} with embeddings).`);
  await sql.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
