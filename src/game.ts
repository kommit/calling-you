import Phaser from "phaser";
import { PlayScene, GAME_H, GAME_W, INTERACT_RANGE } from "./PlayScene";
import { clearSave, freshState, hasSave, loadSave, writeSave } from "./save";
import type { GameEvent, GameIR, GameState, Hotspot, PlacedObject, StoryBible } from "./types";
import { UI } from "./ui";

export class GameRuntime {
  readonly bible: StoryBible;
  readonly ir: GameIR;
  readonly ui: UI;
  state: GameState;
  play: PlayScene | null = null;
  busy = false;
  private game: Phaser.Game | null = null;
  private running = 0;
  private sceneReady: Promise<void>;
  private resolveSceneReady!: () => void;
  private characters: Map<string, { name: string; color: string }>;
  private locations: Map<string, { name: string; palette: { floor: number; wall: number; accent: number } }>;

  constructor(bible: StoryBible, ir: GameIR) {
    this.bible = bible;
    this.ir = ir;
    this.ui = new UI(new Map(bible.source_excerpts.map((e) => [e.id, e.text])));
    this.state = freshState(ir.start, ir.scenes[ir.start]?.objective ?? "");
    this.sceneReady = new Promise((resolve) => {
      this.resolveSceneReady = resolve;
    });
    this.characters = new Map(
      bible.characters.map((c) => [c.id, { name: c.name, color: c.color ?? "#8899aa" }]),
    );
    this.locations = new Map(
      bible.locations.map((l) => [
        l.id,
        {
          name: l.name,
          palette: {
            floor: hex(l.palette?.floor ?? "#445544"),
            wall: hex(l.palette?.wall ?? "#223322"),
            accent: hex(l.palette?.accent ?? "#c4b48a"),
          },
        },
      ]),
    );
    this.bindChrome();
  }

  notifySceneReady(): void {
    this.resolveSceneReady();
  }

  sceneContext() {
    const scene = this.ir.scenes[this.state.scene];
    const loc = this.locations.get(scene.location);
    const player = this.characters.get(this.ir.player);
    const locLayout = this.ir.layouts?.[scene.location];
    return {
      title: scene.title ?? scene.id,
      locationName: loc?.name ?? scene.location,
      objective: scene.objective ?? "",
      floor: loc?.palette.floor ?? 0x445544,
      wall: loc?.palette.wall ?? 0x223322,
      accent: loc?.palette.accent ?? 0xc4b48a,
      playerColor: hex(player?.color ?? "#c9a4b0"),
      spawn: scene.spawn ?? locLayout?.spawn ?? { x: 0.5, y: 0.85 },
      placed: this.placedObjects(),
    };
  }

  placedObjects(): PlacedObject[] {
    const scene = this.ir.scenes[this.state.scene];
    const layout = this.ir.layouts?.[scene.location];
    if (!layout) {
      return (scene.hotspots ?? []).map((h) => {
        const active = this.hotspotActive(h);
        return {
          slot: h.slot ?? h.id,
          label: h.label,
          x: h.x,
          y: h.y,
          kind: h.kind ?? "object",
          active,
          hotspot: active ? h : null,
        };
      });
    }
    return layout.objects.map((obj) => {
      const candidates = (scene.hotspots ?? []).filter((h) => (h.slot ?? h.id) === obj.id);
      const hotspot = candidates.find((h) => this.hotspotActive(h)) ?? null;
      const kind = obj.kind ?? "object";
      return {
        slot: obj.id,
        label: hotspot?.label ?? obj.label,
        x: obj.x,
        y: obj.y,
        kind,
        active: Boolean(hotspot) && kind !== "prop",
        hotspot,
      };
    });
  }

  visibleHotspots(): Hotspot[] {
    return this.placedObjects()
      .map((p) => p.hotspot)
      .filter((h): h is Hotspot => Boolean(h));
  }

  tryInteract(id: string): void {
    if (this.busy) return;
    const placed = this.placedObjects().find((p) => p.active && (p.hotspot?.id === id || p.slot === id));
    const spot = placed?.hotspot;
    if (!spot) return;
    if (this.play) {
      const sprite = this.play.spots.find((s) => s.data.id === id || s.slot === id)?.sprite;
      if (sprite) {
        const d = Phaser.Math.Distance.Between(this.play.player.x, this.play.player.y, sprite.x, sprite.y);
        if (d > INTERACT_RANGE) return;
      }
    }
    void this.runHotspot(spot);
  }

  async startNew(): Promise<void> {
    clearSave();
    this.state = freshState(this.ir.start, this.ir.scenes[this.ir.start]?.objective ?? "");
    this.ui.hideEnding();
    this.ui.hidePhone();
    this.ui.hideVn();
    this.ui.showGame();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    this.bootPhaser();
    await this.sceneReady;
    await this.enterScene(this.ir.start, true);
  }

  async continueSave(): Promise<void> {
    const saved = loadSave();
    if (!saved) return this.startNew();
    this.state = saved;
    this.ui.hideEnding();
    this.ui.hidePhone();
    this.ui.hideVn();
    this.ui.showGame();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    this.bootPhaser();
    await this.sceneReady;
    this.play?.rebuild();
    this.ui.setObjective(this.state.objective);
  }

  async loadCheckpoint(): Promise<void> {
    if (!this.state.checkpoint) {
      await this.startNew();
      return;
    }
    this.state.scene = this.state.checkpoint.scene;
    this.state.flags = { ...this.state.checkpoint.flags };
    this.state.objective = this.state.checkpoint.objective;
    this.ui.hideEnding();
    this.ui.hidePhone();
    this.ui.hideVn();
    this.ui.showGame();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    this.bootPhaser();
    await this.sceneReady;
    this.play?.rebuild();
    this.ui.setObjective(this.state.objective);
    writeSave(this.state);
  }

