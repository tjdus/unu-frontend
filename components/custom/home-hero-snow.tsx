"use client";

import { useEffect, useRef } from "react";
import { useHomeEntranceDone } from "./use-home-entrance-done";

// Quiet snowfall behind the hero text. One small 2D canvas, a few dozen dots, paused
// off-screen / in background tabs, and not rendered at all under reduced motion.
const FLAKE_AREA = 26_000; // css px² per flake
const MIN_FLAKES = 18;
const MAX_FLAKES = 64;
const FADE_IN_SECONDS = 2.5;

type Flake = {
  x: number;
  y: number;
  r: number;
  speed: number; // px/s
  sway: number; // px
  phase: number;
  freq: number;
  alpha: number;
};

export function HomeHeroSnow({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entranceDone = useHomeEntranceDone();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !entranceDone) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flakes: Flake[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let inView = true;
    let color = "#dcebd2";

    const makeFlake = (y: number): Flake => ({
      x: Math.random() * width,
      y,
      r: 0.7 + Math.random() * 1.5,
      speed: 14 + Math.random() * 26,
      sway: 6 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      freq: 0.25 + Math.random() * 0.5,
      alpha: 0.25 + Math.random() * 0.45,
    });

    const resize = () => {
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      color = getComputedStyle(canvas).color || color;
      const count = Math.round(
        Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, (width * height) / FLAKE_AREA)),
      );
      while (flakes.length < count) flakes.push(makeFlake(Math.random() * height));
      flakes.length = count;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const fade = Math.min(1, elapsed / FADE_IN_SECONDS);
      for (const f of flakes) {
        ctx.globalAlpha = f.alpha * fade;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      elapsed += dt;
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += f.freq * dt * Math.PI * 2 * 0.25;
        if (f.y - f.r > height) Object.assign(f, makeFlake(-f.r - Math.random() * 20));
      }
      draw();
      schedule();
    };

    const schedule = () => {
      if (frame || !inView || document.hidden || motionQuery.matches) {
        if (!inView || document.hidden) last = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };

    const onMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        ctx.clearRect(0, 0, width, height);
      } else schedule();
    };
    const onVisibility = () => (document.hidden ? stop() : schedule());

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (!motionQuery.matches) draw();
    });
    const viewObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) schedule();
      else stop();
    });

    resize();
    resizeObserver.observe(canvas);
    viewObserver.observe(canvas);
    motionQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      stop();
      resizeObserver.disconnect();
      viewObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibility);
      flakes = [];
    };
  }, [entranceDone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full motion-reduce:hidden ${className ?? ""}`}
    />
  );
}
