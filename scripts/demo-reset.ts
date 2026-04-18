import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function reset() {
  console.log("Resetting demo data...");

  await sql`DELETE FROM events WHERE case_id IN (
    SELECT id FROM cases WHERE user_id = '00000000-0000-0000-0000-000000000001'
  )`;

  await sql`DELETE FROM cases WHERE user_id = '00000000-0000-0000-0000-000000000001'`;

  console.log("Demo reset complete. Precedents preserved.");
  await sql.end();
}

reset().catch((err) => {
  console.error("Reset failed:", err);
  process.exit(1);
});
