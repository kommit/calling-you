import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const BASE = process.env.SMOKE_URL ?? "http://127.0.0.1:5173/prototype.html";
const shotPath = join(dirname(fileURLToPath(import.meta.url)), "..", "tmp-smoke.png");

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1100,900"],
});

const page = await browser.newPage();
page.setDefaultTimeout(120000);
await page.setViewport({ width: 1100, height: 900 });

const failures = [];
function check(cond, msg) {
  if (!cond) failures.push(msg);
  else console.log("ok:", msg);
}

async function ui() {
  return page.evaluate(() => ({
    vn: !document.querySelector("#vn-layer")?.hidden,
    choices: !document.querySelector("#vn-choices")?.hidden,
    ending: !document.querySelector("#ending-layer")?.hidden,
    endingTitle: document.querySelector("#ending-title")?.textContent ?? "",
    line: document.querySelector("#vn-line")?.textContent ?? "",
    objective: document.querySelector("#hud-objective")?.textContent ?? "",
    scene: document.querySelector("#hud-scene")?.textContent ?? "",
    choiceLabels: [...document.querySelectorAll("#vn-choices button")].map((b) => b.textContent ?? ""),
  }));
}

async function advanceUntilChoiceOrIdle() {
  for (let i = 0; i < 250; i++) {
    const s = await ui();
    if (s.ending || s.choices || !s.vn) return s;
    await page.click("#vn-layer");
    await new Promise((r) => setTimeout(r, 40));
  }
  return ui();
}

async function interact(id) {
  await page.evaluate((hotspotId) => {
    const g = window.__game;
    const spot = g.play.spots.find((x) => x.data.id === hotspotId || x.slot === hotspotId);
    if (!spot) throw new Error(`missing hotspot ${hotspotId} in ${g.state.scene}`);
    if (!spot.active) throw new Error(`hotspot ${hotspotId} is dimmed in ${g.state.scene}`);
    g.play.player.setPosition(spot.sprite.x, spot.sprite.y);
    g.tryInteract(hotspotId);
  }, id);
  await new Promise((r) => setTimeout(r, 80));
}

async function pick(contains) {
  await page.waitForFunction((text) => {
    const box = document.querySelector("#vn-choices");
    if (box?.hidden) return false;
    return [...box.querySelectorAll("button")].some((b) => (b.textContent ?? "").includes(text));
  }, {}, contains);
  await page.evaluate((text) => {
    const btn = [...document.querySelectorAll("#vn-choices button")].find((b) =>
      (b.textContent ?? "").includes(text),
    );
    btn?.click();
  }, contains);
}

async function interactAndPlay(id, picks = []) {
  await interact(id);
  const remaining = [...picks];
  for (let n = 0; n < 40; n++) {
    const s = await advanceUntilChoiceOrIdle();
    if (s.ending) return s;
    if (s.choices) {
      const want = remaining.shift();
      if (!want) throw new Error(`unexpected choice on ${id}: ${s.choiceLabels.join(" | ")}`);
      await pick(want);
      continue;
    }
    return s;
  }
  throw new Error(`interactAndPlay stalled on ${id}`);
}

async function sequence(ids) {
  for (const id of ids) {
    await interact(id);
    const s = await advanceUntilChoiceOrIdle();
    if (s.ending) return s;
  }
  return ui();
}

async function playerPos() {
  return page.evaluate(() => ({
    x: window.__game.play.player.x,
    y: window.__game.play.player.y,
  }));
}

async function hotspotPos(id) {
  return page.evaluate((hotspotId) => {
    const spot = window.__game.play.spots.find((x) => x.data.id === hotspotId || x.slot === hotspotId);
    if (!spot) throw new Error(`missing hotspot ${hotspotId}`);
    return { x: spot.sprite.x, y: spot.sprite.y };
  }, id);
}

async function listedSpots() {
  return page.evaluate(() =>
    window.__game.play.spots.map((s) => ({
      id: s.data.id,
      slot: s.slot,
      active: s.active,
      label: s.data.label,
    })),
  );
}

