"use client";

import { useEffect, useRef } from "react";
import { createEngine, RENDER_SCALE } from "./overlay/engines";

/**
 * Animated layer over the page background (flames, stars, …), behind the links.
 * On the public page it covers the viewport. In the dashboard's phone preview it covers
 * the phone frame ([data-chaos-bounds]) so the preview matches what visitors see.
 * Visitors who prefer reduced motion get a single still frame.
 */
export function BackgroundOverlay({ kind, opacity }: { kind?: string; opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !kind) return;
    const engine = createEngine(kind, canvas);
    if (!engine) return;

    const bounds = canvas.closest<HTMLElement>("[data-chaos-bounds]");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scale = Math.min(devicePixelRatio || 1, 2) * (RENDER_SCALE[kind] ?? 1);

    let w = 0, h = 0, box = "";
    const t0 = performance.now();
    let last = t0;
    let raf = 0;

    /** Keep the canvas over the phone frame (preview) or the viewport (public page). */
    function place() {
      let cw: number, ch: number;
      if (bounds) {
        const r = bounds.getBoundingClientRect();
        const bl = bounds.clientLeft, bt = bounds.clientTop;
        cw = bounds.clientWidth;
        ch = bounds.clientHeight;
        const key = `${r.left + bl},${r.top + bt},${cw},${ch}`;
        if (key !== box) {
          box = key;
          Object.assign(canvas!.style, { left: `${r.left + bl}px`, top: `${r.top + bt}px`, width: `${cw}px`, height: `${ch}px` });
          canvas!.style.borderRadius = `${Math.max(0, parseFloat(getComputedStyle(bounds).borderTopLeftRadius) - bt)}px`;
        }
      } else {
        cw = canvas!.clientWidth;
        ch = canvas!.clientHeight;
      }
      const pw = Math.max(1, Math.round(cw * scale)), ph = Math.max(1, Math.round(ch * scale));
      if (pw !== w || ph !== h) {
        w = pw; h = ph;
        canvas!.width = w;
        canvas!.height = h;
        engine!.resize(w, h, scale);
        return true;
      }
      return false;
    }

    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      const resized = place();
      if (still) {
        // one still frame, redrawn only if the size changes
        if (resized) engine!.frame(6, 0);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      engine!.frame((now - t0) / 1000, dt);
    }
    if (still) {
      // let particle engines settle into a natural-looking spread
      place();
      for (let i = 0; i < 3; i++) engine.frame(6 + i, 0.016);
    }
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      engine.destroy?.();
    };
  }, [kind]);

  if (!kind) return null;
  return (
    <canvas
      key={kind}
      ref={ref}
      aria-hidden
      data-chaos-safe
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      style={opacity ? { opacity: opacity / 100 } : undefined}
    />
  );
}
