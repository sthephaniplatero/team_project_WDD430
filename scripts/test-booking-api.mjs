/**
 * End-to-end check of the booking engine — issue #18 (SPECIFICATION.md US4, US5, US7, §6.1, §9.5).
 *
 * Talks to a RUNNING app over HTTP, exactly like the future booking UI will:
 *   1. a signed-out visitor and a professional cannot book (401 / 403)
 *   2. a client gets free slots for a service and day
 *   3. 5 booking requests for the SAME slot are sent at the SAME moment → exactly 1 succeeds, 4 get 409
 *   4. the booked slot disappears from availability; booking it again → 409
 *   5. rescheduling: onto a taken slot → 409; onto a free slot → 200 (old slot is freed);
 *      the professional can reschedule too; a non-participant → 403; an off-grid time → 400
 *
 * Usage (needs the seeded demo data: `npm run seed`):
 *   Terminal 1:  npm run dev
 *   Terminal 2:  node --env-file=.env.local scripts/test-booking-api.mjs
 *
 * Options (environment variables):
 *   BASE_URL=http://localhost:3000   app to test (e.g. a Vercel preview URL)
 *   KEEP=1                           keep the appointments it creates (default: deleted at the end)
 *
 * MONGODB_URI is only used to look up the seeded ids and to clean up afterwards.
 */
import mongoose from "mongoose";
import { TZDate } from "@date-fns/tz";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PASSWORD = "Password123!";
const CONCURRENT_REQUESTS = 5;

const results = [];
const createdIds = new Set();

function check(name, passed, details = "") {
  results.push({ name, passed });
  console.log(`${passed ? "  ✔" : "  ✖"} ${name}${details ? `  (${details})` : ""}`);
}

// ---------- HTTP helpers ----------

/** Signs in through Auth.js (Credentials provider) and returns the Cookie header to reuse. */
async function signIn(email) {
  const jar = new Map();
  const store = (res) => {
    for (const raw of res.headers.getSetCookie()) {
      const pair = raw.split(";")[0];
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

  let res = await fetch(`${BASE_URL}/api/auth/csrf`);
  store(res);
  const { csrfToken } = await res.json();

  res = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookie() },
    body: new URLSearchParams({ csrfToken, email, password: PASSWORD }),
  });
  store(res);

  res = await fetch(`${BASE_URL}/api/auth/session`, { headers: { cookie: cookie() } });
  const session = await res.json();
  if (!session?.user?.id) throw new Error(`Sign-in failed for ${email}. Did you run "npm run seed"?`);
  return cookie();
}

async function api(method, path, { cookie, body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(cookie && { cookie }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (json?.data?.id && res.status === 201) createdIds.add(json.data.id);
  return { status: res.status, json };
}

const availability = (proId, serviceId, date) =>
  api("GET", `/api/professionals/${proId}/availability?serviceId=${serviceId}&date=${date}`);

/** "YYYY-MM-DD" + "HH:mm" in `timezone` → ISO instant (what the UI sends as startTime). */
function toStartTime(date, time, timezone) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm, timezone).getTime()).toISOString();
}

