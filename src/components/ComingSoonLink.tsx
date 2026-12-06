"use client";

import { useEffect, useState } from "react";

/** A link whose website isn't up yet: tapping it opens a "Coming soon" popup instead of going anywhere. */
export function ComingSoonLink({ title, className, style, children }: {
  title: string;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${className} w-full`} style={style} aria-haspopup="dialog">
        {children}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="coming-soon-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-white p-6 text-center text-stone-900 shadow-2xl"
          >
            <p aria-hidden className="text-4xl">🚧</p>
            <h2 id="coming-soon-title" className="mt-2 text-2xl font-black">Coming Soon</h2>
            <p className="mt-1 text-sm text-stone-500">{title} isn&apos;t up yet. Check back soon.</p>
            <button
              type="button"
              autoFocus
              onClick={() => setOpen(false)}
              className="mt-5 rounded-lg bg-stone-900 px-5 py-2 font-semibold text-white hover:bg-lime-500 hover:text-stone-900"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
