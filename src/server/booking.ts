import { Hono } from "hono";
import { z } from "zod";
import type { AuthEnv } from "./auth";
import salon from "../salon.json";
import { toMinutes } from "./scheduling";

export const booking = new Hono<AuthEnv>();
booking.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

const clock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Australia/Melbourne", dateStyle: "short", timeStyle: "short",
});
const now = () => clock.format(new Date());
const selection = z.object({
  service: z.coerce.number().int().positive(),
  staff: z.coerce.number().int().positive(),
  date: z.string().date(),
});
const request = selection.extend({
  time: z.string().regex(/^\d\d:\d\d$/),
  name: z.string().trim().min(1).max(60),
  dye_colour: z.string().trim().max(40).optional(),
}).strict();

booking.get("/menu", async (c) => {
  const db = c.env.DB;
  const [services, staff] = await db.batch([
    db.prepare("SELECT id,name,duration,price FROM services WHERE active=1 AND duration>0 ORDER BY id"),
    db.prepare("SELECT id,name FROM staff WHERE active=1 ORDER BY id"),
  ]);
  return c.json({ services: services.results, staff: staff.results, today: now().slice(0,10) });
});

const hhmm = (minutes: number) => new Date(minutes * 60000).toISOString().slice(11,16);

async function availability(db: D1Database, pick: z.infer<typeof selection>) {
  const { date, staff, service } = pick;
  const weekday = new Date(date).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const hours = salon.opening_hours[weekday as keyof typeof salon.opening_hours];
  const current = now();
  if (hours === "closed" || date < current.slice(0,10)) return;
  const item = await db.prepare(`SELECT duration, price FROM services
    WHERE id=? AND active=1 AND duration>0 AND EXISTS (SELECT 1 FROM staff WHERE id=? AND active=1)`)
    .bind(service, staff).first<{ duration: number; price: number }>();
  if (!item) return;
  const busy = await db.prepare(`SELECT start_time,end_time FROM appointments
    WHERE staff_id=? AND scheduled_date=? AND status!='cancelled'
    UNION ALL SELECT start_time,end_time FROM blocked_slots WHERE staff_id=? AND blocked_date=?`)
    .bind(staff,date,staff,date).all<{start_time:string; end_time:string}>();
  const [open, close] = hours.split("-").map(t => toMinutes(t)!);
  const slots: string[] = [];
  for (let m = open; m + item.duration <= close; m += 15) {
    const start = hhmm(m);
    const end = hhmm(m + item.duration);
    if (date + " " + start > current && !busy.results.some(b => start < b.end_time && end > b.start_time))
      slots.push(start);
  }
  return { ...item, slots };
}

booking.get("/slots", async c => {
  const input = selection.safeParse(c.req.query());
  if (!input.success) return c.json({ error: "Check your booking details." }, 400);
  const result = await availability(c.env.DB, input.data);
  return c.json({ slots: result?.slots ?? [] });
});

booking.post("/book", async c => {
  const input = request.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "Check your booking details." }, 400);
  const db = c.env.DB;
  const { date, time, name, staff, service } = input.data;
  const item = await availability(db, input.data);
  const error = "That time is unavailable. Please choose another time.";
  if (!item?.slots.includes(time)) return c.json({ error }, 409);
  const end = hhmm(toMinutes(time)! + item.duration);
  const ref = "WEB-" + crypto.randomUUID();
  // Recheck inside one D1 transaction. A competing booking must leave no client behind.
  const [, saved] = await db.batch([
    db.prepare(`INSERT INTO clients(name) SELECT ?
      WHERE EXISTS (SELECT 1 FROM staff WHERE id=? AND active=1)
      AND EXISTS (SELECT 1 FROM services WHERE id=? AND active=1 AND duration=? AND price=?)
      AND NOT EXISTS (SELECT 1 FROM appointments WHERE staff_id=? AND scheduled_date=?
        AND status!='cancelled' AND start_time<? AND end_time>?)
      AND NOT EXISTS (SELECT 1 FROM blocked_slots WHERE staff_id=? AND blocked_date=?
        AND start_time<? AND end_time>?)`)
      .bind(name,staff,service,item.duration,item.price,staff,date,end,time,staff,date,end,time),
    db.prepare(`INSERT INTO appointments(identifier,client_id,staff_id,scheduled_date,start_time,end_time,total_price,dye_colour)
      SELECT ?,last_insert_rowid(),?,?,?,?,?,? WHERE changes()=1`).bind(ref,staff,date,time,end,item.price,input.data.dye_colour ?? ""),
    db.prepare(`INSERT INTO appointment_services(appointment_id,service_id,price,duration)
      SELECT id,?,?,? FROM appointments WHERE identifier=?`).bind(service,item.price,item.duration,ref),
  ]);
  if (!saved.meta.changes) return c.json({ error }, 409);
  return c.json({ ok: true }, 201);
});
