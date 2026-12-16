export const GROUND = 266;
export const SCENE_HEIGHT = 330;
export const SIZE = 30;
export const START = 38;
export const FINISH = 2820;
export const STEP = 1 / 120;

const FLOOR_HEIGHT = 58;
export type Obstacle = { x: number; w: number; h: number } & (
  { kind: "block" } | { kind: "spike"; raised?: number }
);
const block = (x: number, w: number, floors: 1 | 2): Obstacle => ({ kind: "block", x, w, h: floors * FLOOR_HEIGHT });
const roofSpike = (x: number): Obstacle => ({ kind: "spike", x, w: 45, h: 44, raised: FLOOR_HEIGHT * 2 });

export const COURSE: Obstacle[] = [
  { kind: "spike", x: 306, w: 43, h: 42 },
  block(600, 110, 1),
  block(750, 250, 2),
  roofSpike(925),
  { kind: "spike", x: 1180, w: 48, h: 46 },
  block(1450, 125, 1),
  block(1620, 250, 2),
  roofSpike(1795),
  { kind: "spike", x: 2110, w: 45, h: 45 },
  { kind: "spike", x: 2155, w: 45, h: 45 },
  block(2470, 100, 1),
];

export type Runner = { x: number; y: number; vy: number; grounded: boolean };
export function newRunner(): Runner {
  return { x: START, y: GROUND - SIZE, vy: 0, grounded: true };
}

export function advance(runner: Runner, jump: boolean, obstacles: readonly Obstacle[] = COURSE) {
  const oldX = runner.x;
  const oldBottom = runner.y + SIZE;
  if (jump && runner.grounded) runner.vy = -535;
  runner.vy += 1260 * STEP;
  runner.x = Math.min(FINISH, runner.x + 222 * STEP);
  runner.y += runner.vy * STEP;
  runner.grounded = false;

  for (const obstacle of obstacles) {
    const { x, w, h, kind } = obstacle;
    if (runner.x > x + w || runner.x + SIZE < x) continue;
    const base = kind === "spike" ? GROUND - (obstacle.raised ?? 0) : GROUND;
    const top = base - h;
    const bottom = runner.y + SIZE;
    if (kind === "spike") {
      if (bottom < top || runner.y > base) continue;
      const center = x + w / 2;
      const radius = (w / 2) * Math.min(1, (bottom - top) / h);
      if (runner.x <= center + radius && runner.x + SIZE >= center - radius) return "spike";
    } else if (bottom >= top && runner.y < GROUND) {
      const landing = runner.vy >= 0 && oldBottom <= top + 1e-6;
      const crossX = landing ? oldX + (runner.x - oldX) * Math.max(0, top - oldBottom) / Math.max(1e-6, bottom - oldBottom) : oldX;
      if (landing && crossX + SIZE >= x && crossX <= x + w) {
        runner.y = top - SIZE;
        runner.vy = 0;
        runner.grounded = true;
      } else if (bottom > top + 1e-6 && runner.x < x + w && runner.x + SIZE > x) {
        return "block";
      }
    }
  }

  if (runner.y + SIZE >= GROUND) {
    runner.y = GROUND - SIZE;
    runner.vy = 0;
    runner.grounded = true;
  }
  return null;
}

export function drawCourse(ctx: CanvasRenderingContext2D, width: number, runner: Runner, won: boolean) {
  const camera = Math.max(0, runner.x - Math.min(126, width * 0.24));
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  rect("#252057", 0, 0, width, SCENE_HEIGHT);
  for (let x = -(camera * 0.3 % 28); x < width; x += 28) {
    for (let y = 18; y < GROUND; y += 28) rect("#454076", x, y, 1, 1);
  }
  for (let i = 0; i < Math.ceil(width / 125) + 2; i++) {
    const x = i * 125 - (camera * .4 % 125) - 125;
    rect("#302a63", x, GROUND - 58, 54, 58);
    rect("#302a63", x + 11, GROUND - 74, 31, 16);
    rect("#342e69", x + 59, GROUND - 34, 53, 34);
  }
  rect("#1c1843", 0, GROUND, width, 64);
  rect("#b0f3d6", 0, GROUND, width, 3);
  for (let x = -(camera % 32); x < width; x += 32) {
    rect("#3c3766", x, GROUND + 13, 13, 2);
    rect("#302b53", x + 12, GROUND + 30, 15, 2);
  }
  for (const item of COURSE) {
    const x = item.x - camera;
    if (x + item.w < 0 || x > width) continue;
    if (item.kind === "block") {
      for (let level = 1; level * FLOOR_HEIGHT <= item.h; level++) {
        const y = GROUND - level * FLOOR_HEIGHT;
        rect("#56cbb2", x, y, item.w, FLOOR_HEIGHT);
        rect(level * FLOOR_HEIGHT === item.h ? "#b0f3d6" : "#78d6c3", x, y, item.w, 5);
        rect("#359d94", x + 5, y + 10, item.w - 10, FLOOR_HEIGHT - 15);
        for (let stripe = x + 11; stripe < x + item.w - 6; stripe += 12) rect("#48afa1", stripe, y + 15, 3, FLOOR_HEIGHT - 27);
      }
    } else {
      const base = GROUND - (item.raised ?? 0);
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x + item.w / 2, base - item.h);
      ctx.lineTo(x + item.w, base);
      ctx.closePath();
      ctx.fillStyle = "#ff8d89";
      ctx.fill();
      ctx.strokeStyle = "#ffc0ab";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const finishX = FINISH - camera;
  if (finishX < width + 12) {
    const flagY = GROUND - 121;
    rect("#b0f3d6", finishX, flagY, 5, 121);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      rect((row + col) % 2 ? "#5d558c" : "#f6ffec", finishX + 5 + col * 8, flagY + row * 8, 8, 8);
    }
  }
  const x = runner.x - camera;
  rect("#66554d", x + 4, runner.y + 5, SIZE, SIZE - 5);
  rect("#ffdf7b", x, runner.y, SIZE, SIZE);
  rect("#ffedaa", x, runner.y, SIZE, 4);
  rect("#32254e", x + 12, runner.y + 10, 3, won ? 2 : 6);
  rect("#32254e", x + 21, runner.y + 10, 3, won ? 2 : 6);
  rect("#32254e", x + 15, runner.y + 21, 8, 2);
  if (won) {
    const colors = ["#ffdf7b", "#ff9ca4", "#a5efd0"];
    for (let i = 0; i < 16; i++) {
      const sx = 0.08 * width + ((i * 37) % 83) * width / 100;
      const sy = 26 + (i * 61) % 177;
      rect(colors[i % colors.length], sx, sy, i % 2 ? 3 : 7, i % 2 ? 7 : 3);
    }
  }
}
