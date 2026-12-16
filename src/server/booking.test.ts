import { test } from "node:test";
import assert from "node:assert/strict";
import { startApp } from "./test-helpers.ts";

const date = "2099-01-05"; // Monday
const pick = { date, service: 7, staff: 1, time: "11:00", name: "Demo Guest" };

test("a guest booking appears on the private salon calendar and occupies its whole slot", async t => {
  const { guest, owner } = await startApp(t);
  const calendar = "/api/calendar?start=" + date + "&end=" + date;
  assert.equal((await guest("GET", calendar)).status, 401);
  const menu = (await guest("GET", "/api/public/menu")).body;
  assert.deepEqual(Object.keys(menu.staff[0]).sort(), ["id","name"]);
  assert.equal((await guest("POST", "/api/public/book", pick)).status, 201);
  const [entry] = (await owner("GET", calendar)).body.appointments;
  assert.equal(entry.client_name, pick.name);
  assert.equal(entry.scheduled_date, date);
  assert.equal(entry.start_time, pick.time);
  assert.equal(entry.end_time, "12:30");
  assert.equal(entry.appointment_services[0].service_id, pick.service);
  const result = await guest("GET", "/api/public/slots?staff=1&service=7&date=" + date);
  assert.deepEqual(Object.keys(result.body), ["slots"]);
  assert.equal(result.body.slots[0], "12:30");
  const clash = await guest("POST", "/api/public/book", { ...pick, time: "12:15" });
  assert.equal(clash.status, 409);
  assert.doesNotMatch(JSON.stringify(clash.body), /Demo Guest/);
});

test("public booking rejects blocked, closed, past, invalid and too-late times", async t => {
  const { guest, db } = await startApp(t);
  db.prepare("INSERT INTO blocked_slots(staff_id,blocked_date,start_time,end_time) VALUES (1,?,'11:30','12:00')").run(date);
  for (const change of [{}, { date: "2099-01-06" }, { date: "2000-01-03" }, { time: "18:00" }, { service: 1 }]) {
    assert.equal((await guest("POST", "/api/public/book", { ...pick, ...change })).status, 409);
  }
  assert.equal((await guest("POST", "/api/public/book", { ...pick, name: " " })).status, 400);
});

test("the owner calendar keeps each dye preference with the correct stylist, including blank choices", async t => {
  const { guest, owner } = await startApp(t);
  for (const [staff, dye_colour] of [[1, "Copper"], [2, ""], [3, "  Ash brown  "]] as const) {
    const result = await guest("POST", "/api/public/book", { ...pick, staff, dye_colour });
    assert.equal(result.status, 201);
    assert.deepEqual(result.body, { ok: true });
    const calendar = await owner("GET", "/api/calendar?start=" + date + "&end=" + date);
    const entry = calendar.body.appointments.find((a: { staff_id: number }) => a.staff_id === staff);
    assert.equal(entry.dye_colour, dye_colour.trim());
    assert.ok(entry.staff_name);
  }
  assert.equal((await guest("POST", "/api/public/book", { ...pick, staff: 4, dye_colour: "x".repeat(41) })).status, 400);
});
