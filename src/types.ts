export type Point = { x: number; y: number };

export type GameEvent =
  | { type: "narration"; text: string; source_id?: string }
  | { type: "dialogue"; speaker: string; text: string; source_id?: string }
  | { type: "choice"; prompt?: string; options: ChoiceOption[] }
  | { type: "set_flag"; flag: string; value?: boolean }
  | { type: "goto"; scene: string }
  | { type: "ending"; id: string }
  | { type: "phone_ring"; from?: string; ringtone?: string }
  | {
      type: "phone_talk";
      speaker: string;
      text: string;
      lag?: string;
      source_id?: string;
    }
  | { type: "phone_hang" }
  | { type: "checkpoint" }
  | { type: "objective"; text: string };

export interface ChoiceOption {
  text: string;
  events: GameEvent[];
}

export interface Hotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  kind?: "object" | "npc" | "exit";
  slot?: string;
  once?: boolean;
  requireFlags?: string[];
  hideIfFlags?: string[];
  to?: string;
  events?: GameEvent[];
}

export interface LayoutObject {
  id: string;
  label: string;
  x: number;
  y: number;
  kind?: "object" | "npc" | "exit" | "prop";
}

export interface LocationLayout {
  spawn?: Point;
  objects: LayoutObject[];
}

export interface PlacedObject {
  slot: string;
  label: string;
  x: number;
  y: number;
  kind: "object" | "npc" | "exit" | "prop";
  active: boolean;
  hotspot: Hotspot | null;
}

export interface SceneIR {
  id: string;
  location: string;
  title?: string;
  objective?: string;
  spawn?: Point;
  entry?: GameEvent[];
  hotspots?: Hotspot[];
}

export interface Ending {
  type: "bad" | "chapter" | "good";
  title: string;
  text: string;
}

export interface GameIR {
  id: string;
  title: string;
  subtitle?: string;
  player: string;
  start: string;
  playable_sections?: number[];
  layouts?: Record<string, LocationLayout>;
  scenes: Record<string, SceneIR>;
  endings: Record<string, Ending>;
}

export interface Character {
  id: string;
  name: string;
  color?: string;
  spoiler?: boolean;
}

export interface Location {
  id: string;
  name: string;
  palette?: { floor?: string; wall?: string; accent?: string };
}

export interface Excerpt {
  id: string;
  section: number;
  text: string;
}

export interface StoryBible {
  title: string;
  author: string;
  player: string;
  characters: Character[];
  locations: Location[];
  source_excerpts: Excerpt[];
}

export interface GameState {
  scene: string;
  flags: Record<string, boolean>;
  objective: string;
  checkpoint: {
    scene: string;
    flags: Record<string, boolean>;
    objective: string;
  } | null;
}
