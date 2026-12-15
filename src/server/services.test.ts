import assert from "node:assert/strict";
import { test } from "node:test";
import { startApp } from "./test-helpers.ts";

test("the booking menu offers both hair services at the salon's prices and durations", async (t) => {
  const { owner } = await startApp(t);
  const { status, body } = await owner("GET", "/api/services");
  assert.equal(status, 200);
  const services: { active: number; name: string; duration: number; price: number }[] = body.services;
  assert.deepEqual(
    services.filter(s => s.active).map(s => [s.name, s.duration, s.price]),
    [["Full hair dye", 90, 50], ["Highlights", 120, 70]],
  );
});
