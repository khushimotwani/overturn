import { readdir } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function migrate() {
  console.log("Running migrations...");

  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // Migrations run first (forward-migrate existing DBs),
  // then schema.sql runs last as the idempotent source-of-truth.
  const migrationsDir = "./shared/migrations";
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    const [existing] = await sql`SELECT name FROM schema_migrations WHERE name = ${file}`;
    if (existing) {
      console.log(`  • ${file} (already applied, skipping)`);
      continue;
    }

    const body = await Bun.file(join(migrationsDir, file)).text();
    await sql.unsafe(body);
    await sql`INSERT INTO schema_migrations (name) VALUES (${file})`;
    console.log(`  ✓ ${file} applied`);
  }

  const schema = await Bun.file("./shared/schema.sql").text();
  await sql.unsafe(schema);
  console.log("  ✓ schema.sql applied");

  console.log("Migrations complete.");
  await sql.end();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
