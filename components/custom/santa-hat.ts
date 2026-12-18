import { mulberry32 } from "./seeded-random";

// Seasonal santa hat for the hero wordmark, painted on a 2D canvas in the same crayon /
// brush style as HomeHeroTree. The fur brim follows the letter's outer curve (treated as
// an ellipse) so the hat wraps the glyph instead of balancing on it; the cap drapes to
// the right and its pompom hangs by the letter's shoulder. A faint shadow is painted onto
// the letter only, just under the brim.

const COLORS = {
  red: "#d2393f",
  redDark: "#a5262f",
  redLight: "#e8625d",
  fur: "#f4efe6",
  furWhite: "#ffffff",
  furShade: "#d6cfc8",
  shadow: "rgba(16, 60, 40, 0.22)",
};

type P = [number, number];
export type GlyphBox = { cx: number; cy: number; rx: number; ry: number };

const BRIM_FROM = -Math.PI * 0.86; // left end of the brim (angle on the glyph ellipse)
const BRIM_TO = -Math.PI * 0.16; // right end

function onEllipse(b: GlyphBox, angle: number, grow: number): P {
  return [b.cx + (b.rx + grow) * Math.cos(angle), b.cy + (b.ry + grow) * Math.sin(angle)];
}

function ellipseRun(b: GlyphBox, grow: number, from: number, to: number, steps = 40): P[] {
  return Array.from({ length: steps + 1 }, (_, i) => onEllipse(b, from + ((to - from) * i) / steps, grow));
}

function cubicRun(p0: P, p1: P, p2: P, p3: P, steps = 24): P[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [
      k[0] * p0[0] + k[1] * p1[0] + k[2] * p2[0] + k[3] * p3[0],
      k[0] * p0[1] + k[1] * p1[1] + k[2] * p2[1] + k[3] * p3[1],
    ] as P;
  });
}

function toPath(points: P[]) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}

function stroke(
  ctx: CanvasRenderingContext2D,
  from: P,
  to: P,
  bend: number,
  width: number,
  color: string,
  alpha = 1,
) {
  const mx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * bend;
  const my = (from[1] + to[1]) / 2 + (to[0] - from[0]) * bend;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(mx, my, to[0], to[1]);
  ctx.stroke();
}

