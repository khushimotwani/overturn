import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function migrate() {
  console.log("Running migrations...");

  const schema = await Bun.file("./shared/schema.sql").text();

  // postgresjs handles multi-statement + dollar-quoted bodies when passed as one string.
  await sql.unsafe(schema);

  console.log("Migrations complete.");
  await sql.end();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
