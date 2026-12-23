// Pruebas unitarias (sin red) de la programación de publicación.
// Correr: npm run test:publish
import assert from "node:assert/strict";
import {
  AUTO_PUBLISH_GRACE_MS,
  DEFAULT_TIME_ZONE,
  attemptedAfterSchedule,
  autoPublishState,
  businessTimeZone,
  localToUtcMs,
  scheduledAtUtcMs,
} from "../../src/lib/publish/schedule";
import {
  CRON_PLAN,
  PLAN_LIMITS,
  cronIntervalMinutes,
  cronJobs,
  expectedRunsPerMonth,
  maxPublishDelayMinutes,
  planWarnings,
  runsPerMonth,
} from "../../src/lib/cron/plan";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (e) {
    console.error(`✗ ${name}\n   ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  }
}

// ── zona horaria por país ──
test("país Argentina → Buenos Aires", () => {
  assert.equal(businessTimeZone({ country: "Argentina" }), "America/Argentina/Buenos_Aires");
});
test("país Uruguay / México / España", () => {
  assert.equal(businessTimeZone({ country: "Uruguay" }), "America/Montevideo");
  assert.equal(businessTimeZone({ country: "México" }), "America/Mexico_City");
  assert.equal(businessTimeZone({ country: "españa" }), "Europe/Madrid");
});
test("país ambiguo o desconocido → default", () => {
  assert.equal(businessTimeZone({ country: "España / Latinoamérica" }), DEFAULT_TIME_ZONE);
  assert.equal(businessTimeZone({ country: "Narnia" }), DEFAULT_TIME_ZONE);
  assert.equal(businessTimeZone({ country: "" }), DEFAULT_TIME_ZONE);
});
test("timezone explícita válida gana; inválida se ignora", () => {
  assert.equal(businessTimeZone({ country: "Argentina", timezone: "Europe/Madrid" }), "Europe/Madrid");
  assert.equal(businessTimeZone({ country: "Argentina", timezone: "Marte/Olympus" }), "America/Argentina/Buenos_Aires");
});

// ── conversión local → UTC ──
test("18:30 en Buenos Aires (UTC-3) = 21:30Z", () => {
  assert.equal(localToUtcMs("2026-12-21", "18:30", "America/Argentina/Buenos_Aires"), Date.parse("2026-12-21T21:30:00Z"));
});
test("10:00 en Madrid en invierno (UTC+1) = 09:00Z; en verano (UTC+2) = 08:00Z", () => {
  assert.equal(localToUtcMs("2026-01-15", "10:00", "Europe/Madrid"), Date.parse("2026-01-15T09:00:00Z"));
  assert.equal(localToUtcMs("2026-07-15", "10:00", "Europe/Madrid"), Date.parse("2026-07-15T08:00:00Z"));
});
test("fecha/hora inválidas → null", () => {
  assert.equal(localToUtcMs("", "10:00", DEFAULT_TIME_ZONE), null);
  assert.equal(localToUtcMs("2026-12-21", "", DEFAULT_TIME_ZONE), null);
  assert.equal(localToUtcMs("2026-13-01", "10:00", DEFAULT_TIME_ZONE), null);
  assert.equal(localToUtcMs("2026-12-21", "25:00", DEFAULT_TIME_ZONE), null);
});
test("sin hora → 10:00 local por defecto; sin fecha → null", () => {
  const biz = { country: "Argentina" };
  assert.equal(scheduledAtUtcMs({ scheduledDate: "2026-12-21" }, biz), Date.parse("2026-12-21T13:00:00Z"));
  assert.equal(scheduledAtUtcMs({ scheduledDate: undefined }, biz), null);
});

// ── estado de auto-publicación ──
const biz = { country: "Argentina" };
const piece = { scheduledDate: "2026-12-21", scheduledTime: "18:30" }; // 21:30Z
const at = Date.parse("2026-12-21T21:30:00Z");
test("antes de la hora → pending", () => {
  assert.equal(autoPublishState(piece, biz, at - 60_000), "pending");
});
test("a la hora y dentro del margen → due", () => {
  assert.equal(autoPublishState(piece, biz, at), "due");
  assert.equal(autoPublishState(piece, biz, at + 29 * 60_000), "due");
  assert.equal(autoPublishState(piece, biz, at + AUTO_PUBLISH_GRACE_MS), "due");
});
test("pasado el margen → expired (no se publica sola)", () => {
  assert.equal(autoPublishState(piece, biz, at + AUTO_PUBLISH_GRACE_MS + 1), "expired");
  assert.equal(autoPublishState({ scheduledDate: "2026-07-14", scheduledTime: "18:00" }, biz, at), "expired");
});
test("sin fecha → not_scheduled", () => {
  assert.equal(autoPublishState({ scheduledDate: undefined, scheduledTime: "18:00" }, biz, at), "not_scheduled");
});

// ── idempotencia: un intento por hora programada ──
test("intento posterior a la hora → no reintentar", () => {
  assert.equal(attemptedAfterSchedule({ ...piece, publishAttemptedAt: "2026-12-21T21:35:00Z" }, biz), true);
});
test("intento anterior a la hora (reprogramada) o sin intento → sí intentar", () => {
  assert.equal(attemptedAfterSchedule({ ...piece, publishAttemptedAt: "2026-12-20T10:00:00Z" }, biz), false);
  assert.equal(attemptedAfterSchedule({ ...piece, publishAttemptedAt: undefined }, biz), false);
});

// ── plan de Vercel y schedules (vercel.json) ──
test("cronIntervalMinutes lee las formas que usamos", () => {
  assert.equal(cronIntervalMinutes("* * * * *"), 1);
  assert.equal(cronIntervalMinutes("*/15 * * * *"), 15);
  assert.equal(cronIntervalMinutes("*/5 * * * *"), 5);
  assert.equal(cronIntervalMinutes("0 */2 * * *"), 120);
  assert.equal(cronIntervalMinutes("0 6 * * *"), 1440);
  assert.equal(cronIntervalMinutes("0 6 * * 1"), null);
  assert.equal(cronIntervalMinutes("garbage"), null);
});
test("vercel.json tiene los dos jobs y la frecuencia respeta el plan", () => {
  const jobs = cronJobs();
  assert.deepEqual(jobs.map((j) => j.id).sort(), ["meta-refresh-tokens", "publish-scheduled"]);
  for (const j of jobs) assert.ok(j.intervalMin != null && j.intervalMin >= PLAN_LIMITS[CRON_PLAN].minIntervalMin, j.id);
  assert.deepEqual(planWarnings(), []);
});
test("corridas por mes dentro del tope del plan", () => {
  assert.equal(runsPerMonth(15), 2880);
  assert.equal(runsPerMonth(1440), 30);
  const cap = PLAN_LIMITS[CRON_PLAN].runsPerMonth;
  if (cap != null) assert.ok(expectedRunsPerMonth() <= cap, `${expectedRunsPerMonth()} > ${cap}`);
});
test("demora máxima avisada = intervalo + jitter del plan", () => {
  const job = cronJobs().find((j) => j.id === "publish-scheduled")!;
  assert.equal(maxPublishDelayMinutes(), job.intervalMin! + PLAN_LIMITS[CRON_PLAN].jitterMin);
  assert.equal(maxPublishDelayMinutes("pro"), job.intervalMin! + 1);
});

console.log(`\n${passed} pruebas OK${process.exitCode ? " (con fallos)" : ""}`);
