// Seasonal tree for the free space at the hero's bottom right: a hand-painted look built from short drooping
// brush strokes in a few greens, red ribbon bows and soft pink baubles. The strokes come
// from a fixed seed, so server and client render the same SVG. Decorative only.
import { mulberry32 } from "./seeded-random";

const VB_W = 240;
const VB_H = 330;
const APEX_Y = 34;
const BASE_Y = 304;
const MAX_HALF = 106;
const TIERS = 5;

const COLORS = {
  base: "#5f9a4b",
  dark: "#3c7a33",
  deep: "#2f6a2b",
  light: "#8fbf6b",
  speck: "#cfe5b4",
  ribbon: "#d8343f",
  bauble: "#f3b6a6",
};

/** Half-width of the tree at height t (0 = apex, 1 = base), with tiered flare. */
function halfWidth(t: number) {
  const tier = (t * TIERS) % 1;
  return MAX_HALF * (0.06 + 0.94 * t) * (0.82 + 0.22 * tier);
}

const yAt = (t: number) => APEX_Y + (BASE_Y - APEX_Y) * t;
const r1 = (v: number) => Math.round(v * 10) / 10;

function buildTree() {
  const rand = mulberry32(1225);

  // Soft silhouette under the strokes.
  const right: string[] = [];
  const left: string[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const t = i / 60;
    const w = halfWidth(t) * 0.88;
    right.push(`${r1(VB_W / 2 + w)} ${r1(yAt(t))}`);
    left.unshift(`${r1(VB_W / 2 - w)} ${r1(yAt(t))}`);
  }
  const silhouette = `M${VB_W / 2} ${APEX_Y - 4} L${right.join(" L")} L${left.join(" L")} Z`;

  // Drooping branch strokes, grouped by colour/width so each group is one <path>.
  const groups: Record<string, string[]> = {};
  const add = (key: string, d: string) => (groups[key] ??= []).push(d);
  const strokeRows = 64;
  for (let row = 0; row < strokeRows; row += 1) {
    const t = 0.03 + (row / (strokeRows - 1)) * 0.97;
    const w = halfWidth(t);
    const perRow = 2 + Math.round(t * 7);
    for (let k = 0; k < perRow; k += 1) {
      const side = rand() < 0.5 ? -1 : 1;
      const start = rand() * w * 0.75;
      const len = w * (0.25 + rand() * 0.35) + 4;
      const angle = (18 + rand() * 30) * (Math.PI / 180);
      const x0 = VB_W / 2 + side * start;
      const y0 = yAt(t) + (rand() - 0.5) * 4;
      let x1 = x0 + side * Math.cos(angle) * len;
      const y1 = y0 + Math.sin(angle) * len * 0.75;
      const limit = halfWidth(Math.min(1, (y1 - APEX_Y) / (BASE_Y - APEX_Y))) * 1.06;
      x1 = VB_W / 2 + side * Math.min(Math.abs(x1 - VB_W / 2), limit);
      const bend = (rand() - 0.3) * 5;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2 - bend;
      const pick = rand();
      const color = pick < 0.42 ? "dark" : pick < 0.62 ? "deep" : pick < 0.9 ? "base" : "light";
      const width = rand() < 0.5 ? 5 : 7;
      add(`${color}:${width}`, `M${r1(x0)} ${r1(y0)}Q${r1(cx)} ${r1(cy)} ${r1(x1)} ${r1(y1)}`);
    }
  }

  // Light flecks, like dry-brush highlights.
  const flecks: string[] = [];
  for (let i = 0; i < 70; i += 1) {
    const t = 0.1 + rand() * 0.88;
    const w = halfWidth(t) * 0.8;
    const x = VB_W / 2 + (rand() * 2 - 1) * w;
    const y = yAt(t);
    flecks.push(`M${r1(x)} ${r1(y)}l${r1(1 + rand() * 3)} ${r1(0.6 + rand())}`);
  }

  return { silhouette, groups, flecks: flecks.join("") };
}

const TREE = buildTree();

// Ornament layout as (offset across the half-width, height) pairs.
const BOWS: [number, number, number][] = [
  [0.52, 0.22, 1],
  [-0.62, 0.34, 1],
  [0.02, 0.5, 1.05],
  [0.7, 0.54, 1],
  [-0.68, 0.76, 1.05],
  [0.7, 0.79, 1.05],
  [0.02, 0.86, 1.05],
];
const BAUBLES: [number, number][] = [
  [0.32, 0.13],
  [-0.55, 0.21],
  [0.05, 0.34],
  [0.46, 0.38],
  [-0.5, 0.53],
  [0.36, 0.6],
  [-0.62, 0.66],
  [0.78, 0.67],
  [0.1, 0.71],
  [-0.66, 0.92],
  [0.55, 0.93],
];

const place = (u: number, t: number): [number, number] => [
  VB_W / 2 + u * halfWidth(t),
  yAt(t),
];

function Bow({ x, y, s }: { x: number; y: number; s: number }) {
  const p = (dx: number, dy: number) => `${r1(x + dx * s)} ${r1(y + dy * s)}`;
  return (
    <g fill="none" stroke={COLORS.ribbon} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2 * s}>
      <path d={`M${p(0, 0)}C${p(-4, -6)} ${p(-11, -6)} ${p(-11, -1)}C${p(-11, 3)} ${p(-5, 3)} ${p(0, 0)}`} />
      <path d={`M${p(0, 0)}C${p(4, -6)} ${p(11, -6)} ${p(11, -1)}C${p(11, 3)} ${p(5, 3)} ${p(0, 0)}`} />
      <path d={`M${p(-0.5, 0.5)}C${p(-2, 4)} ${p(-3, 8)} ${p(-6, 12)}`} />
      <path d={`M${p(0.5, 0.5)}C${p(2, 4)} ${p(4, 7)} ${p(5, 12)}`} />
      <circle cx={x} cy={y} r={1.6 * s} fill={COLORS.ribbon} stroke="none" />
    </g>
  );
}

export function HomeHeroTree({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMax meet"
      className={`hero-stat-reveal ${className ?? ""}`}
      style={{ animationDelay: "calc(var(--home-entrance-delay, 0ms) + 900ms)" }}
    >
      <defs>
        {/* Rough, crayon-like edges. */}
        <filter id="hero-tree-brush" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
      </defs>
      <g filter="url(#hero-tree-brush)">
        <path d={TREE.silhouette} fill={COLORS.base} />
        {Object.entries(TREE.groups).map(([key, ds]) => {
          const [color, width] = key.split(":");
          return (
            <path
              key={key}
              d={ds.join("")}
              fill="none"
              stroke={COLORS[color as keyof typeof COLORS]}
              strokeWidth={Number(width)}
              strokeLinecap="round"
            />
          );
        })}
        <path d={TREE.flecks} fill="none" stroke={COLORS.speck} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      </g>
      {BAUBLES.map(([u, t]) => {
        const [x, y] = place(u, t);
        return <circle key={`${u}:${t}`} cx={r1(x)} cy={r1(y)} r="4.2" fill={COLORS.bauble} />;
      })}
      {BOWS.map(([u, t, s]) => {
        const [x, y] = place(u, t);
        return <Bow key={`${u}:${t}`} x={x} y={y} s={s} />;
      })}
      <Bow x={VB_W / 2} y={APEX_Y - 8} s={1.45} />
    </svg>
  );
}
