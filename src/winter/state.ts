import scenes, { type Art, type Flag } from "./story";

export type Ending = "quiet" | "lost" | "true";
export const endings = {
  quiet: [
    "无人接听",
    "那段旋律自己唱完了。司机打开车门，冷风吹进车厢。许多年后，每次听见相似的前几个音，我都会站住，等它再响一次。",
  ],
  lost: [
    "无人可救",
    "他跟着淡紫色的背影走远了。我在口袋里摸到那只没挂在包上的钥匙扣。分针轻轻跳了一格。医院的长椅上，再也没有人了。",
  ],
  true: ["只有你听到", "有时候，电话两端的人，隔着的是好几年的冬天。"],
};
export type Run = {
  scene: number;
  step: number;
  queue: string[];
  flags: Partial<Record<Flag, boolean>>;
  tone: number;
  digits: string;
  found: number[];
  history: string[];
  ending?: Ending;
  puzzle: string;
};
export function fresh(): Run {
  return { scene: 0, step: 0, flags: {}, tone: 0, digits: "", queue: [], found: [], history: [], puzzle: "" };
}
export type Snapshot = { date: string; run: Run };
type Save = {
  resume?: Snapshot;
  slots: Record<number, Snapshot>;
  chapters: Record<number, Run>;
  ends: Ending[];
  images: Art[];
  music: number;
  sfx: number;
  muted: boolean;
  motion: boolean;
  speed: number;
  font: number;
  noticed: boolean;
};
const storageKey = "calling-you:winter:1";
const defaults: Save = {
  slots: {},
  chapters: {},
  ends: [],
  images: ["cover"],
  music: 0.68,
  sfx: 0.58,
  muted: false,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  speed: 32,
  font: 100,
  noticed: false,
};
function load(): Save {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (data && (!data.resume || scenes[data.resume.run.scene]?.events[data.resume.run.step]))
      return { ...defaults, ...data };
  } catch {
    /* A private browsing session can still use in-memory saves. */
  }
  return defaults;
}
export const save = load();
export function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
export function snapshot(run: Run): Snapshot {
  return {
    run: structuredClone(run),
    date: new Date().toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  };
}
export function substitute(text: string, r: Run) {
  return text
    .replace("{number}", r.digits)
    .replace(
      "{hair}",
      r.flags.hair
        ? "比如说，有人夸我短发好看。后来才知道，她背地里拿这件事笑我。"
        : "有人夸我短发好看，我就两年没换过发型。后来才知道，那只是客气话。",
    )
    .replace("{memory}", r.flags.exam ? "考英语和理科时的隔空作弊" : "那台宽银幕电视")
    .replace(
      "{wait}",
      r.flags.lie
        ? "要是被撞死的是我，一小时后的这里，我也会跟着消失吧。对不起，真也，我只能骗你。"
        : "我缩在落满灰尘的长椅上，手脚发抖。哪怕说了实话，我还是奢望着什么能拦住他。",
    )
    .replace(
      "{warmth}",
      r.flags.lie
        ? "一想到他能活下去，死亡的恐惧忽然散了。冰冷的身体里，慢慢涌起一阵暖意。"
        : "电话那头的呼吸声越来越近。时间像一根绷紧的线，快要断了。",
    )
    .replace(
      "{denial}",
      r.flags.lie ? "真也｜……不是。那不是你。" : "真也｜红围巾不在她身上。她在往前走。",
    )
    .replace(
      "{recognition}",
      r.flags.charm
        ? r.flags.lie
          ? "你犯了个错误。要是包上没挂那只龙猫，我还真会被你骗过。"
          : "那条红围巾……还有包上的龙猫。我一眼就认出你了。"
        : "那条红围巾，小小的包……我一眼就认出了你。",
    )
    .replace(
      "{recording}",
      r.flags.thanks
        ? "今天，我试着跟人说了句「和你聊天真愉快」。她说，她也很愉快。真也，这一次我相信她。"
        : "真也，今天有人约我去喝咖啡了。我说，好呀。糖要一块半。",
    );
}
