import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

const original = {
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
  nodeEnv: process.env.NODE_ENV,
  vercelEnv: process.env.VERCEL_ENV,
};

afterEach(() => {
  process.env.UPSTASH_REDIS_REST_URL = original.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = original.token;
  process.env.NODE_ENV = original.nodeEnv;
  process.env.VERCEL_ENV = original.vercelEnv;
});

test("missing Redis does not block when limiter is optional", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";
  process.env.VERCEL_ENV = "production";

  const { enforceRateLimit } = await import("./rate-limit.ts");
  await enforceRateLimit("contact-form", "test-ip", {
    requests: 5,
    window: "10 m",
    requiredInProduction: false,
  });
});

test("contact-form default does not throw without Redis in production", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";
  process.env.VERCEL_ENV = "production";

  const { enforceRateLimit } = await import("./rate-limit.ts");
  await enforceRateLimit("contact-form", "test-ip", {
    requests: 5,
    window: "10 m",
  });
});

test("missing Redis rejects only when requiredInProduction", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";
  process.env.VERCEL_ENV = "production";

  const { enforceRateLimit, RateLimitUnavailableError } = await import(
    "./rate-limit.ts"
  );
  await assert.rejects(
    () =>
      enforceRateLimit("locked-scope", "test-ip", {
        requests: 5,
        window: "10 m",
        requiredInProduction: true,
      }),
    RateLimitUnavailableError,
  );
});
