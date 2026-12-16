import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSlots } from "./booking-times.ts";

test("Melbourne time groups split at noon and 5 pm without dropping slots", () => {
  assert.deepEqual(groupSlots(["11:45", "12:00", "16:45", "17:00"]), [
    { label: "Morning", times: ["11:45"] },
    { label: "Afternoon", times: ["12:00", "16:45"] },
    { label: "Evening", times: ["17:00"] },
  ]);
});

test("only periods with available appointments appear", () => {
  assert.deepEqual(groupSlots([]), []);
  assert.deepEqual(groupSlots(["18:15"]), [{ label: "Evening", times: ["18:15"] }]);
});
