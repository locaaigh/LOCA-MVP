// Pruebas unitarias (sin red) de la elección de redes por pieza (Revisión).
// Correr: npm run test:platforms
import assert from "node:assert/strict";
import { applyPlatformSelection, businessPlatformOptions, contentTargets, platformsChanged, toChannel } from "../../src/lib/content-platforms";
import type { Channel } from "../../src/lib/types";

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

const tsl = { marketingChannels: ["Instagram", "Facebook", "LinkedIn", "YouTube", "WhatsApp"], publishChannels: ["Instagram", "Facebook", "LinkedIn"] as Channel[] };
const yerba = { marketingChannels: ["Instagram", "TikTok", "Facebook", "YouTube"] };
const lincoln = { marketingChannels: ["WhatsApp"], publishChannels: ["Instagram"] as Channel[] };

test("toChannel normaliza nombres del onboarding", () => {
  assert.equal(toChannel("instagram"), "Instagram");
  assert.equal(toChannel("Tik Tok"), "TikTok");
  assert.equal(toChannel("YouTube"), null);
  assert.equal(toChannel("WhatsApp"), null);
});

test("contentTargets: inferencia Instagram → +Facebook solo si el negocio usa Facebook y no se editó", () => {
  assert.deepEqual(contentTargets({ channel: "Instagram" }, yerba), ["Instagram", "Facebook"]);
  assert.deepEqual(contentTargets({ channel: "Instagram" }, { marketingChannels: ["Instagram"] }), ["Instagram"]);
  assert.deepEqual(contentTargets({ channel: "LinkedIn" }, tsl), ["LinkedIn"]);
  assert.deepEqual(contentTargets({ channel: "Instagram", distributionPlatforms: ["LinkedIn"] }, tsl), ["Instagram", "LinkedIn"]);
  // editado a mano: Instagram sola queda sola (Facebook no vuelve)
  assert.deepEqual(contentTargets({ channel: "Instagram", distributionPlatforms: [], platformsEdited: true }, yerba), ["Instagram"]);
});

test("businessPlatformOptions: publishChannels si existe; si no, marketingChannels publicables; siempre incluye las de la pieza", () => {
  assert.deepEqual(businessPlatformOptions(tsl), ["Instagram", "Facebook", "LinkedIn"]);
  assert.deepEqual(businessPlatformOptions(yerba), ["Instagram", "Facebook", "TikTok"]);
  assert.deepEqual(businessPlatformOptions(lincoln), ["Instagram"]);
  // pieza de LinkedIn en un negocio que solo publica Instagram: LinkedIn aparece igual
  assert.deepEqual(businessPlatformOptions(lincoln, { channel: "LinkedIn" }), ["Instagram", "LinkedIn"]);
});

test("applyPlatformSelection: nunca sin redes; conserva el canal principal si sigue elegido", () => {
  const none = applyPlatformSelection({ channel: "Instagram" }, []);
  assert.equal(none.ok, false);
  if (!none.ok) assert.match(none.error, /al menos una red/);

  const keep = applyPlatformSelection({ channel: "Instagram" }, ["Facebook", "Instagram", "LinkedIn"]);
  assert.deepEqual(keep, { ok: true, patch: { channel: "Instagram", distributionPlatforms: ["Facebook", "LinkedIn"], platformsEdited: true } });

  // quita el canal principal → la primera elegida pasa a ser principal
  const swap = applyPlatformSelection({ channel: "Instagram" }, ["Facebook"]);
  assert.deepEqual(swap, { ok: true, patch: { channel: "Facebook", distributionPlatforms: [], platformsEdited: true } });

  // duplicados e inválidos se descartan
  const dup = applyPlatformSelection({ channel: "LinkedIn" }, ["LinkedIn", "LinkedIn", "YouTube" as never]);
  assert.deepEqual(dup, { ok: true, patch: { channel: "LinkedIn", distributionPlatforms: [], platformsEdited: true } });
});

test("sacar Facebook de una pieza de Instagram queda así después de guardar (el servidor publica lo mismo que se ve)", () => {
  const before = { channel: "Instagram" as const };
  assert.deepEqual(contentTargets(before, yerba), ["Instagram", "Facebook"]);
  const sel = applyPlatformSelection(before, ["Instagram"]);
  assert.ok(sel.ok);
  if (sel.ok) assert.deepEqual(contentTargets({ ...before, ...sel.patch }, yerba), ["Instagram"]);
});

test("platformsChanged compara sin importar el orden", () => {
  assert.equal(platformsChanged({ channel: "Instagram" }, yerba, ["Facebook", "Instagram"]), false);
  assert.equal(platformsChanged({ channel: "Instagram" }, yerba, ["Instagram"]), true);
  assert.equal(platformsChanged({ channel: "LinkedIn" }, tsl, ["LinkedIn", "Instagram"]), true);
});

console.log(`\n${passed} pruebas OK`);
