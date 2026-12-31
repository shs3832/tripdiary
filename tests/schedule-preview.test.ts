import assert from "node:assert/strict";
import test from "node:test";
import { schedulePreview } from "../src/features/trips/presentation/schedule-preview";

const cards = [{ id: "beach" }, { id: "cafe" }, { id: "bookshop" }];

test("preview moves only the dragged row and follows the placement API's beforeCardId", () => {
  assert.deepEqual([...schedulePreview(cards, "bookshop", "cafe")!], [
    ["beach", 0], ["bookshop", 1], ["cafe", 2],
  ]);
  assert.deepEqual([...schedulePreview(cards, "beach", null)!.keys()], ["cafe", "bookshop", "beach"]);
  assert.deepEqual([...schedulePreview(cards, "cafe", "beach")!.keys()], ["cafe", "beach", "bookshop"]);
  assert.deepEqual([...schedulePreview(cards, "cafe", "bookshop")!.keys()], cards.map(({ id }) => id));
  assert.deepEqual(cards.map(({ id }) => id), ["beach", "cafe", "bookshop"]);
});

test("a preview cannot introduce a missing card or use a stale target", () => {
  assert.equal(schedulePreview(cards, "missing", null), null);
  assert.equal(schedulePreview(cards, "beach", "missing"), null);
  assert.equal(schedulePreview(cards, "beach", "beach"), null);
});