try {
  await page.goto(BASE, { waitUntil: "networkidle0" });
  const title = await page.$eval("h1", (el) => el.textContent);
  check(title?.includes("只有你听到"), `title is ${title}`);

  await page.click("#btn-new");
  await page.waitForSelector("#game-root canvas");
  await page.waitForSelector("#vn-layer:not([hidden])");
  let s = await ui();
  check(s.line.includes("没有手机"), `opening line: ${s.line.slice(0, 24)}`);
  await page.click("#btn-source");
  await page.waitForSelector("#source-panel:not([hidden])");
  const excerpt = await page.$eval("#source-body", (el) => el.textContent ?? "");
  check(excerpt.includes("卡拉O.K.") || excerpt.includes("手机"), `原文 panel: ${excerpt.slice(0, 20)}`);
  await page.click("#btn-source-close");
  s = await advanceUntilChoiceOrIdle();
  check(!s.vn, "classroom entry can be dismissed");

  const classroomSpots = await listedSpots();
  check(classroomSpots.length >= 3, `classroom layout has ${classroomSpots.length} objects`);
  check(
    classroomSpots.some((sp) => (sp.id === "to_library" || sp.slot === "to_library") && !sp.active),
    "library exit is visible but dimmed before circle",
  );
  check(
    classroomSpots.some((sp) => sp.id === "desk" && sp.active),
    "desk is interactable in classroom",
  );

  const spawn = await playerPos();
  await interact("desk");
  await advanceUntilChoiceOrIdle();
  const afterDesk = await playerPos();
  const desk = await hotspotPos("desk");
  check(Math.hypot(afterDesk.x - desk.x, afterDesk.y - desk.y) < 50, "stay at hotspot after text");
  check(Math.hypot(afterDesk.x - spawn.x, afterDesk.y - spawn.y) > 40, "do not snap back to spawn");

  await page.evaluate(() => {
    window.__game.play.handlePointer(610, 410);
  });
  await page.waitForFunction(() => {
    const p = window.__game.play.player;
    return Math.hypot(p.x - 610, p.y - 410) < 24;
  });
  const walked = await playerPos();
  check(Math.hypot(walked.x - 610, walked.y - 410) < 24, "click-to-move reaches pointer");

  await page.evaluate(() => {
    const g = window.__game;
    const spot = g.play.spots.find((x) => x.data.id === "circle" || x.slot === "circle");
    if (!spot) throw new Error("no circle");
    g.play.player.setPosition(spot.sprite.x, spot.sprite.y);
    g.play.handlePointer(spot.sprite.x, spot.sprite.y);
  });
  await page.waitForSelector("#vn-layer:not([hidden])");
  s = await ui();
  check(s.line.length > 0, "click in range starts interact");
  await advanceUntilChoiceOrIdle();

  s = await sequence(["to_library", "heater", "to_room", "imagine", "bed_night", "bed_morning", "door", "clock", "to_bus"]);
  check(s.objective.includes("铃声") || s.objective.includes("巴士") || !s.ending, `reached bus: ${s.scene} / ${s.objective}`);

  const busSpots = await listedSpots();
  check(
    busSpots.some((sp) => (sp.id === "bag" || sp.slot === "bag") && !sp.active),
    "bag is visible but dimmed before other phone",
  );
  check(
    busSpots.some((sp) => (sp.id === "boy" || sp.slot === "boy") && sp.active),
    "boy is interactable on the bus",
  );
  check(busSpots.length >= 5, `bus layout stays complete: ${busSpots.length} objects`);

  await interact("boy");
  s = await advanceUntilChoiceOrIdle();

  await interact("bag");
  s = await advanceUntilChoiceOrIdle();
  check(s.choices, `first call choices: ${s.choiceLabels.join(" | ")}`);
  await pick("接听");
  s = await advanceUntilChoiceOrIdle();

  await interact("get_off");
  s = await advanceUntilChoiceOrIdle();
  if (s.choices) await pick("接听");
  s = await advanceUntilChoiceOrIdle();
  if (s.choices) await pick("先挂电话");
  s = await advanceUntilChoiceOrIdle();

  s = await sequence(["kotatsu", "dial", "wait", "to_store"]);
  s = await interactAndPlay("magazine", ["让他先查"]);
  s = await interactAndPlay("decide_meet", ["好。我去机场接你。"]);
  s = await interactAndPlay("landline");
  s = await interactAndPlay("call_yumi");
  s = await interactAndPlay("to_airport");
  s = await interactAndPlay("plane_call", ["大脑相通"]);
  s = await interactAndPlay("arrive");
  s = await interactAndPlay("sidewalk");
  s = await interactAndPlay("sofa", ["求他不要出机场", "拿大包包、穿淡紫色外套"]);
  s = await interactAndPlay("cabinet");
  s = await interactAndPlay("last_yumi");
  s = await interactAndPlay("years_later");
  s = await interactAndPlay("answer_past");
  check(s.ending && s.endingTitle.includes("Calling You"), `true ending: ${s.endingTitle}`);

  await page.click("#btn-ending-restart");
  await page.waitForSelector("#vn-layer:not([hidden])");
  await advanceUntilChoiceOrIdle();
  await page.evaluate(() => {
    const g = window.__game;
    g.state.scene = "bus";
    g.state.flags = { "entered:bus": true, heard_other_phone: true };
    g.state.objective = "……又有铃声？";
    g.ui.hideVn();
    g.play.rebuild();
  });
  await interact("bag");
  s = await advanceUntilChoiceOrIdle();
  await pick("永远不要管");
  s = await advanceUntilChoiceOrIdle();
  check(s.ending && s.endingTitle.includes("无人接听"), `bad ending: ${s.endingTitle}`);
} catch (err) {
  failures.push(String(err));
  await page.screenshot({ path: shotPath, fullPage: true }).catch(() => {});
}

await browser.close();
if (failures.length) {
  console.error("smoke failed:");
  for (const f of failures) console.error(" -", f);
  process.exit(1);
}
console.log("smoke ok");
