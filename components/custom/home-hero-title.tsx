"use client";

import { useEffect, useRef } from "react";
import { useHomeEntranceDone } from "./use-home-entrance-done";
import styles from "./home-hero-title.module.css";
import { drawSantaHat } from "./santa-hat";

// Lusion "about" wordmark (AboutWhoLogo shader), rebuilt on a 2D canvas. The hand-lettered
// CNU artwork (Figma "27-winter" › CNU: letters over a mint extrusion) is drawn once
// offscreen, then copied back one pixel column at a time so every column
// can follow the shader's per-vertex maths — smooth curves, no stepped slices:
//   ratio(x, y) = easeOutBack(clamp(show * 2.2 - x - 0.2 * y))
//   offset      = (1 - ratio) * (height + min(height * 1.1, 100px))   (pushed below)
// x runs 0→1 across the word and y 0→1 from the glyph bottom to its top, so a column's
// top trails its bottom and the letters squash and stretch as they rise. `show` goes
// 0→1 in one second. The wordmark then stays put on scroll, like the rest of the hero.
const SHOW_SECONDS = 1;
const PAD = 0.35; // extra room above/below the line box for glyph overflow (× height)
const HAT_PAD = 0.6; // more room above when a santa hat sits on a letter
// Artwork in the Figma frame's coordinates (union box 646.49 × 393.3), one file per letter
// and layer so the letters can be spaced a little wider than drawn (LETTER_GAP each).
const LETTER_GAP = 14;
const SHADOW = { x: 0, y: 2.31, w: 638.573, h: 390.987 };
const INK = { x: 22.61, y: 0, w: 623.883, h: 377.108 };
const LETTERS = ["c", "n", "u"] as const;
const WORDMARK = {
  width: 646.49 + LETTER_GAP * (LETTERS.length - 1),
  height: 393.3,
  // Shadows first, then the letters over them (as layered in Figma).
  layers: [
    ...LETTERS.map((l, i) => ({ src: `/hero/cnu-${l}-shadow.svg`, ...SHADOW, shift: i * LETTER_GAP })),
    ...LETTERS.map((l, i) => ({ src: `/hero/cnu-${l}-letters.svg`, ...INK, shift: i * LETTER_GAP })),
  ],
  // Ink box of the "C", which wears the seasonal hat.
  c: { x: 23.4, y: 0.2, w: 168.1, h: 376.4 },
};

let artwork: Promise<HTMLImageElement[]> | null = null;
function loadArtwork() {
  artwork ??= Promise.all(
    WORDMARK.layers.map(
      (layer) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = layer.src;
        }),
    ),
  ).catch((error) => {
    artwork = null;
    throw error;
  });
  return artwork;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
// cubicBezier(0, 1.3, 1.1, 1, t) exactly as the shader evaluates it
function easeOutBack(t: number) {
  const c = 1.3 * 3;
  const b = (1.1 - 1.3) * 3 - c;
  const a = 1 - c - b;
  return a * t * t * t + b * t * t + c * t;
}

export function HomeHeroTitle({
  text,
  santaHat,
}: {
  text: string;
  /** Seasonal: put a santa hat on the "C". */
  santaHat?: boolean;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entranceDone = useHomeEntranceDone();

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !ctx || !entranceDone) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const source = document.createElement("canvas");
    const sctx = source.getContext("2d");
    if (!sctx) return;

    let width = 0; // css px of the line box
    let height = 0;
    let pad = 0;
    let below = 0; // room under the box for the rise (css px)
    let drop = 0; // how far a column starts below its place before rising (css px)
    let dpr = 1;
    let show = reduced ? 1 : 0;
    let last = 0;
    let frame = 0;
    let visible = true;
    let disposed = false;
    let images: HTMLImageElement[] = [];

    // Draw the artwork once at the box's size.
    const layout = () => {
      width = root.offsetWidth;
      height = root.offsetHeight;
      pad = Math.ceil(height * (santaHat ? HAT_PAD : PAD));
      // A hat reaches `pad` above the letters, so start that much lower before rising.
      drop = height + Math.min(height * 1.1, 100) + (santaHat ? pad : 0);
      below = Math.ceil(drop);
      dpr = Math.min(2, window.devicePixelRatio || 1);

      const sourceH = height + pad * 2;
      const scale = width / WORDMARK.width;
      source.width = Math.ceil(width * dpr);
      source.height = Math.ceil(sourceH * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, width, sourceH);
      WORDMARK.layers.forEach((layer, i) => {
        const image = images[i];
        if (image) {
          sctx.drawImage(image, (layer.x + layer.shift) * scale, pad + layer.y * scale, layer.w * scale, layer.h * scale);
        }
      });
      if (santaHat) {
        // The C is tall and narrow: fit the hat to the round of its top, not the whole glyph.
        const rx = (WORDMARK.c.w / 2) * scale;
        const ry = rx * 1.15;
        drawSantaHat(sctx, {
          cx: (WORDMARK.c.x + WORDMARK.c.w / 2) * scale,
          cy: pad + WORDMARK.c.y * scale + ry,
          rx,
          ry,
        });
      }

      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil((pad + height + below) * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${pad + height + below}px`;
      canvas.style.top = `${-pad}px`;
    };

    const render = () => {
      const ratio = show;
      const offset = drop;
      const sourceH = height + pad * 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const columns = source.width;
      const glyphBottom = (pad + height) * dpr; // y of the line-box bottom in the canvas
      for (let col = 0; col < columns; col += 1) {
        const x = (col + 0.5) / columns;
        const bottom = (1 - easeOutBack(clamp01(ratio * 2.2 - x))) * offset;
        const top = (1 - easeOutBack(clamp01(ratio * 2.2 - x - 0.2))) * offset;
        // Anchor the column at the line-box bottom; stretch so its top follows `top`.
        const scale = height > 0 ? Math.max(0, 1 - (top - bottom) / height) : 1;
        const destH = sourceH * dpr * scale;
        const destBottom = glyphBottom + bottom * dpr + pad * dpr * scale;
        if (destBottom - destH > canvas.height || destH < 0.5) continue;
        ctx.drawImage(source, col, 0, 1, source.height, col, destBottom - destH, 1, destH);
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      show = Math.min(1, show + dt / SHOW_SECONDS);
      render();
      const settled = show >= 1;
      if (!settled && visible) frame = requestAnimationFrame(tick);
      else last = 0;
    };

    const request = () => {
      if (!frame && visible && !disposed) frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      layout();
      render();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) request();
    });

    loadArtwork().then((loaded) => {
      if (disposed) return;
      images = loaded;
      layout();
      render();
      root.dataset.ready = "";
      resize.observe(root);
      observer.observe(root);
      request();
    }, () => undefined);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
    };
  }, [entranceDone, text, santaHat]);

  return (
    <span ref={rootRef} className={styles.title}>
      <span className="sr-only">{text}</span>
      {/* Keeps the h1's size (the artwork's aspect ratio); the canvas draws over it. */}
      <span aria-hidden="true" className={styles.sizer} />
      <canvas ref={canvasRef} aria-hidden="true" className={styles.canvas} />
    </span>
  );
}