/** Paints the hat onto the glyph described by `b` (canvas px). */
export function drawSantaHat(ctx: CanvasRenderingContext2D, b: GlyphBox) {
  const rand = mulberry32(1224);
  const u = b.rx;
  const t = 0.26 * u; // brim thickness
  const inner = -0.05 * u; // brim's inner edge sits just inside the letter
  const top = b.cy - b.ry - t;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1. Shadow under the brim — onto the letter's pixels only.
  ctx.globalCompositeOperation = "source-atop";
  const shadow = toPath([
    ...ellipseRun(b, inner + 0.02 * u, BRIM_FROM + 0.05, BRIM_TO - 0.05),
    ...ellipseRun(b, inner - 0.13 * u, BRIM_TO - 0.12, BRIM_FROM + 0.12),
  ]);
  ctx.fillStyle = COLORS.shadow;
  ctx.fill(shadow);
  ctx.globalCompositeOperation = "source-over";

  // 2. Cap: rises from the brim, peaks, drapes right to a tip past the brim's end.
  const base = ellipseRun(b, t * 0.55, BRIM_FROM + 0.12, BRIM_TO - 0.08, 24);
  const start = base[0];
  const end = base[base.length - 1];
  const tip: P = [b.cx + 1.0 * u, b.cy - 0.22 * b.ry];
  const outline: P[] = [
    ...cubicRun(start, [start[0] - 0.02 * u, top - 0.5 * u], [b.cx + 0.05 * u, top - 0.66 * u], [b.cx + 0.42 * u, top - 0.56 * u]),
    ...cubicRun([b.cx + 0.42 * u, top - 0.56 * u], [b.cx + 0.88 * u, top - 0.42 * u], [b.cx + 1.08 * u, b.cy - 0.72 * b.ry], tip),
    ...cubicRun(tip, [b.cx + 0.86 * u, b.cy - 0.5 * b.ry], [b.cx + 0.8 * u, top + 0.12 * u], end),
  ];
  const cap = toPath([...outline, ...base.slice().reverse()]);
  ctx.fillStyle = COLORS.red;
  ctx.fill(cap);

  ctx.save();
  ctx.clip(cap);
  for (let i = 0; i < 110; i += 1) {
    const x = b.cx - 1.0 * u + rand() * 2.2 * u;
    const y = top - 0.7 * u + rand() * (b.cy - top + 0.7 * u);
    const drape = x > b.cx + 0.5 * u;
    const len = u * (0.1 + rand() * 0.16);
    const angle = drape ? 1.2 + rand() * 0.35 : -0.95 + (rand() - 0.5) * 0.6;
    const pick = rand();
    const color = pick < 0.45 ? COLORS.redDark : pick < 0.75 ? COLORS.redLight : COLORS.red;
    stroke(
      ctx,
      [x, y],
      [x + Math.cos(angle) * len, y + Math.sin(angle) * len],
      (rand() - 0.5) * 0.4,
      u * (0.035 + rand() * 0.025),
      color,
      0.55 + rand() * 0.35,
    );
  }
  ctx.restore();

  // Crayon edge along the cap outline.
  for (let i = 0; i < 40; i += 1) {
    const k = Math.floor(rand() * (outline.length - 3));
    stroke(ctx, outline[k], outline[k + 2], (rand() - 0.5) * 0.3, u * (0.02 + rand() * 0.015), rand() < 0.5 ? COLORS.red : COLORS.redDark, 0.9);
  }

  // 3. Fur brim: a base band, shade dabs on the inner side, bright dabs on top.
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.fur;
  ctx.fill(
    toPath([
      ...ellipseRun(b, t - 0.03 * u, BRIM_FROM + 0.04, BRIM_TO - 0.04),
      ...ellipseRun(b, inner + 0.03 * u, BRIM_TO - 0.04, BRIM_FROM + 0.04),
    ]),
  );
  const dabs = (count: number, near: number, far: number, size: number, shade: boolean) => {
    for (let i = 0; i < count; i += 1) {
      const p = onEllipse(b, BRIM_FROM + rand() * (BRIM_TO - BRIM_FROM), near + rand() * (far - near));
      const angle = rand() * Math.PI * 2;
      const len = u * size * (0.5 + rand());
      const pick = rand();
      const color = shade ? COLORS.furShade : pick < 0.55 ? COLORS.fur : COLORS.furWhite;
      stroke(ctx, p, [p[0] + Math.cos(angle) * len, p[1] + Math.sin(angle) * len], (rand() - 0.5) * 0.6, u * size * (0.6 + rand() * 0.3), color, 0.95);
    }
  };
  dabs(30, inner, t * 0.45, 0.05, true);
  dabs(80, inner + 0.03 * u, t, 0.055, false);

  // 4. Pompom hanging from the tip.
  const pom: P = [tip[0] + 0.02 * u, tip[1] + 0.12 * u];
  const pomR = 0.16 * u;
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.fur;
  ctx.beginPath();
  ctx.arc(pom[0], pom[1], pomR * 0.85, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 40; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = pomR * Math.sqrt(rand()) * 0.85;
    const p: P = [pom[0] + Math.cos(a) * r, pom[1] + Math.sin(a) * r];
    const angle = rand() * Math.PI * 2;
    const len = u * 0.045 * (0.5 + rand());
    const shade = p[1] > pom[1] + pomR * 0.3 && rand() < 0.6;
    const color = shade ? COLORS.furShade : rand() < 0.5 ? COLORS.fur : COLORS.furWhite;
    stroke(ctx, p, [p[0] + Math.cos(angle) * len, p[1] + Math.sin(angle) * len], (rand() - 0.5) * 0.6, u * 0.045 * (0.6 + rand() * 0.3), color, 0.95);
  }

  ctx.restore();
}
