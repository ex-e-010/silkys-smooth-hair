import { groupSlots } from "../lib/booking-times";
import { SalonMark } from "./salon-mark";
import { useEffect, useState } from "preact/hooks";
import { CalendarCheck } from "lucide-preact";
import salon from "../../salon.json";
import { Button } from "./ui/button";
import { parseDate } from "../lib/dates";

type Choice = { id: number; name: string };
type Menu = {
  services: (Choice & { duration: number; price: number })[];
  staff: Choice[];
  today: string;
};
const field = "mt-2 block min-h-12 w-full min-w-0 rounded-lg border bg-background px-3 text-base font-normal";
const displayTime = (time: string) => {
  const [h, m] = time.split(":");
  return (Number(h) % 12 || 12) + ":" + m + (Number(h) < 12 ? " am" : " pm");
};

export function BookingPage() {
  const [menu, setMenu] = useState<Menu>();
  const [service, setService] = useState(0);
  const [staff, setStaff] = useState(0);
  const [date, setDate] = useState("");
  const [period, setPeriod] = useState("");
  const [time, setTime] = useState("");
  const [colour, setColour] = useState("");
  const [name, setName] = useState("");
  const [slots, setSlots] = useState<string[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    document.title = "Book an appointment | " + salon.name;
    fetch("/api/public/menu").then(async r => {
      if (!r.ok) throw Error();
      const data: Menu = await r.json();
      if (!data.services.length || !data.staff.length) {
        setError("No services or stylists are available right now.");
        return;
      }
      setService(data.services[0].id);
      setStaff(data.staff[0].id);
      setMenu(data);
    }).catch(() => setError("Could not load services. Please reload the page."));
  }, []);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    fetch("/api/public/slots?" + new URLSearchParams({ date, service: String(service), staff: String(staff) }),
      { signal: controller.signal }).then(async r => {
      if (!r.ok) throw Error();
      const data: { slots: string[] } = await r.json();
      if (!controller.signal.aborted) setSlots(data.slots);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load times. Please reload the page.");
    });
    return () => controller.abort();
  }, [date, service, staff, retry]);

  function resetTime() {
    setPeriod("");
    setTime("");
    setSlots(undefined);
    setError("");
  }

  async function submit(e: Event) {
    e.preventDefault();
    if (busy || !time || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/public/book", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service, staff, date, time, name: name.trim(), dye_colour: colour.trim() }),
      });
      if (response.status === 201) setDone(true);
      else if (response.status === 409) {
        resetTime();
        setRetry(n => n + 1);
        setError("That time is no longer available. Please choose another.");
      } else setError("Could not book. Check your details and try again.");
    } catch {
      setError("Connection lost. Check with the salon before booking again.");
    } finally {
      setBusy(false);
    }
  }

  const groups = groupSlots(slots ?? []);
  const activeGroup = groups.find(group => group.label === period) ?? groups[0];
  const closedTuesday = salon.opening_hours.Tuesday === "closed";
  const selected = menu?.services.find(s => s.id === service);
  const stylist = menu?.staff.find(s => s.id === staff);
  const day = date && parseDate(date).toLocaleDateString("en-AU", { dateStyle: "full" });
  return (
    <main className="salon-entry flex flex-1 flex-col items-center justify-center px-3 py-8">
      <form onSubmit={submit} className="w-full max-w-lg space-y-5 rounded-2xl border bg-card p-6 sm:p-9">
        <header className="space-y-2 text-center">
          {done ? <CalendarCheck className="mx-auto text-primary" /> : <SalonMark />}
          <p className="text-xs font-bold uppercase tracking-widest text-accent-foreground">{salon.name}</p>
          <h1>{done ? "Your demo appointment is booked" : "Book an appointment"}</h1>
          <p className="text-sm text-muted-foreground">All times are in Melbourne time.</p>
        </header>
        {done ? <div role="status" className="space-y-3 text-center">
          <p>{selected?.name} with {stylist?.name}</p>
          {colour.trim() && <p className="break-words">Dye preference — {colour.trim()}</p>}
          <p className="font-semibold">{day} at {displayTime(time)}</p>
          <a href="/book" className="inline-block text-primary underline">Book another appointment</a>
        </div> : menu ? <fieldset disabled={busy} className="min-w-0 space-y-5 text-sm font-semibold">
          <label className="block">Service
            <select className={field} value={service} onChange={e => { resetTime(); setService(+e.currentTarget.value); }}>
              {menu.services.map(s => <option key={s.id} value={s.id}>{s.name} · {s.duration} min · ${s.price}</option>)}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="min-w-0">Stylist
              <select className={field} value={staff} onChange={e => { resetTime(); setStaff(+e.currentTarget.value); }}>
                {menu.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="min-w-0">Date
              {closedTuesday && <span className="ml-2 text-xs font-normal text-muted-foreground">Closed on Tuesdays</span>}
              <input type="date" required min={menu.today} value={date} className={field}
                onInput={e => { resetTime(); setDate(e.currentTarget.value); }} />
            </label>
          </div>
          {date && <fieldset aria-live="polite">
            <legend className="mb-2">Available times</legend>
            {!slots ? !error && "Checking times…" : !slots.length ?
              <p className="font-normal">{closedTuesday && parseDate(date).getDay() === 2 ? "Closed on Tuesdays." : "No times available."} Try another date.</p> :
              <>
                <div role="group" aria-label="Time of day" className="mb-3 flex gap-1">
                  {groups.map(group => (
                    <Button key={group.label} type="button" className="min-h-11 flex-1 px-1 text-xs sm:text-sm"
                      aria-pressed={activeGroup === group}
                      variant={activeGroup === group ? "default" : "outline"}
                      onClick={() => {
                        if (activeGroup !== group) {
                          setPeriod(group.label);
                          setTime("");
                        }
                      }}>
                      {group.label}
                    </Button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {activeGroup.times.map(t => <Button key={t} type="button" className="min-h-11 px-1" aria-pressed={time === t}
                    variant={time === t ? "default" : "outline"} onClick={() => { setTime(t); setError(""); }}>{displayTime(t)}</Button>)}
                </div>
              </>}
          </fieldset>}
          <label className="block">Preferred hair dye colour (optional)
            <input className={field} list="dye-shades" maxLength={40} autoComplete="off"
              placeholder="Choose or type a shade" value={colour}
              onInput={e => setColour(e.currentTarget.value)} />
          </label>
          <datalist id="dye-shades">
            {["Black", "Dark brown", "Chestnut", "Honey blonde", "Copper", "Auburn", "Platinum blonde"].map(shade =>
              <option key={shade} value={shade} />)}
          </datalist>
          <label className="block">Demo name
            <input className={field} required maxLength={60} autoComplete="off" placeholder="Use a made-up name"
              value={name} onInput={e => setName(e.currentTarget.value)} />
          </label>
          {time && <div role="status" className="rounded-lg bg-secondary p-3 text-center text-secondary-foreground">
            <p>{selected?.name} with {stylist?.name}</p>
            {colour.trim() && <p className="break-words">Dye preference — {colour.trim()}</p>}
            <p className="font-normal">{day} at {displayTime(time)} · ${selected?.price}</p>
          </div>}
          <Button className="w-full" size="lg" type="submit" disabled={!time || !name.trim()}>
            {busy ? "Booking…" : "Confirm appointment"}
          </Button>
        </fieldset> : !error && <p role="status">Loading services…</p>}
        {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      </form>
      <a href="/" className="mt-6 text-sm underline">Owner sign-in</a>
    </main>
  );
}
