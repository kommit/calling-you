import scenes, { chapters, type Event } from "./story";
import { icon, wave } from "./icons";
import { lettering } from "./visual";
import { tones } from "./sound";
import { save, endings, type Run } from "./state";

export const btn = (action: string, label: string, cls = "", disabled = false) =>
  `<button class="${cls}" data-do="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;
export const tool = (action: string, id: string, label: string) =>
  `<button class="tool" data-do="${action}" title="${label}" aria-label="${label}">${icon(id)}</button>`;
export const number = (n: number) => String(n).padStart(2, "0");
export const heading = (n: number) => `第${"一二三四五"[n - 1]}章　${chapters[n - 1]}`;
export const tools = () =>
  tool("sound", save.muted ? "mute" : "sound", save.muted ? "开启声音" : "静音") +
  (document.fullscreenEnabled
    ? tool("full", document.fullscreenElement ? "reduce" : "full", "切换全屏")
    : "");
export function title() {
  const entries = [
    ["new", "phone", "开始游戏"],
    ["continue", "clock", "继续游戏"],
    ["memories", "book", "回忆手册"],
    ["settings", "sliders", "游戏设置"],
  ];
  return `<header><aside>${tools()}</aside></header>
    <div class="title"><h1>只有你听到</h1><div class="english">${wave}${lettering}${wave}</div>
    <nav>${entries.map(([id, key, text]) => btn(id, icon(key) + "<span>" + text + "</span>", id === (save.resume ? "continue" : "new") ? "current" : "", id === "continue" && !save.resume)).join("")}</nav></div>
    <footer><span>${icon("listen")}建议佩戴耳机体验</span>${btn("credits", "原作　乙一")}</footer>`;
}
export function hud(run: Run) {
  const s = scenes[run.scene];
  let time = s.time;
  if (s.art === "hall" && s.time === "13:35")
    time = run.step < 2 ? "13:30" : run.step < 4 ? "13:35" : "13:37";
  if (s.art === "stop" && s.time === "13:38" && run.step < 6) time = "13:37";
  const clock = time
    ? `<div class="clock">凉子　${time}　 · 　真也　${number(+time.slice(0, 2) - 1) + time.slice(2)}</div>`
    : "";
  return `<header><div class="location"><small>CH. ${number(s.chapter)}</small>${s.loc}<em>${chapters[s.chapter - 1]}</em></div>${clock}
    <aside>${tool("sound", save.muted ? "mute" : "sound", save.muted ? "开启声音" : "静音")}${tool("menu", "menu", "暂停菜单")}</aside></header>`;
}
export function speakerRole(text: string, speaker: string, revealed: boolean) {
  if (!text.includes("｜")) return "mono";
  if (speaker.includes("脑海")) return "mind";
  if (speaker === "男生" || speaker.startsWith("真也")) return "shinya";
  if (speaker === "凉子" || speaker === "录音里的我" || (revealed && speaker === "由美")) return "ryoko";
  return "other";
}
export function dialogue(text: string, auto: boolean, revealed = false) {
  const [speaker] = text.includes("｜") ? text.split("｜") : ["凉子 · 独白", text];
  const role = speakerRole(text, speaker, revealed);
  return `<button data-do="next" class="advance" aria-label="继续对白"></button>
    <section class="dialogue" data-role="${role}"><h3>${speaker} ${wave}</h3><p data-do="next" aria-live="polite"><span id="lines"></span><span id="line"></span><i class="marker"></i></p>
    <div class="linebar">${btn("history", icon("clock") + "回顾")}${btn("source", icon("book") + "原文")}
    ${btn("auto", icon(auto ? "pause" : "play") + (auto ? "停止" : "自动"))} ${btn("next", "继续 " + icon("next"))}</div></section>`;
}
function card(title: string, body: string, tag = "", cls = "") {
  return `<div class="shade"><section class="card ${cls}">${tag ? "<small>" + tag + "</small>" : ""}<h2>${title}</h2>${body}</section></div>`;
}
const ok = (label: string) => btn("submit", label, "solid");
function handset(lcd: string, buttons: string) {
  return `<div class="shade"><section class="card handset">
    <div class="earpiece"></div>
    <div class="lcd"><div class="status"><i></i> CALLING YOU <b></b></div>${lcd}</div>
    <div class="hinge"></div>${buttons}<div class="mic"></div>
  </section></div>`;
}
export const offsets = ["− 02:00", "− 01:00", "± 00:00", "+ 01:00", "+ 02:00"];
export const pages = [
  ["147", "一张棒球赛的跨页插图。"],
  ["148", "下期预告。纸薄得能看见背面的字。"],
  ["149", "《Memory Off》　续篇"],
  ["150", "这一页只有一格，画着大朵大朵的云。"],
];
export function interaction(e: Event, r: Run) {
  const n = +r.puzzle;
  switch (e.kind) {
    case "choice":
      return card(e.title, e.options.map(([label], i) => btn("choose:" + i, label, "option")).join(""), wave);
    case "explore": {
      const done = r.found.length === e.points.length;
      return `<section class="search"><div class="clues"><small>✦　${r.found.length} / ${e.points.length}</small>${e.title}</div>
      ${e.points.map(([x, y, label], i) => `<button data-do="find:${i}" aria-label="${label}" class="hot ${r.found.includes(i) ? "seen" : ""}" style="left:${x}%;top:${y}%"><i>${r.found.includes(i) ? icon("check") : "✦"}</i><span>${label}</span></button>`).join("")}</section>
      <div class="findings">${e.points.map(([, , label], i) => btn("inspect:" + i, (r.found.includes(i) ? icon("check") : "✦") + label, "option" + (r.found.includes(i) ? " marked" : ""))).join("")}</div>
      <div class="task">${done ? btn("submit", "继续 " + icon("next"), "solid") : e.title + "　" + r.found.length + " / " + e.points.length}</div>`;
    }
    case "ring":
      return handset(
        `<div class="ring">${icon("phone")}</div><h2>${e.caller}</h2>${wave}`,
        `<div class="pair">${e.refuse ? btn("refuse", icon("phone") + "挂断", "decline") : ""}${btn("answer", icon("phone") + "接听", "accept")}</div>`,
      );
    case "tone":
      return card(
        "选一段来电铃声",
        tones
          .map((t, i) =>
            btn(
              "tone:" + i,
              icon("play") + t + (i === r.tone ? wave : ""),
              "option " + (i === r.tone ? "on" : ""),
            ),
          )
          .join("") + ok("设为铃声"),
        "轻触试听",
      );
    case "dial":
    case "lock": {
      const lock = e.kind === "lock";
      const digits = `<output>${r.puzzle.padEnd(3, "·")}</output>`;
      const keys = `<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => btn("key:" + i, String(i))).join("")}
        ${btn("hint", lock ? "提示" : "清空")}${btn("key:0", "0")}${tool("erase", "trash", "退格")}</div>`;
      return lock
        ? card("输入柜门密码", digits + keys + ok("开锁"), icon("lock"), "pad")
        : handset("<p>随手拨三个数字</p>" + digits, keys + btn("submit", icon("phone") + "拨号", "accept"));
    }
    case "time": {
      const i = r.puzzle ? n : 2;
      return card(
        "校准两端的时间",
        '<p>我的手机是 20:00。真也的手表是晚上七点。</p><div class="readout">真也　' +
          number(18 + i) +
          ":00</div>" +
          adjust(offsets[i]) +
          ok("确认时差"),
        "脑海里的电话",
      );
    }
    case "book":
      return card(
        "《少年星期天》",
        '<div class="paper">' +
          pages[n][1] +
          "</div>" +
          adjust("第 " + pages[n][0] + " 页") +
          ok("核对这一页"),
        "真也说，翻到第 149 页",
      );
    case "play":
      return card(
        "那年冬天的录音",
        '<div class="cassette"><i></i> A　 /　 01 <i></i></div>' + ok(icon("play") + "播放"),
        "SIDE A",
      );
    default:
      return "";
  }
}
function adjust(label: string) {
  return (
    '<div class="adjust">' +
    tool("less", "back", "上一项") +
    "<b>" +
    label +
    "</b>" +
    tool("more", "next", "下一项") +
    "</div>"
  );
}
export function finale(r: Run) {
  const [name, body] = endings[r.ending!];
  const main = r.ending === "true";
  return card(
    name,
    `<p>${body}</p>${main ? '<p class="by">原作　乙一　《只有你听到》</p>' : btn("retry", "回到关键选择", "solid")}
    ${btn("memories", "回忆手册", "option")}${btn("home", "返回标题", "option")}`,
    main ? "TRUE END　 ·　 CALLING YOU" : "ANOTHER END　 ·　 0" + (r.ending === "quiet" ? 1 : 2),
    "final",
  );
}
