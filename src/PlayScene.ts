import Phaser from "phaser";
import type { GameRuntime } from "./game";
import type { Hotspot } from "./types";

export const GAME_W = 960;
export const GAME_H = 540;

const WALL = 28;

export class PlayScene extends Phaser.Scene {
  runtime!: GameRuntime;
  player!: Phaser.Physics.Arcade.Sprite;
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  walls!: Phaser.Physics.Arcade.StaticGroup;
  spots: { sprite: Phaser.GameObjects.Rectangle; data: Hotspot }[] = [];
  labels: Phaser.GameObjects.Text[] = [];
  scenery: Phaser.GameObjects.GameObject[] = [];
  nearby: Hotspot | null = null;
  keyE!: Phaser.Input.Keyboard.Key;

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
      if (this.runtime.busy) return;
      const hit = this.spots.find((s) => s.sprite.getBounds().contains(p.worldX, p.worldY));
      if (hit) this.runtime.tryInteract(hit.data.id);
    });
    this.runtime.notifySceneReady();
    this.rebuild();
  }

  rebuild(): void {
    if (!this.player) return;
    const ctx = this.runtime.sceneContext();
    this.cameras.main.setBackgroundColor(ctx.wall);
    this.walls.clear(true, true);
    this.spots.forEach((s) => s.sprite.destroy());
    this.labels.forEach((l) => l.destroy());
    this.scenery.forEach((s) => s.destroy());
    this.spots = [];
    this.labels = [];
    this.scenery = [];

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

    const spawn = ctx.spawn;
    this.player.setPosition(innerX(spawn.x), innerY(spawn.y));
    this.player.setTint(ctx.playerColor);

    for (const spot of ctx.hotspots) {
      const x = innerX(spot.x);
      const y = innerY(spot.y);
      const color = spot.kind === "exit" ? ctx.accent : spot.kind === "npc" ? 0xb08a7a : 0x6d7c88;
      const furniture = this.add.rectangle(x, y + 10, 70, 36, color, 0.55);
      furniture.setStrokeStyle(2, 0xf2ead8, 0.35);
      furniture.setDepth(2);
      const label = this.add
        .text(x, y - 28, spot.label, {
          fontFamily: '"Noto Sans SC","Microsoft YaHei",sans-serif',
          fontSize: "13px",
          color: "#f4efe6",
          align: "center",
        })
        .setOrigin(0.5)
        .setDepth(4);
      this.spots.push({ sprite: furniture, data: spot });
      this.labels.push(label);
    }

    this.runtime.ui.setScene(ctx.title, ctx.locationName);
    this.runtime.ui.setObjective(this.runtime.state.objective || ctx.objective);
  }

  refreshHotspots(): void {
    this.rebuild();
  }

  update(time: number): void {
    if (!this.player?.body) return;
    const blocked = this.runtime.busy;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (blocked) {
      body.setVelocity(0);
      return;
    }
    const speed = 170;
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.down.isDown) vy += 1;
    const len = Math.hypot(vx, vy) || 1;
    body.setVelocity((vx / len) * speed, (vy / len) * speed);
    if (vx || vy) {
      this.player.y += Math.sin(time / 90) * 0.15;
    }

    let nearest: { spot: Hotspot; d: number } | null = null;
    for (const s of this.spots) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, s.sprite.x, s.sprite.y);
      s.sprite.setStrokeStyle(2, d < 70 ? 0xfff2c4 : 0xf2ead8, d < 70 ? 0.95 : 0.35);
      if (d < 70 && (!nearest || d < nearest.d)) nearest = { spot: s.data, d };
    }
    this.nearby = nearest?.spot ?? null;
    this.runtime.ui.setHint(
      this.nearby ? `E / 点击　${this.nearby.label}` : "WASD 移动 · E 调查 · 空格继续",
    );
    if (Phaser.Input.Keyboard.JustDown(this.keyE) && this.nearby) {
      this.runtime.tryInteract(this.nearby.id);
    }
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
