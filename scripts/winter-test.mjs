import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const url = process.env.GAME_URL ?? "http://127.0.0.1:5173/";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "warn" || m.type() === "error") errors.push(m.text().slice(0, 160));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(850);
  await page.screenshot({ path: "/tmp/w-" + name + ".jpg", quality: 88 });
};
const size = (width, height) => page.setViewport({ width, height });
const click = async (a) => {
  await page.click('[data-do="' + a + '"]');
};
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 100)]);
});
page.on("requestfailed", (r) => console.log(r.url().slice(0, 100), r.failure()));
try {
  await page.evaluateOnNewDocument(() => {
    // Observe decoded music without reaching into game state.
    const start = AudioBufferSourceNode.prototype.start;
    window.tracks = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 60) {
        const samples = this.buffer.getChannelData(0);
        if (samples.some((s) => Math.abs(s) > 0.02) && this.context.state === "running")
          window.tracks.push(this.buffer.duration);
      }
      return start.apply(this, args);
    };
  });
  await size(...(process.env.SIZE || "1440x900").split("x").map(Number));
  await page.goto(url, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  if (await page.evaluate(() => document.querySelector("dialog")?.open)) {
    await click("close");
  }
  if (process.env.CAPTURE) {
    await shot("desk");
    await size(2560, 1080);
    await shot("wide");
    await size(390, 844);
    await shot("phone");
    await click("new");
    await shot("read");
    await size(1280, 720);
    await shot("intro");
    await click("next");
    await sleep(1300);
    await click("next");
    await shot("search");
    await size(390, 844);
    await shot("seek");
    assert.deepEqual(errors, []);
  } else {
    const fire = async (action) =>
      page.evaluate((a) => {
        const b = document.querySelector(
          (document.querySelector("dialog").open ? "dialog " : "main ") + '[data-do="' + a + '"]:enabled',
        );
        if (!b) throw Error(a + " unavailable " + document.body.innerText.slice(0, 160));
        b.click();
      }, action);
    const text = () => page.evaluate(() => document.body.innerText);
    const has = async (s) =>
      assert.ok((await text()).includes(s), s + " missing: " + (await text()).slice(0, 120));
    const actions = async (...a) => {
      for (const id of a) await fire(id);
    };
    await click("settings");
    await page.evaluate(() => {
      const b = document.querySelector("[data-id=speed]");
      b.value = 0;
      b.dispatchEvent(new Event("input", { bubbles: true }));
    });
    if (!process.env.MOTION) await fire("motion");
    await actions("close", "new");
    await has("没有手机");
    await actions("source");
    await has("卡拉");
    await actions("close", "menu", "slots", "write:1", "close");
    await actions("next");
    await has("没唱过卡拉 OK");
    await actions("next");
    await has("连自己都觉得罕见");
    await actions("next", "next", "next", "find:1", "next", "next");
    await has("1 / 3");
    await actions("menu", "slots", "load:1", "confirm");
    await has("没有手机");
    await page.keyboard.press("Space");
    await has("没唱过卡拉 OK");
    await page.keyboard.press("Space");
    await page.keyboard.press("Space");
    await has("窗外");
    await actions("history");
    await has("没有手机");
    await actions("close");
    const shots = new Set();
    const record = async (name) => {
      if (shots.has(name) || !process.env.SHOTS) return;
      await shot((process.env.SIZE || "") + name);
      shots.add(name);
    };
    let quiet = false,
      lost = false,
      done = false,
      readback = false;
    const seen = new Set();
    for (let i = 0; i < 1600; i++) {
      if (process.env.PHYSICAL) {
        await page.evaluate(() => {
          for (const b of document.querySelectorAll("main button:enabled")) {
            if (!b.offsetWidth || b.classList.contains("advance")) continue;
            const { left, top, width, height } = b.getBoundingClientRect();
            const hit = document.elementFromPoint(left + width / 2, top + height / 2);
            if (!b.contains(hit))
              throw Error(
                "Cannot tap " +
                  b.dataset.do +
                  " at " +
                  left +
                  "," +
                  top +
                  " behind " +
                  hit?.outerHTML.slice(0, 100),
              );
          }
          const p = document.querySelector(".dialogue");
          if (
            p &&
            p.getBoundingClientRect().top < document.querySelector("header").getBoundingClientRect().bottom
          )
            throw Error("Text overlap " + p.innerText);
        });
      }
      const { screen, opts, focus, body } = await page.evaluate(() => ({
        screen: document.querySelector(".location")?.innerText,
        opts: [...document.querySelectorAll("main button:enabled:not(.seen)")].map((b) => b.dataset.do),
        focus: document.activeElement.tagName,
        body: document.querySelector("main").innerText,
      }));
      assert.equal(focus, "BUTTON", body);
      if (screen && !seen.has(screen)) {
        seen.add(screen);
        console.log(screen.replaceAll("\n", " "));
      }
      if (body.includes("随手按下了 629")) readback = true;
      if (opts.includes("next")) {
        await fire("next");
        continue;
      }
      if (opts.includes("retry")) {
        if (!quiet) {
          assert.match(body, /无人接听/);
          quiet = true;
        } else {
          assert.match(body, /无人可救/);
          lost = true;
        }
        await fire("retry");
        continue;
      }
      if (opts.includes("home")) {
        assert.match(body, /TRUE END/);
        done = true;
        await record("end");
        break;
      }
      if (opts.some((s) => s.startsWith("find:"))) {
        await record("map" + screen.slice(-2));
        await fire(opts.find((s) => s.startsWith("find:")));
        continue;
      }
      if (opts.includes("choose:0")) {
        await record("choice");
        await fire(body.includes("解下来") && !lost ? "choose:1" : "choose:0");
        continue;
      }
      if (opts.includes("tone:1")) {
        await fire("tone:1");
        await record("tone");
        await fire("submit");
        continue;
      }
      if (opts.includes("answer")) {
        await record("ring");
        if (!quiet) await actions("refuse", "confirm");
        else await fire("answer");
        continue;
      }
      if (opts.includes("key:1")) {
        const lock = body.includes("柜");
        await actions("key:1", "key:1", "key:7", "submit");
        await has(lock ? "锁没有打开" : "尚未登记");
        if (lock) await actions("hint", "key:4", "key:4", "key:5", "submit");
        else {
          await fire("key:6");
          await page.reload({ waitUntil: "networkidle0" });
          await click("continue");
          await has("6··");
          await actions("key:2", "key:0", "erase", "key:9");
          await record("pad");
          await fire("submit");
        }
        continue;
      }
      if (opts.includes("less")) {
        await fire("submit");
        if (body.includes("校准")) {
          await has("早一小时");
          await fire("less");
          await record("time");
        } else {
          await has("再翻一翻");
          await actions("more", "more");
          await record("book");
        }
        await fire("submit");
        continue;
      }
      if (opts.includes("submit")) {
        await fire("submit");
        continue;
      }
      throw Error(body);
    }
    assert(quiet && lost && done && readback);
    await actions("home", "continue");
    await has("TRUE END");
    await fire("memories");
    await has("3 / 3");
    await has("5 / 5");
    await has("13 / 13");
    await actions("gallery", "image:boy", "close", "close", "music");
    for (const track of ["sky", "first", "late", "near", "tape"]) {
      await fire("track:" + track);
      await sleep(500);
    }
    const tracks = await page.evaluate(() => [...new Set(window.tracks)]);
    console.log("Non-silent music tracks started", tracks);
    assert.equal(tracks.length, 5);
    await actions("close", "chapters", "chapter:2", "confirm");
    await has("未知来电");
    assert.deepEqual(errors, []);
    console.log("All three endings, complete gallery, save and resume, chapter replay, and puzzles passed.");
  }
} finally {
  console.log(errors);
  await browser.close();
}
