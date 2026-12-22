import { test } from "node:test";
import assert from "node:assert/strict";
import type { JwtPayload, User } from "@supabase/supabase-js";
import { isOwnerIdentity, isOwnerSession } from "../lib/supabase/owner";

test("Only the configured Google owner with an OAuth session can enter", () => {
  const user: User = {
    user_metadata: {}, aud: "authenticated", created_at: "2026-01-01",
    id: "owner", email: "private@example.org", email_confirmed_at: "confirmed",
    app_metadata: { provider: "google" },
    identities: [{ id: "test", user_id: "owner", identity_id: "test", provider: "google", identity_data: { email_verified: true, email: "private@example.org" } }],
  };
  const claims: JwtPayload = {
    iss: "test", sub: user.id, aud: "authenticated", exp: 1800000000, iat: 1700000000,
    role: "authenticated", aal: "aal1", session_id: "example",
    app_metadata: user.app_metadata, amr: [{ method: "oauth", timestamp: 1700000000 }],
  };
  delete process.env.READOPP_OWNER_ID;
  assert.equal(isOwnerSession(claims), false);
  assert.equal(isOwnerIdentity(user), false);
  process.env.READOPP_OWNER_ID = "owner";
  assert.equal(isOwnerSession(claims), true);
  assert.equal(isOwnerIdentity(user), true);
  assert.equal(isOwnerIdentity({ ...user, identities: [] }), false);
  assert.equal(isOwnerIdentity({ ...user, id: "other" }), false);
  assert.equal(isOwnerIdentity({ ...user, email: "different@example.org" }), false);
  assert.equal(isOwnerSession(null), false);
  assert.equal(isOwnerSession({ ...claims, sub: "other" }), false);
  assert.equal(isOwnerSession({ ...claims, is_anonymous: true }), false);
  assert.equal(isOwnerSession({ ...claims, amr: ["password"] }), false);
  assert.equal(isOwnerSession({ ...claims, app_metadata: { provider: "email" } }), false);
});

test("Hosted owner can start more than 60 stories without metering", async () => {
  process.env.READOPP_OWNER_ID = "owner";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.example.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
  const { startStoryJob } = await import("../lib/startStoryJob");
  const saved = global.fetch;
  let jobs = 0;
  global.fetch = async (input, init) => {
    assert.equal(String(input).split("?")[0], "https://db.example.test/rest/v1/jobs");
    assert.equal(init?.method, "POST");
    const row = JSON.parse(String(init.body));
    assert.equal(row.pipeline_state?.storyLimit, undefined);
    return Response.json({ ...row, id: "job-" + ++jobs });
  };
  try {
    const input = { userId: "owner", url: "https://example.org", audienceLevel: "general" as const };
    const denied = await startStoryJob({ ...input, userId: "other" });
    assert.ok(denied instanceof Response && denied.status === 403);
    for (let i = 0; i < 65; i++) {
      const job = await startStoryJob({ ...input, url: input.url + "/" + i });
      assert.ok(!(job instanceof Response));
    }
    assert.equal(jobs, 65);
  } finally {
    global.fetch = saved;
  }
});
