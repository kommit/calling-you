import "./style.css";
import novel from "../../novels/calling-you.txt?raw";
import scenes, { chapters, art, cues, type Cue, type Art } from "./story";
import * as sound from "./sound";
import { showArt, animate } from "./visual";
import { endings, fresh, save, snapshot, persist, substitute, type Run, type Ending } from "./state";
import { btn, tool, number, heading, title, finale, hud, dialogue, interaction, speakerRole } from "./view";
import { icon } from "./icons";

const root = document.querySelector<HTMLElement>("#app")!;
const modal = document.querySelector("dialog")!;
const toast = document.querySelector<HTMLElement>("#toast")!;
let run = fresh(),
  home = true,
  auto = false,
  autoTimer = 0,
  toastTimer = 0,
  typing = 0;
let previousFrame = "",
  line = "",
  chunks: string[] = [],
  chunkIndex = 0,
  modalName = "",
  pending = () => {},
  review: Cue | undefined,
  warned = false;
const scene = () => scenes[run.scene];
const event = () => scene().events[run.step];
const music = () => (home ? "first" : run.ending === "true" ? "tape" : run.ending ? "late" : scene().music);
const html = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const lineText = () => {
  const e = event();
  return run.queue[0] ?? (e.kind === "line" ? substitute(e.text, run) : "");
};
function notify(message: string) {
  toast.textContent = message;
  toast.classList.add("up");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("up"), 3000);
}
function store() {
  if (!persist() && !warned) {
    warned = true;
    notify("无法写入本机存储，进度仅在本页有效");
  }
}
function apply() {
  sound.mix(save.music, save.sfx, save.muted);
  animate(save.motion);
  document.documentElement.style.setProperty("--font", String(save.font / 100));
}
function checkpoint() {
  if (home) return;
  if (!save.chapters[scene().chapter]) save.chapters[scene().chapter] = structuredClone(run);
  if (!save.images.includes(scene().art)) save.images.push(scene().art);
  save.resume = snapshot(run);
  store();
}
function close() {
  if (modalName === "notice") {
    save.noticed = true;
    store();
  }
  modal.close();
  modalName = "";
  if (review) {
    review = undefined;
    void sound.score(music());
  }
  if (!home && !run.ending && !lineText()) {
    if (event().kind === "ring") sound.ring(run.tone);
    else if (event().kind === "tone") sound.duck(true);
  }
  schedule();
}
function show(name: string, label: string, content: string) {
  sound.stopRing();
  sound.duck(false);
  clearTimeout(autoTimer);
  modalName = name;
  modal.innerHTML = `<div class="bar"><h2>${label}</h2>${tool("close", "close", "关闭")}</div><div class="scroll">${content}</div>`;
  if (!modal.open) modal.showModal();
  focusFirst(modal);
}
function back() {
  if (!modal.open) {
    if (!home && !run.ending) panel("menu");
    return;
  }
  if (modalName === "image") panel("gallery");
  else if (["gallery", "music", "chapters"].includes(modalName)) panel("memories");
  else close();
}
function confirmAction(message: string, go: () => void) {
  pending = go;
  show(
    "confirm",
    "确认",
    `<p>${message}</p><div class="pair">${btn("close", "取消", "option")}${btn("confirm", "确定", "solid")}</div>`,
  );
}
function settings() {
  const range = (id: "music" | "sfx" | "font" | "speed", label: string, min = 0, max = 100, step = 1) => {
    const v = save[id] * (id === "music" || id === "sfx" ? 100 : 1);
    return `<label>${label}<input type="range" data-id="${id}" value="${v}" min="${min}" max="${max}" step="${step}"><output>${v}${id === "speed" ? "" : "%"}</output></label>`;
  };
  return (
    range("music", "音乐音量") +
    range("sfx", "音效音量") +
    range("font", "对白字号", 85, 160, 5) +
    range("speed", "出字间隔", 0, 80, 4) +
    '<p class="note">出字间隔以毫秒计，设为 0 可整句显示。</p>' +
    btn("motion", "画面动态　" + (save.motion ? "开" : "关"), "option") +
    btn("sound", "全部声音　" + (save.muted ? "关" : "开"), "option") +
    btn("credits", "操作与制作", "option")
  );
}
function panel(name: string) {
  const row = (id: string, k: string, text: string) => btn(id, icon(k) + text, "option");
  switch (name) {
    case "menu":
      return show(
        name,
        "暂停",
        row("close", "play", "返回游戏") +
          row("slots", "save", "存档与读档") +
          row("memories", "book", "回忆手册") +
          row("settings", "sliders", "游戏设置") +
          (document.fullscreenEnabled ? row("full", "full", "切换全屏") : "") +
          btn("home", "返回标题", "option"),
      );
    case "settings":
      return show(name, "游戏设置", settings());
    case "notice":
      return show(
        name,
        "声明与须知",
        `<p>本项目为个人非营利性技术研究与学习交流作品，仅限个人研究与学习使用，严禁用于任何商业用途。</p>
      <p>原作小说《只有你听到》（Calling You）之剧情、角色及原作内容著作权均归原作者<strong>乙一</strong>及相关版权方所有。</p>
      <p class="note">本互动小说在原作基础上改编，部分对话、交互桥段、录音内容与分支结局为游戏改编原创；插画、配乐、音色（FluidR3 GM）与字体（思源宋体）仅用于本项目演示与学习。</p>
      <p class="note">内容提示：故事包含交通事故与离别情节。</p>` + btn("close", "我已了解", "solid"),
      );
    case "credits":
      return show(
        name,
        "操作与制作",
        `<p>点击画面、空格或回车推进。再次按下可显示整句。用方向键选择，Esc 返回。数字键可拨号和开锁。</p>
      <p>每次推进都会自动保存。暂停菜单中可以另存三份进度。存档留在当前浏览器。</p>
      <p>原作　乙一《只有你听到》<br>插画　ImageGen<br>原创配乐　钢琴、弦乐与八音盒<br>音色　FluidR3 GM　·　字体　思源宋体</p>
      <p class="note">个人游戏改编。包含交通事故与离别情节。部分对话、录音内容和两个支线结局为游戏原创。</p>`,
      );
    case "history": {
      const entries = [...run.history, lineText().replaceAll("\n", "")].filter(Boolean);
      let revealed = false;
      const items = entries
        .map((t) => {
          if (t.startsWith("› ")) {
            if (t.includes("我叫由美")) revealed = true;
            return '<p class="log-entry" data-role="choice">' + html(t) + "</p>";
          }
          const hasSpeaker = t.includes("｜");
          const [speaker, body] = hasSpeaker ? t.split("｜") : ["凉子 · 独白", t];
          const role = speakerRole(t, speaker, revealed);
          if (!hasSpeaker) return `<p class="log-entry" data-role="${role}">${html(body)}</p>`;
          const spoken = !(speaker === "女声" && body.includes("尚未有用户登记"));
          const quote = spoken
            ? "「" + body.replaceAll("「", "『").replaceAll("」", "』") + "」"
            : body;
          return `<p class="log-entry" data-role="${role}"><span class="log-speaker">${html(speaker)}</span>${html(quote)}</p>`;
        })
        .join("");
      show(name, "对白回顾", items);
      const pane = modal.querySelector(".scroll")!;
      pane.scrollTop = pane.scrollHeight;
      return;
    }
    case "source": {
      const [start, end] = scene().source;
      return show(
        name,
        "原文 · " + scene().loc,
        novel
          .split("\n")
          .slice(start - 1, end)
          .map((s) => "<p>" + html(s.trim()) + "</p>")
          .join(""),
      );
    }
    case "slots":
      return show(
        name,
        "存档与读档",
        [1, 2, 3]
          .map((n) => {
            const s = save.slots[n],
              loc = s && scenes[s.run.scene];
            return (
              '<div class="slot"><small>' +
              number(n) +
              "</small><span>" +
              (s ? heading(loc.chapter) + "<br>" + loc.loc + "　" + s.date : "空存档") +
              "</span>" +
              btn("write:" + n, "保存", "mini") +
              btn("load:" + n, "读取", "mini", !s) +
              "</div>"
            );
          })
          .join(""),
      );
    case "memories":
      return show(
        name,
        "回忆手册",
        row("chapters", "book", "章节回顾　" + Object.keys(save.chapters).length + " / 5") +
          row("gallery", "image", "场景画廊　" + save.images.length + " / 13") +
          row("music", "disc", "音乐鉴赏") +
          "<h3>结局　" +
          save.ends.length +
          " / 3</h3>" +
          (Object.keys(endings) as Ending[])
            .map(
              (id) =>
                '<p class="record">' +
                (save.ends.includes(id) ? icon("check") + endings[id][0] : icon("lock") + "尚未抵达") +
                "</p>",
            )
            .join(""),
      );
    case "chapters":
      return show(
        name,
        "章节回顾",
        chapters
          .map((t, i) =>
            btn(
              "chapter:" + (i + 1),
              number(i + 1) + "　" + (save.chapters[i + 1] ? t : "未解锁"),
              "option",
              !save.chapters[i + 1],
            ),
          )
          .join(""),
      );
    case "gallery":
      return show(
        name,
        "场景画廊",
        '<div class="gallery">' +
          (Object.keys(art) as Art[])
            .map((k) =>
              save.images.includes(k)
                ? btn(
                    "image:" + k,
                    '<img src="' + sound.url(k + ".webp") + '" alt="' + art[k] + '">' + art[k],
                  )
                : "<span>" + icon("lock") + "</span>",
            )
            .join("") +
          "</div>",
      );
    case "music":
      return show(
        name,
        "音乐鉴赏",
        (Object.keys(cues) as Cue[])
          .filter((k) => k !== "silent")
          .map((k) => row("track:" + k, review === k ? "pause" : "play", cues[k]))
          .join(""),
      );
  }
}
function focusFirst(node: HTMLElement) {
  node.querySelector<HTMLButtonElement>(".current:not(:disabled),.advance")?.focus({ preventScroll: true });
  if (!node.contains(document.activeElement) || node === document.activeElement)
    node.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
}
function schedule() {
  clearTimeout(autoTimer);
  if (auto && !typing && !modal.open && line && !home && !run.ending) {
    autoTimer = window.setTimeout(next, Math.max(1500, 850 + line.length * 100));
  }
}
function scrollText() {
  const box = root.querySelector<HTMLElement>(".dialogue p");
  if (box) box.scrollTop = box.scrollHeight;
}
function reveal() {
  clearInterval(typing);
  typing = 0;
  const target = document.querySelector("#line");
  if (target) target.textContent = line;
  scrollText();
  schedule();
}
function splitLines(body: string) {
  if (body.includes("\n"))
    return body
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  const raw: string[] = [];
  let buf = "",
    quote = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    buf += ch;
    if (ch === "「" || ch === "“") quote++;
    else if ((ch === "」" || ch === "”") && quote > 0) quote--;
    if (quote === 0 && "。！？".includes(ch)) {
      while (i + 1 < body.length && "。！？」”".includes(body[i + 1])) buf += body[++i];
      raw.push(buf.trim());
      buf = "";
    }
  }
  if (buf.trim()) raw.push(buf.trim());
  const merged: string[] = [];
  for (const part of raw) {
    if (merged.length && merged[merged.length - 1].length <= 4) merged[merged.length - 1] += part;
    else merged.push(part);
  }
  return merged.length ? merged : [body];
}
function startChunk(index: number) {
  clearInterval(typing);
  typing = 0;
  clearTimeout(autoTimer);
  chunkIndex = index;
  line = chunks[index] || "";
  const prev = root.querySelector("#lines");
  const el = root.querySelector("#line");
  if (!el) return;
  if (prev) {
    prev.innerHTML = "";
    for (const done of chunks.slice(0, index)) {
      const span = document.createElement("span");
      span.className = "done-line";
      span.textContent = done;
      prev.append(span);
    }
  }
  el.textContent = "";
  scrollText();
  if (!save.speed) {
    reveal();
    return;
  }
  let i = 0;
  typing = window.setInterval(() => {
    el.textContent = line.slice(0, ++i);
    scrollText();
    if (i >= line.length) reveal();
  }, save.speed);
}
function drawText() {
  const t = lineText();
  root.insertAdjacentHTML("beforeend", dialogue(t, auto, scene().art === "kitchen"));
  const spoken = t.includes("｜") && !(t.startsWith("女声｜") && t.includes("尚未有用户登记"));
  chunks = splitLines(t.split("｜").pop()!);
  if (spoken) chunks = chunks.map((s) => "「" + s.replaceAll("「", "『").replaceAll("」", "』") + "」");
  startChunk(0);
}
function render() {
  const frame = home ? "home" : run.scene + "-" + run.step + "-" + run.queue.length;
  root.classList.toggle("changing", frame === previousFrame);
  previousFrame = frame;
  clearInterval(typing);
  typing = 0;
  line = "";
  chunks = [];
  chunkIndex = 0;
  clearTimeout(autoTimer);
  sound.stopRing();
  document.body.classList.toggle("home", home);
  document.body.classList.toggle("ending", !!run.ending && !home);
  showArt(home ? "cover" : scene().art);
  void sound.score(music());
  if (home) {
    sound.duck(false);
    root.innerHTML = title();
    focusFirst(root);
    return;
  }
  const e = event();
  if (!lineText() && !run.ending) {
    if (e.kind === "finish") return end("true");
    if (e.kind === "fate") {
      if (!run.flags.charm && run.flags.lie) return end("lost");
      return step();
    }
  }
  checkpoint();
  if (run.ending) {
    sound.duck(false);
    root.innerHTML = finale(run);
    focusFirst(root);
    return;
  }
  root.innerHTML = hud(run);
  if (lineText()) {
    sound.duck(false);
    drawText();
    if (!run.queue.length && e.kind === "line" && e.effect) {
      sound.effect(e.effect);
      if (e.effect === "crash" && save.motion)
        root.animate([{ background: "#040b1d" }, { background: "transparent" }], 1300);
    }
  } else {
    auto = false;
    root.insertAdjacentHTML("beforeend", interaction(e, run));
    if (e.kind === "ring") sound.ring(run.tone);
    else sound.duck(e.kind === "tone");
  }
  if (line) focusFirst(root);
  else if (e.kind === "ring")
    root.querySelector<HTMLButtonElement>("[data-do=answer]")?.focus({ preventScroll: true });
  else
    root
      .querySelector<HTMLButtonElement>(".card button,.hot:not(.seen),.task button")
      ?.focus({ preventScroll: true });
}
function start(state: Run) {
  close();
  home = false;
  auto = false;
  run = structuredClone(state);
  render();
}
function step() {
  toast.classList.remove("up");
  run.puzzle = "";
  run.found = [];
  if (++run.step >= scene().events.length) {
    run.step = 0;
    run.scene++;
  }
  render();
}
function next() {
  if (home || run.ending || modal.open || !line) return;
  if (typing) {
    reveal();
    return;
  }
  if (chunkIndex + 1 < chunks.length) {
    sound.effect("page");
    startChunk(chunkIndex + 1);
    return;
  }
  run.history.push(lineText().replaceAll("\n", ""));
  sound.effect("page");
  if (run.queue.length) {
    run.queue.shift();
    render();
  } else step();
}
function end(id: Ending) {
  run.ending = id;
  if (!save.ends.includes(id)) save.ends.push(id);
  render();
}
function puzzle(id: string, value: string) {
  const e = event();
  const n = Number(value);
  if (id === "choose" && e.kind === "choice") {
    const [text, reply, flag] = e.options[n];
    run.history.push("› " + text);
    if (flag) run.flags[flag] = true;
    run.queue = [...reply];
    step();
  }
  if ((id === "find" || id === "inspect") && e.kind === "explore") {
    if (!run.found.includes(n)) run.found.push(n);
    run.queue = [e.points[n][3]];
    render();
  }
  if (id === "refuse") return confirmAction("真的要让这部手机永远沉默下去吗？", () => end("quiet"));
  if (id === "answer") return step();
  if (id === "tone") {
    run.tone = n;
    render();
    sound.preview(n);
  }
  if (id === "hint" && e.kind === "lock") return notify("他在车站说了两遍。四、四、五。");
  if (["key", "erase", "hint", "more", "less"].includes(id)) {
    if (id === "key") {
      if (run.puzzle.length < 3) run.puzzle += n;
      sound.key(n);
    } else if (id === "more" || id === "less") {
      const clock = e.kind === "time",
        len = clock ? 5 : 4;
      run.puzzle = String(
        ((run.puzzle ? +run.puzzle : clock ? 2 : 0) + len + (id === "more" ? 1 : -1)) % len,
      );
    } else run.puzzle = id === "hint" ? "" : run.puzzle.slice(0, -1);
    render();
  }
  if (id !== "submit") return;
  if (e.kind === "dial" || e.kind === "lock") {
    if (run.puzzle.length !== 3) return notify("请输入完整的三位数字");
    if ((e.kind === "lock" && run.puzzle !== "445") || (e.kind === "dial" && run.puzzle === "117")) {
      notify(e.kind === "lock" ? "锁没有打开。再想想那三个数字。" : "这个号码尚未登记。换三个数字试试。");
      run.puzzle = "";
      render();
      sound.effect("beep");
      return;
    }
    if (e.kind === "dial") run.digits = run.puzzle;
  }
  if (e.kind === "time" && run.puzzle !== "1") return notify("他那边是 19:00，比我早一小时。");
  if (e.kind === "book" && run.puzzle !== "2") return notify("再翻一翻，找第 149 页。");
  if (e.kind === "play") sound.effect("tape");
  step();
}
function invoke(action: string) {
  const [id, v] = action.split(":");
  const k = +v;
  sound.unlock();
  if (!review && id !== "track") void sound.score(music());
  if (id !== "next" && id !== "key")
    sound.effect(["submit", "answer", "new", "continue", "confirm"].includes(id) ? "connect" : "tick");
  if (
    [
      "notice",
      "credits",
      "memories",
      "settings",
      "gallery",
      "chapters",
      "history",
      "source",
      "music",
      "menu",
      "slots",
    ].includes(id)
  )
    return panel(id);
  switch (id) {
    case "home":
      close();
      home = true;
      auto = false;
      return render();
    case "new":
      return save.resume && !save.resume.run.ending
        ? confirmAction("从头开始将更新自动存档，手动存档与回忆手册会保留。", () => start(fresh()))
        : start(fresh());
    case "continue":
      return start(save.resume!.run);
    case "retry": {
      const copy = structuredClone(run);
      const quiet = run.ending === "quiet";
      copy.ending = undefined;
      copy.scene = scenes.findIndex((s) => s.id === (quiet ? "firstCall" : "charm"));
      copy.step = 0;
      if (!quiet) {
        delete copy.flags.charm;
        delete copy.flags.lie;
        delete copy.flags.thanks;
        const index = copy.history.findIndex((t) => t.startsWith("› 解下来"));
        if (index !== -1) copy.history.length = index;
      }
      return start(copy);
    }
    case "confirm":
      close();
      return pending();
    case "close":
      return back();
    case "next":
      return next();
    case "auto":
      auto = !auto;
      root.querySelector("[data-do=auto]")!.innerHTML =
        icon(auto ? "pause" : "play") + (auto ? "停止" : "自动");
      return schedule();
    case "full":
      return void (
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      ).catch(() => notify("此浏览器暂不支持全屏"));
    case "sound":
    case "motion":
      if (id === "sound") save.muted = !save.muted;
      else save.motion = !save.motion;
      apply();
      store();
      if (modal.open) panel("settings");
      root.querySelector("[data-do=sound]")?.replaceWith(soundButton());
      return;
    case "write": {
      const write = () => {
        save.slots[k] = snapshot(run);
        store();
        panel("slots");
      };
      return save.slots[k] ? confirmAction("覆盖这份手动存档吗？", write) : write();
    }
    case "load":
    case "chapter":
      return confirmAction("从这里继续会更新自动存档。确定继续吗？", () =>
        start(id === "load" ? save.slots[k].run : save.chapters[k]),
      );
    case "image":
      return show(
        "image",
        art[v as Art],
        '<img class="large" alt="场景插画" src="' + sound.url(v + ".webp") + '">',
      );
    case "track":
      review = review === v ? "silent" : (v as Cue);
      if (save.muted) {
        save.muted = false;
        apply();
        store();
        root.querySelector("[data-do=sound]")?.replaceWith(soundButton());
      }
      void sound.score(review);
      return panel("music");
    default: {
      const focused = document.activeElement?.getAttribute("data-do");
      puzzle(id, v);
      if (focused === action && ["key", "less", "more", "tone", "erase"].includes(id)) {
        root.querySelector<HTMLButtonElement>('[data-do="' + action + '"]')?.focus({ preventScroll: true });
      }
    }
  }
}
function soundButton() {
  const t = document.createElement("template");
  t.innerHTML = tool("sound", save.muted ? "mute" : "sound", save.muted ? "开启声音" : "静音");
  return t.content.firstElementChild!;
}
document.addEventListener("fullscreenchange", () => {
  const b = root.querySelector("[data-do=full]");
  if (b) b.innerHTML = icon(document.fullscreenElement ? "reduce" : "full");
});
document.addEventListener("pointerdown", () => document.body.classList.remove("keys-on"));
document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-do]");
  if (el) invoke(el.dataset.do!);
});
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  back();
});
modal.addEventListener("input", (e) => {
  const input = e.target as HTMLInputElement;
  const id = input.dataset.id as "music" | "sfx" | "font" | "speed";
  save[id] = +input.value / (id === "music" || id === "sfx" ? 100 : 1);
  input.nextElementSibling!.textContent = input.value + (id === "speed" ? "" : "%");
  apply();
  store();
  if (id === "sfx") sound.effect("tick");
});
function navigate(key: string) {
  const scope = modal.open ? modal : root;
  const list = Array.from(scope.querySelectorAll<HTMLElement>("button:enabled,input")).filter(
    (b) => b.offsetWidth,
  );
  let i = list.indexOf(document.activeElement as HTMLElement);
  if (key === "Enter") return list[i]?.click();
  if (list[i] instanceof HTMLInputElement && ["ArrowLeft", "ArrowRight"].includes(key)) {
    const input = list[i] as HTMLInputElement;
    if (key === "ArrowLeft") input.stepDown();
    else input.stepUp();
    return input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const jump = list[i]?.closest(".keys") && ["ArrowUp", "ArrowDown"].includes(key) ? 3 : 1;
  i = (i + (["ArrowLeft", "ArrowUp"].includes(key) ? -jump : jump) + list.length) % list.length;
  list[i]?.focus();
}
document.addEventListener("keydown", (e) => {
  document.body.classList.add("keys-on");
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Escape" && !modal.open) back();
  if (!modal.open && !home && !run.ending) {
    if (line && e.code === "Space") {
      e.preventDefault();
      next();
      return;
    }
    if (!line && ["dial", "lock"].includes(event().kind)) {
      if (/^\d$/.test(e.key)) return invoke("key:" + e.key);
      if (e.key === "Backspace") return invoke("erase");
      if (e.key === "Enter" && run.puzzle.length === 3) {
        e.preventDefault();
        return invoke("submit");
      }
    }
  }
  if (
    e.key.startsWith("Arrow") &&
    !(e.target instanceof HTMLInputElement && ["ArrowLeft", "ArrowRight"].includes(e.key))
  ) {
    e.preventDefault();
    navigate(e.key);
  }
});
let previous: boolean[] = [];
function pad() {
  const p = Array.from(navigator.getGamepads()).find(Boolean);
  if (p) {
    const keys: Record<number, string> = {
      0: "Enter",
      1: "Escape",
      12: "ArrowUp",
      13: "ArrowDown",
      14: "ArrowLeft",
      15: "ArrowRight",
    };
    const pressed = p.buttons.map((b) => b.pressed);
    pressed.forEach((v, i) => {
      if (!v || previous[i] || !keys[i]) return;
      if (i === 1) back();
      else navigate(keys[i]);
    });
    previous = pressed;
    requestAnimationFrame(pad);
  }
}
addEventListener("gamepadconnected", () => {
  document.body.classList.add("padmode");
  pad();
});
addEventListener("gamepaddisconnected", () => document.body.classList.remove("padmode"));
apply();
render();
if (!save.noticed) panel("notice");
