import { z } from "zod";

const ConfigSchema = z.object({
  // Database
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid postgres:// URL"),

  // Redis
  REDIS_URL: z.string().url("REDIS_URL must be a valid redis:// URL"),

  // K2 Think V2
  K2_API_KEY: z.string().optional(),
  K2_API_URL: z.string().url().default("https://api.mbzuai.ae/v1"),

  // Anthropic (backup)
  ANTHROPIC_API_KEY: z.string().optional(),

  // Dedalus Containers
  DEDALUS_API_KEY: z.string().optional(),

  // Gmail
  GMAIL_CLIENT_ID: z.string().optional(),
  GMAIL_CLIENT_SECRET: z.string().optional(),
  GMAIL_REDIRECT_URI: z.string().optional(),

  // Lob
  LOB_API_KEY: z.string().optional(),
  LOB_ENV: z.enum(["test", "live"]).default("test"),

  // Phaxio (legacy fax provider — kept for backwards compat)
  PHAXIO_API_KEY: z.string().optional(),
  PHAXIO_API_SECRET: z.string().optional(),

  // Sinch Fax (preferred fax provider)
  SINCH_FAX_KEY_ID: z.string().optional(),
  SINCH_FAX_KEY_SECRET: z.string().optional(),
  SINCH_FAX_PROJECT_ID: z.string().optional(),
  SINCH_FAX_FROM: z.string().optional(),

  // Knot
  KNOT_API_KEY: z.string().optional(),
  KNOT_CLIENT_ID: z.string().optional(),
  KNOT_CLIENT_SECRET: z.string().optional(),
  KNOT_ENV: z
    .enum(["sandbox", "development", "production"])
    .default("development")
    .transform((v) => (v === "sandbox" ? "development" : v)),

  // OpenClaw (local gateway)
  OPENCLAW_GATEWAY_URL: z.string().default("ws://127.0.0.1:18789"),
  SPECTRUM_PROJECT_ID: z.string().optional(),
  SPECTRUM_PROJECT_SECRET: z.string().optional(),

  // Resend (transactional email)
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().default("Overturn <notifications@overturn.local>"),
  RESEND_OWNER_EMAIL: z.string().email().optional(),

  // Auth
  AUTH_SECRET: z
    .string()
    .min(32, "AUTH_SECRET must be ≥32 chars — run `openssl rand -hex 32`")
    .default("dev-only-not-for-prod-dev-only-not-for-prod-0000000000000000"),
  AUTH_COOKIE_NAME: z.string().default("overturn_session"),

  // App
  APP_BASE_URL: z.string().default("http://localhost:3000"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Config = z.infer<typeof ConfigSchema>;

function loadConfig(): Config {
  const result = ConfigSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const missing = Object.entries(errors)
      .map(([key, msgs]) => `  ${key}: ${msgs?.join(", ")}`)
      .join("\n");

    console.error(`\n❌ Invalid environment configuration:\n${missing}\n`);
    console.error("Copy .env.example to .env and fill in the required values.\n");
    process.exit(1);
  }

  return result.data;
}

export const config = loadConfig();
