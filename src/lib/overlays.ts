/** Animated layers that sit on top of the page background (behind the links). */
export const OVERLAYS = [
  { id: "flames", name: "Flames", swatch: "linear-gradient(0deg, #ff6a00 0%, #ffb300 22%, #7a1a00 48%, #140400 100%)" },
  { id: "stars", name: "Starfield", swatch: "radial-gradient(circle at 30% 40%, #fff 0 1px, transparent 2px), radial-gradient(circle at 70% 65%, #cfe0ff 0 1px, transparent 2px), radial-gradient(circle at 55% 20%, #fff 0 1px, transparent 2px), #05060f" },
  { id: "code", name: "Code rain", swatch: "repeating-linear-gradient(90deg, transparent 0 7px, #00ff8c33 7px 9px), linear-gradient(180deg, #001a0c, #000)" },
  { id: "aurora", name: "Northern lights", swatch: "linear-gradient(170deg, #05131f 0%, #1de9a0 45%, #6a3cc8 70%, #05131f 100%)" },
  { id: "ripple", name: "Water ripple", swatch: "radial-gradient(circle at 60% 55%, transparent 0 6px, #ffffff99 7px 8px, transparent 9px 13px, #ffffff55 14px 15px, transparent 16px), linear-gradient(160deg, #0f6e8c, #0a3d5c)" },
] as const;

export type OverlayId = (typeof OVERLAYS)[number]["id"];

export const isOverlay = (v: unknown): v is OverlayId => OVERLAYS.some((o) => o.id === v);
