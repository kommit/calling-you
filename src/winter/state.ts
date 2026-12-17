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
