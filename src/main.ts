import bible from "../content/bible/story-bible.json";
import ir from "../content/game/ch12.json";
import { GameRuntime } from "./game";
import type { GameIR, StoryBible } from "./types";
import "./style.css";

const runtime = new GameRuntime(bible as unknown as StoryBible, ir as unknown as GameIR);
Object.assign(window, { __game: runtime });
