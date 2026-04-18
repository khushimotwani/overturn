// Force-override env for tests so prod .env values do not leak in.
process.env.DATABASE_URL = "postgres://test:test@localhost:5432/overturn_test";
process.env.REDIS_URL = "redis://localhost:6379";
process.env.K2_API_KEY = "test-key";
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "error";
