import postgres from "postgres";
import { embedText, toPgVector } from "../shared/embed";
import { clinicalGuidelines } from "../seed/clinical_guidelines";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function main() {
  console.log(`Loading ${clinicalGuidelines.length} clinical guidelines...`);
  let count = 0;

  for (const g of clinicalGuidelines) {
    const embedInput = [
      g.title,
      g.condition,
      g.recommendation,
      g.keyQuote,
      g.icd10Codes.join(" "),
      g.cptCodes.join(" "),
    ].join(" ");
    const vec = await embedText(embedInput);
    const pgvec = toPgVector(vec);

    await sql`
      INSERT INTO clinical_guidelines (
        guideline_id, title, organization, year_published, category, condition,
        icd10_codes, cpt_codes, recommendation, evidence_rating, key_quote,
        source_url, embedding
      )
      VALUES (
        ${g.guidelineId}, ${g.title}, ${g.organization}, ${g.yearPublished},
        ${g.category}, ${g.condition},
        ${g.icd10Codes}, ${g.cptCodes},
        ${g.recommendation}, ${g.evidenceRating}, ${g.keyQuote},
        ${g.sourceUrl}, ${pgvec}::vector
      )
      ON CONFLICT (guideline_id) DO UPDATE SET
        embedding = EXCLUDED.embedding,
        title = EXCLUDED.title,
        recommendation = EXCLUDED.recommendation,
        key_quote = EXCLUDED.key_quote,
        evidence_rating = EXCLUDED.evidence_rating
    `;

    count++;
    if (count % 5 === 0) console.log(`  ${count}/${clinicalGuidelines.length} loaded`);
  }

  console.log(`Loaded ${count} clinical guidelines with embeddings.`);
  await sql.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
