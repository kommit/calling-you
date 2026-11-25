import Phaser from "phaser";
import type { GameRuntime } from "./game";
import type { Hotspot, PlacedObject, Point } from "./types";

export const GAME_W = 960;
export const GAME_H = 540;
export const INTERACT_RANGE = 72;

const WALL = 28;
const SPEED = 170;
const ARRIVE = 8;
const ART_PATH = `${import.meta.env.BASE_URL}art/calling-you/`;
const RYOKO_IDLE = "ryoko-idle";
const RYOKO_WALK = "ryoko-walk";
const FRAME_SIZE = 64;
const FOOT_Y = 60;
const FOOT_RADIUS = 7;
const FACING = { down: 0, left: 1, right: 2, up: 3 } as const;

type WorldRect = [x: number, y: number, width: number, height: number];
type RoomMarker = Point & { hitArea?: WorldRect };

// Positions and furniture footprints are measured on the 960×540 background art.
const ROOM_ART: Partial<Record<string, {
  markers: Record<string, RoomMarker>;
  obstacles: WorldRect[];
}>> = {
  classroom: {
    markers: {
      desk: { x: 293, y: 411 },
      circle: { x: 705, y: 321 },
      to_library: { x: 911, y: 326 },
    },
    obstacles: [
      [28, 28, 842, 147],
      [860, 28, 72, 270],
      [438, 161, 83, 53],
      [626, 171, 155, 133],
      [251, 324, 82, 73],
    ],
  },
  library: {
    markers: {
      heater: { x: 230, y: 346 },
      books: { x: 600, y: 307 },
      to_room: { x: 912, y: 378 },
    },
    obstacles: [
      [28, 28, 850, 157],
      [842, 28, 90, 280],
      [175, 232, 111, 95],
      [505, 216, 194, 75],
    ],
  },
  ryoko_room: {
    markers: {
      flyers: { x: 309, y: 291, hitArea: [260, 159, 101, 48] },
      bed: { x: 253, y: 404, hitArea: [98, 290, 147, 180] },
      clock: { x: 640, y: 206, hitArea: [606, 48, 68, 69] },
      mind_phone: { x: 461, y: 250 },
      door: { x: 886, y: 267 },
      to_bus: { x: 888, y: 365 },
    },
    obstacles: [
      [28, 28, 832, 155],
      [860, 28, 72, 193],
      [914, 221, 18, 190],
      [230, 174, 137, 98],
      [96, 293, 109, 177],
    ],
  },
};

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
    hitArea?: Phaser.Geom.Rectangle;
  }[] = [];
  scenery: Phaser.GameObjects.GameObject[] = [];
  nearby: Hotspot | null = null;
  keyE!: Phaser.Input.Keyboard.Key;
  moveTarget: Phaser.Math.Vector2 | null = null;
  private facing: number = FACING.down;

  constructor() {
    super("play");
  }

  preload(): void {
    for (const location of Object.keys(ROOM_ART)) {
      this.load.image(location, `${ART_PATH}${location}.png`);
    }
    for (const texture of [RYOKO_IDLE, RYOKO_WALK]) {
      this.load.spritesheet(texture, `${ART_PATH}${texture}.png`, {
        frameWidth: FRAME_SIZE,
        frameHeight: FRAME_SIZE,
      });
    }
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
    this.textures.get(RYOKO_IDLE).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get(RYOKO_WALK).setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const frame of Object.values(FACING)) {
      this.anims.create({
        key: `${RYOKO_WALK}-${frame}`,
        frames: [
          { key: RYOKO_WALK, frame },
          { key: RYOKO_IDLE, frame },
          { key: RYOKO_WALK, frame: frame + Object.keys(FACING).length },
          { key: RYOKO_IDLE, frame },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }
    this.player = this.physics.add.sprite(GAME_W / 2, GAME_H * 0.8, RYOKO_IDLE, this.facing)
      .setOrigin(0.5, FOOT_Y / FRAME_SIZE)
      .setScale(2)
      .setDepth(10);
    this.player.setCollideWorldBounds(true);
    this.player.setCircle(FOOT_RADIUS, FRAME_SIZE / 2 - FOOT_RADIUS, FOOT_Y - FOOT_RADIUS);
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
      worldX = hit.sprite.x;
      worldY = hit.sprite.y;
    }
    this.moveTarget = new Phaser.Math.Vector2(clampX(worldX), clampY(worldY));
  }

  rebuild(): void {
    if (!this.player) return;
    this.moveTarget = null;
    this.showIdle();
    this.clearRoom(true);
    this.layoutRoom(false);
  }

  refreshHotspots(): void {
    if (!this.player) return;
    this.clearRoom(false);
    this.layoutRoom(true);
  }

  update(): void {
    if (!this.player?.body) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (this.runtime.busy) {
      body.setVelocity(0);
      this.showIdle();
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
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    const len = Math.hypot(vx, vy);
    if (len) {
      body.setVelocity((vx / len) * SPEED, (vy / len) * SPEED);
      this.facing = Math.abs(vx) > Math.abs(vy)
        ? (vx < 0 ? FACING.left : FACING.right)
        : (vy < 0 ? FACING.up : FACING.down);
      const horizontalBlocked = vx === 0 || (vx < 0 ? body.blocked.left : body.blocked.right);
      const verticalBlocked = vy === 0 || (vy < 0 ? body.blocked.up : body.blocked.down);
      if (horizontalBlocked && verticalBlocked) this.showIdle();
      else this.player.play(`${RYOKO_WALK}-${this.facing}`, true);
    } else {
      body.setVelocity(0);
      this.showIdle();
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

  private showIdle(): void {
    if (this.player.anims.isPlaying) this.player.stop();
    if (this.player.texture.key !== RYOKO_IDLE || Number(this.player.frame.name) !== this.facing) {
      this.player.setTexture(RYOKO_IDLE, this.facing);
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
        if (s.hitArea?.contains(worldX, worldY)) return true;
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
    const art = this.textures.exists(ctx.locationId) ? ROOM_ART[ctx.locationId] : undefined;

    if (!keepPlayer) {
      this.cameras.main.setBackgroundColor(ctx.wall);
      if (art) {
        this.scenery.push(this.add.image(0, 0, ctx.locationId).setOrigin(0));
        for (const [x, y, width, height] of art.obstacles) {
          const obstacle = this.add.zone(x + width / 2, y + height / 2, width, height);
          this.walls.add(obstacle);
        }
      } else {
        this.scenery.push(this.add.rectangle(
          GAME_W / 2, GAME_H / 2, GAME_W - WALL * 2, GAME_H - WALL * 2, ctx.floor,
        ));
      }
      this.player.body?.reset(innerX(ctx.spawn.x), innerY(ctx.spawn.y));
    }

    for (const placed of ctx.placed) {
      if (placed.kind === "prop" && (art || keepPlayer)) continue;
      this.drawPlaced(placed, ctx.accent, art?.markers[placed.slot]);
    }

    this.runtime.ui.setScene(ctx.title, ctx.locationName);
    this.runtime.ui.setObjective(this.runtime.state.objective || ctx.objective);
  }

  private drawPlaced(
    placed: PlacedObject,
    accent: number,
    marker?: RoomMarker,
  ): void {
    const x = marker?.x ?? innerX(placed.x);
    const y = marker?.y ?? innerY(placed.y);
    const kind = placed.kind;
    const w = marker ? 8 : kind === "exit" ? 40 : kind === "npc" ? 54 : kind === "prop" ? 86 : 70;
    const h = marker ? 8 : kind === "exit" ? 64 : kind === "npc" ? 48 : kind === "prop" ? 28 : 36;
    const base =
      marker ? 0xffe8b5 : kind === "exit" ? accent : kind === "npc" ? 0xb08a7a : kind === "prop" ? 0x4a524c : 0x6d7c88;
    const active = placed.active;
    const fillAlpha = kind === "prop" ? 0.16 : active ? 0.58 : 0.2;
    const furniture = this.add.rectangle(x, marker ? y : y + 10, w, h, active ? base : 0x3a3a38, fillAlpha);
    furniture.setStrokeStyle(kind === "prop" ? 1 : 2, active ? 0xf2ead8 : 0x6a6560, active ? 0.35 : 0.2);
    furniture.setDepth(kind === "prop" ? 1 : 2);

    if (kind === "prop") {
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
      .text(x, y - (marker ? 11 : 28), placed.label, {
        fontFamily: '"Noto Sans SC","Microsoft YaHei",sans-serif',
        fontSize: "13px",
        color: active ? "#f4efe6" : marker ? "#c3b9aa" : "#8a8478",
        align: "center",
        backgroundColor: marker ? "#302a29" : undefined,
        padding: marker ? { x: 6, y: 3 } : undefined,
      })
      .setOrigin(0.5, marker ? 1 : 0.5)
      .setDepth(marker ? 11 : 4)
      .setAlpha(marker && !active ? 0.7 : 1);
    const data: Hotspot =
      placed.hotspot ?? {
        id: placed.slot,
        label: placed.label,
        x: placed.x,
        y: placed.y,
        kind,
      };
    const hitArea = marker?.hitArea && new Phaser.Geom.Rectangle(...marker.hitArea);
    this.spots.push({ sprite: furniture, label, data, slot: placed.slot, active, hitArea });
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
