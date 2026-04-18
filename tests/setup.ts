// Force-override env for unit tests so prod .env values do not leak in.
// Integration tests opt out by setting INTEGRATION=1 (they hit the real gateway
// and need the real DATABASE_URL to clean up after themselves).
if (!process.env.INTEGRATION) {
  process.env.DATABASE_URL = "postgres://test:test@localhost:5432/overturn_test";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.K2_API_KEY = "test-key";
  process.env.NODE_ENV = "test";
  process.env.LOG_LEVEL = "error";
}
