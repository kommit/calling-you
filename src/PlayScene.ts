import Phaser from "phaser";
import type { GameRuntime } from "./game";
import type { Hotspot, PlacedObject } from "./types";

export const GAME_W = 960;
export const GAME_H = 540;
export const INTERACT_RANGE = 72;

const WALL = 28;
const SPEED = 170;
const ARRIVE = 8;

export class PlayScene extends Phaser.Scene {
  runtime!: GameRuntime;
  player!: Phaser.Physics.Arcade.Sprite;
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  walls!: Phaser.Physics.Arcade.StaticGroup;
  spots: {
    sprite: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
    data: Hotspot;
    slot: string;
    active: boolean;
  }[] = [];
  scenery: Phaser.GameObjects.GameObject[] = [];
  nearby: Hotspot | null = null;
  keyE!: Phaser.Input.Keyboard.Key;
  moveTarget: Phaser.Math.Vector2 | null = null;

  constructor() {
    super("play");
  }

  create(): void {
    this.walls = this.physics.add.staticGroup();
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      up: this.input.keyboard!.addKey("W"),
      down: this.input.keyboard!.addKey("S"),
      left: this.input.keyboard!.addKey("A"),
      right: this.input.keyboard!.addKey("D"),
    };
    this.keyE = this.input.keyboard!.addKey("E");
    this.makeTextures();
    this.player = this.physics.add.sprite(GAME_W / 2, GAME_H * 0.8, "player");
    this.player.setCollideWorldBounds(true);
    this.player.setCircle(14, 2, 2);
    this.player.setDepth(10);
    this.physics.world.setBounds(WALL, WALL, GAME_W - WALL * 2, GAME_H - WALL * 2);
    this.physics.add.collider(this.player, this.walls);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.handlePointer(p.worldX, p.worldY);
    });
    this.runtime.notifySceneReady();
    this.rebuild();
  }

  handlePointer(worldX: number, worldY: number): void {
    if (this.runtime.busy) return;
    const hit = this.hitHotspot(worldX, worldY);
    if (hit?.active) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, hit.sprite.x, hit.sprite.y);
      if (d <= INTERACT_RANGE) {
        this.moveTarget = null;
        this.runtime.tryInteract(hit.data.id);
        return;
      }
    }
    this.moveTarget = new Phaser.Math.Vector2(clampX(worldX), clampY(worldY));
  }

  rebuild(): void {
    if (!this.player) return;
    this.moveTarget = null;
    this.clearRoom(true);
    this.layoutRoom(false);
  }

  refreshHotspots(): void {
    if (!this.player) return;
    this.clearRoom(false);
    this.layoutRoom(true);
  }

  update(time: number): void {
    if (!this.player?.body) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (this.runtime.busy) {
      body.setVelocity(0);
      return;
    }

    const keys = this.readKeys();
    if (keys.vx || keys.vy) this.moveTarget = null;

    let vx = keys.vx;
    let vy = keys.vy;
    if (!vx && !vy && this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ARRIVE) {
        this.moveTarget = null;
        body.setVelocity(0);
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    const len = Math.hypot(vx, vy);
    if (len) {
      body.setVelocity((vx / len) * SPEED, (vy / len) * SPEED);
      this.player.y += Math.sin(time / 90) * 0.15;
    } else {
      body.setVelocity(0);
    }

    let nearest: { spot: Hotspot; d: number } | null = null;
    for (const s of this.spots) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, s.sprite.x, s.sprite.y);
      if (!s.active) {
        s.sprite.setStrokeStyle(1, 0x6a6560, 0.22);
        continue;
      }
      s.sprite.setStrokeStyle(2, d < INTERACT_RANGE ? 0xfff2c4 : 0xf2ead8, d < INTERACT_RANGE ? 0.95 : 0.35);
      if (d < INTERACT_RANGE && (!nearest || d < nearest.d)) nearest = { spot: s.data, d };
    }
    this.nearby = nearest?.spot ?? null;
    this.runtime.ui.setHint(
      this.nearby
        ? `点击 / E　${this.nearby.label}`
        : "点击地面移动 · 靠近后点击调查 · WASD · 空格继续",
    );
    if (Phaser.Input.Keyboard.JustDown(this.keyE) && this.nearby) {
      this.moveTarget = null;
      this.runtime.tryInteract(this.nearby.id);
    }
  }

  private readKeys(): { vx: number; vy: number } {
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.down.isDown) vy += 1;
    return { vx, vy };
  }

  private hitHotspot(worldX: number, worldY: number) {
    return (
      this.spots.find((s) => {
        if (s.sprite.getBounds().contains(worldX, worldY)) return true;
        if (s.label.getBounds().contains(worldX, worldY)) return true;
        return Phaser.Math.Distance.Between(worldX, worldY, s.sprite.x, s.sprite.y) < 42;
      }) ?? null
    );
  }

  private clearRoom(includeScenery: boolean): void {
    this.spots.forEach((s) => {
      s.sprite.destroy();
      s.label.destroy();
    });
    this.spots = [];
    if (includeScenery) {
      this.walls.clear(true, true);
      this.scenery.forEach((s) => s.destroy());
      this.scenery = [];
    }
  }

  private layoutRoom(keepPlayer: boolean): void {
    const ctx = this.runtime.sceneContext();
    const px = this.player.x;
    const py = this.player.y;

    if (!keepPlayer) {
      this.cameras.main.setBackgroundColor(ctx.wall);
      const floor = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W - WALL * 2, GAME_H - WALL * 2, ctx.floor);
      floor.setDepth(0);
      const visualWalls = [
        this.add.rectangle(GAME_W / 2, WALL / 2, GAME_W, WALL, ctx.wall).setDepth(1),
        this.add.rectangle(GAME_W / 2, GAME_H - WALL / 2, GAME_W, WALL, ctx.wall).setDepth(1),
        this.add.rectangle(WALL / 2, GAME_H / 2, WALL, GAME_H, ctx.wall).setDepth(1),
        this.add.rectangle(GAME_W - WALL / 2, GAME_H / 2, WALL, GAME_H, ctx.wall).setDepth(1),
      ];
      this.scenery.push(floor, ...visualWalls);

      const top = this.walls.create(GAME_W / 2, WALL / 2, "wall") as Phaser.Physics.Arcade.Sprite;
      top.setDisplaySize(GAME_W, WALL).refreshBody().setVisible(false);
      const bot = this.walls.create(GAME_W / 2, GAME_H - WALL / 2, "wall") as Phaser.Physics.Arcade.Sprite;
      bot.setDisplaySize(GAME_W, WALL).refreshBody().setVisible(false);
      const left = this.walls.create(WALL / 2, GAME_H / 2, "wall") as Phaser.Physics.Arcade.Sprite;
      left.setDisplaySize(WALL, GAME_H).refreshBody().setVisible(false);
      const right = this.walls.create(GAME_W - WALL / 2, GAME_H / 2, "wall") as Phaser.Physics.Arcade.Sprite;
      right.setDisplaySize(WALL, GAME_H).refreshBody().setVisible(false);
    }

    const spawn = ctx.spawn;
    if (keepPlayer) this.player.setPosition(px, py);
    else this.player.setPosition(innerX(spawn.x), innerY(spawn.y));
    this.player.setTint(ctx.playerColor);
    this.player.setDepth(10);

    for (const placed of ctx.placed) {
      this.drawPlaced(placed, ctx, keepPlayer);
    }

    this.runtime.ui.setScene(ctx.title, ctx.locationName);
    this.runtime.ui.setObjective(this.runtime.state.objective || ctx.objective);
  }

  private drawPlaced(
    placed: PlacedObject,
    ctx: { accent: number },
    keepPlayer: boolean,
  ): void {
    const x = innerX(placed.x);
    const y = innerY(placed.y);
    const kind = placed.kind;
    const w = kind === "exit" ? 40 : kind === "npc" ? 54 : kind === "prop" ? 86 : 70;
    const h = kind === "exit" ? 64 : kind === "npc" ? 48 : kind === "prop" ? 28 : 36;
    const base =
      kind === "exit" ? ctx.accent : kind === "npc" ? 0xb08a7a : kind === "prop" ? 0x4a524c : 0x6d7c88;
    const active = placed.active;
    const fillAlpha = kind === "prop" ? 0.16 : active ? 0.58 : 0.2;
    const furniture = this.add.rectangle(x, y + 10, w, h, active ? base : 0x3a3a38, fillAlpha);
    furniture.setStrokeStyle(kind === "prop" ? 1 : 2, active ? 0xf2ead8 : 0x6a6560, active ? 0.35 : 0.2);
    furniture.setDepth(kind === "prop" ? 1 : 2);

    if (kind === "prop") {
      if (keepPlayer) {
        furniture.destroy();
        return;
      }
      const label = this.add
        .text(x, y - 18, placed.label, {
          fontFamily: '"Noto Sans SC","Microsoft YaHei",sans-serif',
          fontSize: "11px",
          color: "#6a6560",
          align: "center",
        })
        .setOrigin(0.5)
        .setDepth(3);
      this.scenery.push(furniture, label);
      return;
    }

    const label = this.add
      .text(x, y - 28, placed.label, {
        fontFamily: '"Noto Sans SC","Microsoft YaHei",sans-serif',
        fontSize: "13px",
        color: active ? "#f4efe6" : "#8a8478",
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(4);
    const data: Hotspot =
      placed.hotspot ?? {
        id: placed.slot,
        label: placed.label,
        x: placed.x,
        y: placed.y,
        kind,
      };
    this.spots.push({ sprite: furniture, label, data, slot: placed.slot, active });
  }

  private makeTextures(): void {
    if (this.textures.exists("player")) return;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff);
    g.fillCircle(16, 16, 14);
    g.lineStyle(2, 0x2a2420, 0.7);
    g.strokeCircle(16, 16, 14);
    g.generateTexture("player", 32, 32);
    g.clear();
    g.fillStyle(0xffffff);
    g.fillRect(0, 0, 8, 8);
    g.generateTexture("wall", 8, 8);
    g.destroy();
  }
}

function innerX(t: number): number {
  return WALL + 50 + t * (GAME_W - WALL * 2 - 100);
}

function innerY(t: number): number {
  return WALL + 50 + t * (GAME_H - WALL * 2 - 100);
}

function clampX(x: number): number {
  return Math.min(GAME_W - WALL - 18, Math.max(WALL + 18, x));
}

function clampY(y: number): number {
  return Math.min(GAME_H - WALL - 18, Math.max(WALL + 18, y));
}
