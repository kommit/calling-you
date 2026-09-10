import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ajv = new Ajv({ allErrors: true, strict: false });

function loadJson(rel) {
  return JSON.parse(readFileSync(join(root, rel), "utf8"));
}

const bibleSchema = loadJson("pipeline/schemas/story-bible.schema.json");
const irSchema = loadJson("pipeline/schemas/game-ir.schema.json");
const bible = loadJson("content/bible/story-bible.json");
const ir = loadJson("content/game/ch12.json");

const errors = [];

function fail(msg) {
  errors.push(msg);
}

const validateBible = ajv.compile(bibleSchema);
const validateIr = ajv.compile(irSchema);

if (!validateBible(bible)) {
  for (const err of validateBible.errors ?? []) {
    fail(`bible schema: ${err.instancePath || "/"} ${err.message}`);
  }
}

if (!validateIr(ir)) {
  for (const err of validateIr.errors ?? []) {
    fail(`game IR schema: ${err.instancePath || "/"} ${err.message}`);
  }
}

const characters = new Map(bible.characters.map((c) => [c.id, c]));
const locations = new Map(bible.locations.map((c) => [c.id, c]));
const excerpts = new Map(bible.source_excerpts.map((e) => [e.id, e]));
const allowedSpeakers = new Set(["narrator", "system", ...characters.keys()]);

if (!characters.has(bible.player)) {
  fail(`bible.player "${bible.player}" is not a character`);
}
if (ir.player !== bible.player) {
  fail(`IR player "${ir.player}" != bible.player "${bible.player}"`);
}
if (!ir.scenes[ir.start]) {
  fail(`IR start scene "${ir.start}" does not exist`);
}

const yumi = characters.get("yumi");
if (!yumi?.spoiler) {
  fail("character yumi must be marked spoiler in the bible");
}

function walkEvents(events, path) {
  if (!Array.isArray(events)) return;
  for (const [i, ev] of events.entries()) {
    const here = `${path}[${i}]`;
    if (ev.speaker && !allowedSpeakers.has(ev.speaker)) {
      fail(`${here} unknown speaker "${ev.speaker}"`);
    }
    if (ev.from && !allowedSpeakers.has(ev.from)) {
      fail(`${here} unknown phone from "${ev.from}"`);
    }
    if (ev.source_id && !excerpts.has(ev.source_id)) {
      fail(`${here} missing source_id "${ev.source_id}"`);
    }
    if (ev.type === "goto" && !ir.scenes[ev.scene]) {
      fail(`${here} goto missing scene "${ev.scene}"`);
    }
    if (ev.type === "ending" && !ir.endings[ev.id]) {
      fail(`${here} missing ending "${ev.id}"`);
    }
    if (ev.type === "choice") {
      for (const [j, opt] of (ev.options ?? []).entries()) {
        walkEvents(opt.events, `${here}.options[${j}].events`);
      }
    }
  }
}

for (const [id, scene] of Object.entries(ir.scenes)) {
  if (scene.id !== id) fail(`scene key "${id}" != scene.id "${scene.id}"`);
  if (!locations.has(scene.location)) {
    fail(`scene ${id} location "${scene.location}" not in bible`);
  }
  walkEvents(scene.entry, `scenes.${id}.entry`);
  const layout = ir.layouts?.[scene.location];
  if (ir.layouts && !layout) {
    fail(`scene ${id} location "${scene.location}" has no layouts entry`);
  }
  for (const spot of scene.hotspots ?? []) {
    walkEvents(spot.events, `scenes.${id}.hotspots.${spot.id}.events`);
    if (spot.to && !ir.scenes[spot.to]) {
      fail(`scene ${id} hotspot ${spot.id} to missing scene "${spot.to}"`);
    }
    if (layout) {
      const slot = spot.slot ?? spot.id;
      if (!layout.objects.some((obj) => obj.id === slot)) {
        fail(`scene ${id} hotspot ${spot.id} slot "${slot}" not in layouts.${scene.location}`);
      }
    }
  }
}

if (ir.layouts) {
  for (const [locId, layout] of Object.entries(ir.layouts)) {
    const ids = (layout.objects ?? []).map((o) => o.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) fail(`layouts.${locId} duplicate object "${dup}"`);
  }
}

const leakedScenes = Object.entries(ir.scenes)
  .filter(([id]) => id !== "future_kitchen")
  .map(([, scene]) => scene);
if (JSON.stringify(leakedScenes).includes("未来的凉子") || JSON.stringify(leakedScenes).includes("未来的自己")) {
  fail("playable IR spoils that Yumi is future Ryoko before the finale");
}

const reachableEndings = new Set();
const seenScenes = new Set();

function traceEvents(events) {
  if (!Array.isArray(events)) return;
  for (const ev of events) {
    if (ev.type === "ending") reachableEndings.add(ev.id);
    if (ev.type === "goto") traceScene(ev.scene);
    if (ev.type === "choice") {
      for (const opt of ev.options ?? []) traceEvents(opt.events);
    }
  }
}

function traceScene(id) {
  if (!id || seenScenes.has(id) || !ir.scenes[id]) return;
  seenScenes.add(id);
  const scene = ir.scenes[id];
  traceEvents(scene.entry);
  for (const spot of scene.hotspots ?? []) {
    traceEvents(spot.events);
    if (spot.to) traceScene(spot.to);
  }
}

traceScene(ir.start);
if (!reachableEndings.has("refuse_call")) fail("refuse_call ending is not reachable");
if (!reachableEndings.has("ryoko_dies")) fail("ryoko_dies ending is not reachable");
if (!reachableEndings.has("true_end")) fail("true_end ending is not reachable");

if (errors.length) {
  console.error(`validate failed (${errors.length}):`);
  for (const e of errors) console.error(" -", e);
  process.exit(1);
}

console.log("validate ok");
console.log(`  bible: ${bible.characters.length} characters, ${bible.locations.length} locations, ${bible.source_excerpts.length} excerpts`);
console.log(`  ir: ${Object.keys(ir.scenes).length} scenes, ${Object.keys(ir.endings).length} endings, start=${ir.start}`);
console.log(`  reachable: scenes=${[...seenScenes].join(",")} endings=${[...reachableEndings].join(",")}`);
