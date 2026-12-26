import assert from "node:assert/strict";
import { test } from "node:test";
import { submitCreation, type CreationRequest } from "../src/features/trips/core/creation-request";
import { createTrip } from "../src/features/trips/data/trips-api";
import { createCard } from "../src/features/trips/data/workspace-api";

const body = JSON.stringify({ title: "테스트" });

for (const [resource, send] of [
  ["trip", createTrip],
  ["card", (request: CreationRequest) => createCard("test", request)],
] as const) {
  for (const status of [400, 401, 403, 503]) {
    test(`${resource} keeps the original request after a lost response and ${status}`, async (t) => {
      const keys: string[] = [];
      const bodies: unknown[] = [];
      t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
        keys.push(new Headers(options.headers).get("Idempotency-Key") ?? "");
        bodies.push(options.body);
        if (keys.length === 1) throw new Error("response lost");
        if (keys.length === 2) return Response.json({}, { status });
        return Response.json({ data: { id: "saved" } }, { status: 201 });
      });

      const first = await submitCreation(null, body, send);
      assert.equal(first.kind, "unknown");
      const second = await submitCreation(first.pending, body, send);
      assert.equal(second.pending, first.pending);
      const third = await submitCreation(second.pending, body, send);
      assert.equal(third.kind, "response");
      assert.equal(third.response.status, 201);
      assert.equal(third.pending, null);
      assert.ok(keys[0]);
      assert.deepEqual(keys, [keys[0], keys[0], keys[0]]);
      assert.deepEqual(bodies, [body, body, body]);
    });
  }
}

test("expired or modified pending requests cannot issue a new POST", async () => {
  const pending = { key: "first", startedAt: Date.now(), body };
  let calls = 0;
  const send = async () => { calls++; return { status: 201 }; };
  const expired = { ...pending, startedAt: pending.startedAt - 86_400_000 };
  assert.equal((await submitCreation(expired, body, send)).kind, "check");
  assert.equal((await submitCreation(pending, "new", send)).kind, "check");
  assert.equal(calls, 0);
});

test("first input error permits edits, key conflict requires review", async () => {
  const rejected = await submitCreation(null, body, async () => ({ status: 400 }));
  assert.equal(rejected.pending, null);
  assert.equal((await submitCreation(null, body, async () => ({ status: 409 }))).kind, "check");
});
