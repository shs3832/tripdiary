import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { submitTripChanges } from "../src/features/trips/core/trip-changes";
import { workspaceQuery } from "../src/features/trips/data/workspace-query";

const dates = { startDate: "2027-01-01", endDate: "2027-01-03" };
const trip = { id: "trip", title: "새 제목", destination: null, ...dates };
const saved = { trip, cards: [], version: "v2" };
const { queryKey } = workspaceQuery("trip");

test("preview includes dates only and PATCH waits for explicit confirmation", async (t) => {
  const client = new QueryClient();
  const requests: RequestInit[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    requests.push(options);
    const data = options.method === "POST" ? { version: "v1", unassignmentCount: 2 } : saved;
    return Response.json({ data });
  });
  const changes = { ...dates, title: trip.title };
  const review = await submitTripChanges(client, "trip", "v1", changes);
  assert.deepEqual(review, { kind: "confirm", count: 2 });
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(String(requests[0].body)), dates);
  assert.equal(client.getQueryData(queryKey), undefined);

  const result = await submitTripChanges(client, "trip", "v1", changes, review.count);
  assert.equal(result.kind, "saved");
  assert.deepEqual(requests.map((request) => request.method), ["POST", "PATCH"]);
  assert.equal(new Headers(requests[1].headers).get("Trip-Version"), "v1");
  assert.deepEqual(JSON.parse(String(requests[1].body)), { ...changes, confirmedUnassignmentCount: 2 });
  assert.deepEqual(client.getQueryData(queryKey), saved);
});

test("outdated preview blocks PATCH even with no affected cards", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: { version: "v2", unassignmentCount: 0 } }));
  const result = await submitTripChanges(new QueryClient(), "trip", "v1", dates);
  assert.equal(result.kind, "conflict");
  assert.equal(fetch.mock.callCount(), 1);
});

test("failed preview and lost PATCH response require different recovery", async (t) => {
  const methods: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    methods.push(String(options.method));
    throw new Error("offline");
  });
  const client = new QueryClient();
  assert.equal((await submitTripChanges(client, "trip", "v1", dates)).kind, "error");
  assert.equal((await submitTripChanges(client, "trip", "v1", { title: "제목" })).kind, "unknown");
  assert.deepEqual(methods, ["POST", "PATCH"]);
  assert.equal(client.getQueryData(queryKey), undefined);
});

test("a mismatched PATCH response must not overwrite the cache", async (t) => {
  const client = new QueryClient();
  t.mock.method(globalThis, "fetch", async () => Response.json({ data: saved }));
  const result = await submitTripChanges(client, "trip", "v1", { title: "다른 제목" });
  assert.equal(result.kind, "unknown");
  assert.equal(client.getQueryData(queryKey), undefined);
});
