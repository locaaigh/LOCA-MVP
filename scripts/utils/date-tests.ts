// Fechas "yyyy-mm-dd" sin hora: se muestran como fecha local, no corridas un día.
// Correr: npm run test:dates  (forzamos TZ=America/Argentina/Buenos_Aires en el script de npm)
import assert from "node:assert/strict";
import { formatDate, formatDateShort, parseDate, weekdayEs } from "../../src/lib/utils";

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

test("parseDate de 'yyyy-mm-dd' es medianoche LOCAL (no UTC)", () => {
  const d = parseDate("2026-08-24");
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 7);
  assert.equal(d.getDate(), 24);
  assert.equal(d.getHours(), 0);
});
test("parseDate de un ISO con hora se parsea normal", () => {
  assert.equal(parseDate("2026-08-24T12:00:00.000Z").getTime(), Date.parse("2026-08-24T12:00:00.000Z"));
});
test("formatDate / formatDateShort no corren un día (el bug que mostraba 23/08 para el 24)", () => {
  assert.match(formatDate("2026-08-24"), /^24/);
  assert.match(formatDateShort("2026-08-24"), /^24\/0?8$/);
  assert.match(formatDateShort("2026-01-01"), /^0?1\/0?1$/);
});
test("weekdayEs usa el día correcto (24/08/2026 es lunes)", () => {
  assert.match(weekdayEs("2026-08-24"), /^lun/i);
});

console.log(`\n${passed} pruebas OK${process.exitCode ? " (con fallos)" : ""}`);
