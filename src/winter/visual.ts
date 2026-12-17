import type { Art } from "./story";
import { url } from "./sound";

export const lettering = `<svg class="script" viewBox="0 0 245 70" aria-label="Calling You" role="img" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
<g transform="rotate(-5 120 35)">
<path d="M41 21C62 -7 22 6 9 36C-6 70 35 50 46 34 M53 33C55 26 44 32 40 41S43 48 54 32C45 50 53 47 63 34C78 16 83 1 73 14C62 29 48 63 74 34C96 9 91 0 80 22C66 49 70 53 91 32C78 53 95 44 105 31L97 45Q120 20 113 35C103 56 122 39 128 33 M95 24L94 25 M137 33C138 24 121 36 122 44Q124 48 138 31C131 44 119 69 110 62C105 56 131 48 149 36"/>
<path d="M154 20C163 3 164 15 162 30S182 14 187 10C175 27 165 54 151 61Q141 64 145 56C150 47 179 45 188 35C180 36 176 50 185 45C195 38 194 26 188 32Q183 39 200 35C184 56 202 46 212 33C197 56 217 43 225 38Q234 33 242 34"/>
</g></svg>`;

const scene = document.querySelector("#scenery")!;
const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
let current: Art,
  last = 0,
  motion = true;
const flakes = Array.from({ length: 94 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: Math.random() ** 3 * 2.7 + 0.5,
  a: Math.random() * 6.28,
}));
function paint(t: number) {
  if (!motion) return;
  requestAnimationFrame(paint);
  if (t - last < 28) return;
  const dt = Math.min(t - last, 60);
  last = t;
  const w = canvas.width,
    h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const outside = ["cover", "snow", "street", "stop", "boy"].includes(current);
  ctx.fillStyle = outside ? "#fff9ea" : "#ffe1af";
  for (const f of flakes.slice(0, outside ? 94 : 26)) {
    f.a += dt * 0.0008;
    f.y = (1 + f.y + (dt * (f.r + 0.4) * (outside ? 0.018 : -0.004)) / h) % 1;
    f.x = (1 + f.x + (dt * (Math.cos(f.a) * 0.009 - 0.011 * f.r)) / w) % 1;
    ctx.globalAlpha = (0.56 + 0.28 * Math.cos(f.a)) * (outside ? 1 : 0.54);
    ctx.beginPath();
    ctx.arc(w * f.x, h * f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
resize();
addEventListener("resize", resize);
requestAnimationFrame(paint);
export function animate(enabled: boolean) {
  document.body.classList.toggle("still", !enabled);
  if (enabled && !motion) requestAnimationFrame(paint);
  motion = enabled;
  if (!motion) resize();
}
export function showArt(art: Art) {
  if (current === art) return;
  current = art;
  document.body.dataset.art = art;
  const old = scene.lastElementChild;
  const shot = document.createElement("div");
  shot.style.backgroundImage = 'url("' + url(art + ".webp") + '")';
  scene.append(shot);
  setTimeout(() => old?.remove(), 900);
}