  private bindChrome(): void {
    document.querySelector("#btn-new")?.addEventListener("click", () => void this.startNew());
    const cont = document.querySelector<HTMLButtonElement>("#btn-continue");
    if (cont) {
      cont.disabled = !hasSave();
      cont.addEventListener("click", () => void this.continueSave());
    }
    document.querySelector("#btn-save")?.addEventListener("click", () => {
      writeSave(this.state);
      this.ui.setHint("已保存");
    });
    document.querySelector("#btn-ending-checkpoint")?.addEventListener("click", () => void this.loadCheckpoint());
    document.querySelector("#btn-ending-restart")?.addEventListener("click", () => void this.startNew());
    document.querySelector("#btn-ending-title")?.addEventListener("click", () => {
      this.ui.showTitle();
      const contBtn = document.querySelector<HTMLButtonElement>("#btn-continue");
      if (contBtn) contBtn.disabled = !hasSave();
    });
  }

  private bootPhaser(): void {
    if (this.game) return;
    const scene = new PlayScene();
    scene.runtime = this;
    this.play = scene;
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: "game-root",
      width: GAME_W,
      height: GAME_H,
      backgroundColor: "#1b1e22",
      pixelArt: false,
      physics: { default: "arcade", arcade: { debug: false } },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [scene],
    });
  }

  hotspotActive(h: Hotspot): boolean {
    if (h.requireFlags?.some((f) => !this.state.flags[f])) return false;
    if (h.hideIfFlags?.some((f) => this.state.flags[f])) return false;
    if (h.once && this.state.flags[`hotspot:${this.state.scene}:${h.id}`]) return false;
    return true;
  }

  private async runHotspot(spot: Hotspot): Promise<void> {
    const events = [...(spot.events ?? [])];
    if (spot.to) events.push({ type: "goto", scene: spot.to });
    await this.runEvents(events);
    if (spot.once) this.state.flags[`hotspot:${this.state.scene}:${spot.id}`] = true;
    this.play?.refreshHotspots();
  }

  private async enterScene(id: string, runEntry: boolean): Promise<void> {
    this.state.scene = id;
    const scene = this.ir.scenes[id];
    if (scene.objective) this.state.objective = scene.objective;
    this.ui.setObjective(this.state.objective);
    this.play?.rebuild();
    const entered = `entered:${id}`;
    if (runEntry && !this.state.flags[entered]) {
      this.state.flags[entered] = true;
      await this.runEvents(scene.entry ?? []);
      this.play?.refreshHotspots();
    }
  }

  async runEvents(events: GameEvent[]): Promise<"ok" | "abort"> {
    this.running += 1;
    this.busy = true;
    try {
      for (const ev of events) {
        const r = await this.runOne(ev);
        if (r === "abort") return "abort";
      }
      return "ok";
    } finally {
      this.running -= 1;
      if (this.running === 0) {
        this.busy = false;
        if (this.ui.ending.hidden) this.ui.hideVn();
      }
    }
  }

  private async runOne(ev: GameEvent): Promise<"ok" | "abort"> {
    switch (ev.type) {
      case "narration":
        await this.ui.showLine({
          speakerName: null,
          color: "#8899aa",
          text: ev.text,
          sourceId: ev.source_id,
        });
        return "ok";
      case "dialogue":
        await this.ui.showLine({
          speakerName: this.nameOf(ev.speaker),
          color: this.colorOf(ev.speaker),
          text: ev.text,
          sourceId: ev.source_id,
        });
        return "ok";
      case "phone_ring":
        this.ui.showPhoneRing(ev.from ? this.nameOf(ev.from) : "未知来电", ev.ringtone ?? "Calling You");
        return "ok";
      case "phone_talk":
        this.ui.showPhoneTalk(this.nameOf(ev.speaker), ev.lag);
        await this.ui.showLine({
          speakerName: this.nameOf(ev.speaker),
          color: this.colorOf(ev.speaker),
          text: ev.text,
          sourceId: ev.source_id,
          phone: true,
        });
        return "ok";
      case "phone_hang":
        this.ui.hidePhone();
        return "ok";
      case "choice": {
        const i = await this.ui.showChoices(
          ev.prompt,
          ev.options.map((o) => o.text),
        );
        return this.runEvents(ev.options[i]?.events ?? []);
      }
      case "set_flag":
        this.state.flags[ev.flag] = ev.value !== false;
        return "ok";
      case "objective":
        this.state.objective = ev.text;
        this.ui.setObjective(ev.text);
        return "ok";
      case "checkpoint":
        this.state.checkpoint = {
          scene: this.state.scene,
          flags: { ...this.state.flags },
          objective: this.state.objective,
        };
        writeSave(this.state);
        return "ok";
      case "goto":
        await this.enterScene(ev.scene, true);
        return "abort";
      case "ending":
        this.showEnding(ev.id);
        return "abort";
      default:
        return "ok";
    }
  }

  private showEnding(id: string): void {
    const ending = this.ir.endings[id];
    writeSave(this.state);
    this.ui.showEnding(ending.title, ending.text, ending.type);
    const cp = document.querySelector<HTMLElement>("#btn-ending-checkpoint");
    if (cp) cp.hidden = ending.type !== "bad";
  }

  private nameOf(id: string): string {
    if (id === "narrator") return "旁白";
    return this.characters.get(id)?.name ?? id;
  }

  private colorOf(id: string): string {
    return this.characters.get(id)?.color ?? "#8899aa";
  }
}

function hex(value: string): number {
  return Number.parseInt(value.replace("#", ""), 16);
}