// ---------- Test ----------

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Run with: node --env-file=.env.local scripts/test-booking-api.mjs");

  try {
    await fetch(BASE_URL);
  } catch {
    throw new Error(`Cannot reach ${BASE_URL}. Start the app first with "npm run dev".`);
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const users = db.collection("users");
  const amina = await users.findOne({ email: "amina@example.com" });
  const daniel = await users.findOne({ email: "daniel@example.com" });
  const service = amina && (await db.collection("services").findOne({ professionalId: amina._id, title: "Math Lesson" }));
  if (!amina || !daniel || !service) throw new Error('Seed data not found. Run "npm run seed" first.');

  const proId = amina._id.toString();
  const serviceId = service._id.toString();
  console.log(`\nTesting ${BASE_URL} with ${amina.name} — "${service.title}" (${service.durationMinutes} min)`);
  console.log(`  professionalId: ${proId}\n  serviceId:      ${serviceId}\n`);

  const [clientCookie, aminaCookie, danielCookie] = await Promise.all([
    signIn("client@example.com"),
    signIn("amina@example.com"),
    signIn("daniel@example.com"),
  ]);

  // 1. Permissions
  console.log("Permissions");
  const anyStart = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const anon = await api("POST", "/api/appointments", { body: { serviceId, startTime: anyStart } });
  check("signed-out visitor cannot book → 401", anon.status === 401, `got ${anon.status}`);
  const asPro = await api("POST", "/api/appointments", { cookie: aminaCookie, body: { serviceId, startTime: anyStart } });
  check("professional cannot book → 403", asPro.status === 403, `got ${asPro.status}`);
  const badQuery = await api("GET", `/api/professionals/${proId}/availability?serviceId=${serviceId}&date=2026-02-30`);
  check("availability rejects an impossible date → 400", badQuery.status === 400, `got ${badQuery.status}`);

  // 2. Find a day with at least 3 free slots
  console.log("\nAvailability");
  let day = null;
  for (let i = 1; i <= 21 && !day; i++) {
    const date = new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10);
    const res = await availability(proId, serviceId, date);
    if (res.status !== 200) throw new Error(`Availability failed: ${res.status} ${JSON.stringify(res.json)}`);
    if (res.json.data.slots.length >= 3) day = res.json.data;
  }
  if (!day) throw new Error("No day with 3 free slots in the next 3 weeks. Re-run the seed.");
  const { date, timezone, slots } = day;
  check(`client gets free slots for ${date}`, slots.length >= 3, `${slots.length} slots in ${timezone}`);
  const [slotA, slotB, slotC] = [slots[0], slots[1], slots[2]];

  // 3. Concurrent double-booking
  console.log(`\nDouble-booking protection: ${CONCURRENT_REQUESTS} simultaneous bookings for ${date} ${slotA}`);
  const body = { serviceId, professionalId: proId, startTime: toStartTime(date, slotA, timezone), notes: "test-booking-api" };
  const race = await Promise.all(
    Array.from({ length: CONCURRENT_REQUESTS }, () => api("POST", "/api/appointments", { cookie: clientCookie, body })),
  );
  const statuses = race.map((r) => r.status);
  const wins = race.filter((r) => r.status === 201);
  check("exactly one booking succeeds (201)", wins.length === 1, `statuses: ${statuses.join(", ")}`);
  check(
    `the other ${CONCURRENT_REQUESTS - 1} get 409 Conflict`,
    statuses.filter((s) => s === 409).length === CONCURRENT_REQUESTS - 1,
  );
  const booked = wins[0]?.json.data;
  if (!booked) throw new Error("No booking was created; cannot continue.");
  check("booking is CONFIRMED with a service snapshot", booked.status === "CONFIRMED" && booked.serviceSnapshot?.title === service.title);

  // 4. Slot disappears; booking again → 409
  let after = (await availability(proId, serviceId, date)).json.data.slots;
  check(`${slotA} disappears from availability`, !after.includes(slotA));
  const again = await api("POST", "/api/appointments", { cookie: clientCookie, body });
  check("booking the same slot again → 409", again.status === 409, `got ${again.status}`);

  // 5. Reschedule
  console.log("\nReschedule");
  const other = await api("POST", "/api/appointments", {
    cookie: clientCookie,
    body: { serviceId, startTime: toStartTime(date, slotC, timezone) },
  });
  check(`second booking at ${slotC} succeeds`, other.status === 201, `got ${other.status}`);

  const path = `/api/appointments/${booked.id}`;
  const onTaken = await api("PATCH", path, {
    cookie: clientCookie,
    body: { action: "reschedule", startTime: toStartTime(date, slotC, timezone) },
  });
  check(`client reschedules onto a taken slot (${slotC}) → 409`, onTaken.status === 409, `got ${onTaken.status}`);

  const moved = await api("PATCH", path, {
    cookie: clientCookie,
    body: { action: "reschedule", startTime: toStartTime(date, slotB, timezone) },
  });
  check(`client reschedules ${slotA} → ${slotB} → 200`, moved.status === 200, `got ${moved.status}`);
  after = (await availability(proId, serviceId, date)).json.data.slots;
  check(`${slotA} is free again and ${slotB} is taken`, after.includes(slotA) && !after.includes(slotB));

  const byPro = await api("PATCH", path, {
    cookie: aminaCookie,
    body: { action: "reschedule", startTime: toStartTime(date, slotA, timezone) },
  });
  check("the professional can reschedule too → 200", byPro.status === 200, `got ${byPro.status}`);

  const byStranger = await api("PATCH", path, {
    cookie: danielCookie,
    body: { action: "reschedule", startTime: toStartTime(date, slotB, timezone) },
  });
  check("a non-participant cannot reschedule → 403", byStranger.status === 403, `got ${byStranger.status}`);

  const offGrid = await api("PATCH", path, {
    cookie: clientCookie,
    body: { action: "reschedule", startTime: toStartTime(date, "09:17", timezone) },
  });
  check("an off-grid time (09:17) → 400", offGrid.status === 400, `got ${offGrid.status}`);
}

async function cleanup() {
  if (mongoose.connection.readyState !== 1 || createdIds.size === 0) return;
  if (process.env.KEEP === "1") {
    console.log(`\nKEEP=1: left ${createdIds.size} test appointment(s) in the database.`);
    return;
  }
  const ids = [...createdIds].map((id) => new mongoose.Types.ObjectId(id));
  const { deletedCount } = await mongoose.connection.db.collection("appointments").deleteMany({ _id: { $in: ids } });
  console.log(`\nCleaned up ${deletedCount} test appointment(s).`);
}

main()
  .catch((error) => {
    console.error(`\n✖ ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("Cleanup failed:", e.message));
    await mongoose.disconnect();
    const failed = results.filter((r) => !r.passed).length;
    if (results.length) console.log(`\n${results.length - failed}/${results.length} checks passed.`);
    if (failed) process.exitCode = 1;
  });
