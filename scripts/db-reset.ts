import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function reset() {
  console.log("DROPPING all tables — destructive operation.");

  await sql`DROP TABLE IF EXISTS events CASCADE`;
  await sql`DROP TABLE IF EXISTS cases CASCADE`;
  await sql`DROP TABLE IF EXISTS precedents CASCADE`;
  await sql`DROP TABLE IF EXISTS users CASCADE`;

  console.log("Tables dropped. Run `bun run db:migrate` to recreate.");
  await sql.end();
}

reset().catch((err) => {
  console.error("Drop failed:", err);
  process.exit(1);
});
