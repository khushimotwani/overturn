import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function seed() {
  console.log("Seeding database...");

  // Demo user. Password defaults to "demo-demo-demo" so you can sign in at
  // /login with demo@overturn.ai immediately after seeding. Override with
  // DEMO_PASSWORD env if you want. Hash is argon2id via Bun.password.
  const demoPassword = process.env.DEMO_PASSWORD ?? "demo-demo-demo";
  const demoHash = await Bun.password.hash(demoPassword, { algorithm: "argon2id" });

  const [user] = await sql`
    INSERT INTO users (id, email, password_hash, display_name, onboarding_complete)
    VALUES (
      '00000000-0000-0000-0000-000000000001',
      'demo@overturn.ai',
      ${demoHash},
      'Demo User',
      true
    )
    ON CONFLICT (email) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      display_name = COALESCE(users.display_name, EXCLUDED.display_name),
      onboarding_complete = true
    RETURNING id
  `;

  console.log(`Demo user: ${user!.id}  (login: demo@overturn.ai / ${demoPassword})`);

  // Seed sample precedents
  const precedents = [
    {
      case_number: "CA-IMR-24-1092",
      state: "California",
      insurer: "Anthem Blue Cross",
      denial_reason: "Services not medically necessary",
      outcome: "overturned",
      reasoning:
        "The reviewer found that the procedure was consistent with accepted medical standards and the insurer's own Medical Policy Bulletin 2024-0834 explicitly covered the procedure for the patient's diagnosis code.",
      full_text:
        "DECISION: The denial is overturned. The independent medical reviewer determined that the requested service meets the definition of medical necessity under the plan terms...",
      source: "California Department of Managed Health Care IMR Database",
    },
    {
      case_number: "NY-EAR-24-5521",
      state: "New York",
      insurer: "UnitedHealthcare",
      denial_reason: "Experimental or investigational treatment",
      outcome: "overturned",
      reasoning:
        "The treatment has been approved by the FDA and is supported by peer-reviewed literature. The insurer failed to provide clinical evidence supporting their determination.",
      full_text:
        "DECISION: The utilization review agent's denial is reversed. The external appeal agent found that the requested treatment is not experimental...",
      source: "New York DFS External Appeal Database",
    },
    {
      case_number: "TX-IRO-24-3847",
      state: "Texas",
      insurer: "Aetna",
      denial_reason: "Out-of-network provider",
      outcome: "overturned",
      reasoning:
        "Under the No Surprises Act, the patient received emergency services and cannot be balance billed. The insurer was required to cover the services at in-network rates.",
      full_text:
        "DECISION: The IRO overturns the denial. The No Surprises Act (42 U.S.C. § 300gg-111) prohibits balance billing for emergency services...",
      source: "Texas Department of Insurance IRO Decisions",
    },
    {
      case_number: "FL-ERD-24-7712",
      state: "Florida",
      insurer: "Cigna",
      denial_reason: "Prior authorization not obtained",
      outcome: "overturned",
      reasoning:
        "The patient presented for emergency services where prior authorization is not required under ERISA regulations. The retrospective denial was improper.",
      full_text:
        "DECISION: Overturned. Emergency services do not require prior authorization under 29 C.F.R. § 2560.503-1...",
      source: "Florida Office of Insurance Regulation",
    },
    {
      case_number: "MA-ERD-24-2039",
      state: "Massachusetts",
      insurer: "Blue Cross Blue Shield",
      denial_reason: "Services not medically necessary",
      outcome: "overturned",
      reasoning:
        "The treating physician provided sufficient clinical documentation supporting medical necessity. The insurer's peer reviewer did not have equivalent specialty qualifications.",
      full_text:
        "DECISION: The denial is overturned. Massachusetts G.L. c. 176O requires that peer reviewers hold the same specialty as the treating physician...",
      source: "Massachusetts Office of Patient Protection",
    },
  ];

  for (const p of precedents) {
    await sql`
      INSERT INTO precedents (case_number, state, insurer, denial_reason, outcome, reasoning, full_text, source)
      VALUES (${p.case_number}, ${p.state}, ${p.insurer}, ${p.denial_reason}, ${p.outcome}, ${p.reasoning}, ${p.full_text}, ${p.source})
      ON CONFLICT (case_number) DO NOTHING
    `;
  }

  console.log(`Seeded ${precedents.length} precedents.`);

  await sql.end();
  console.log("Seeding complete.");
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
