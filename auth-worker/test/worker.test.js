import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  APP_ORIGIN: "https://kernelghost-gif.github.io",
  SESSION_TTL_SECONDS: "28800",
  SESSION_SECRET: "test-secret-that-is-long-enough-for-local-tests-only",
  GITHUB_CLIENT_ID: "github-client-id",
  GITHUB_CLIENT_SECRET: "github-client-secret",
  GOOGLE_CLIENT_ID: "google-client-id",
  GOOGLE_CLIENT_SECRET: "google-client-secret"
};

test("health reports provider readiness without exposing credentials", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.providers.github, true);
  assert.equal(body.providers.google, true);
  assert.equal(body.sessionSecretConfigured, true);
  assert.equal(JSON.stringify(body).includes("github-client-secret"), false);
});

test("unknown routes return 404", async () => {
  const response = await worker.fetch(new Request("https://worker.example/does-not-exist"), env);
  assert.equal(response.status, 404);
});

test("session API rejects requests from unapproved origins", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/me", {
    headers: { Origin: "https://attacker.example" }
  }), env);
  assert.equal(response.status, 403);
});

test("session API requires a bearer token for the approved site", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/me", {
    headers: { Origin: env.APP_ORIGIN }
  }), env);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), env.APP_ORIGIN);
});

test("preflight is limited to the approved site", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/me", {
    method: "OPTIONS",
    headers: { Origin: env.APP_ORIGIN, "Access-Control-Request-Headers": "authorization" }
  }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), env.APP_ORIGIN);
});

test("OAuth start refuses a short session-signing secret", async () => {
  const unsafeEnv = { ...env, SESSION_SECRET: "too-short" };
  const response = await worker.fetch(new Request("https://worker.example/auth/github"), unsafeEnv);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.error, "session_secret_not_configured_or_too_short");
});
