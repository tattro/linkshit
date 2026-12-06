"use client";

import { useState, useSyncExternalStore } from "react";

/** Where a visitor's browser remembers which questions it asked on a page. Never sent anywhere. */
export const askedKey = (userId: number) => `linkshit:asked:${userId}`;

export function rememberAsked(userId: number, id: number) {
  try {
    const ids = readAsked(localStorage.getItem(askedKey(userId)));
    if (!ids.includes(id)) localStorage.setItem(askedKey(userId), JSON.stringify([...ids, id].slice(-50)));
    window.dispatchEvent(new Event("linkshit:asked"));
  } catch {}
}

function readAsked(raw: string | null): number[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

/** A stable 4-digit "user number" per question, so the feed doesn't read like one person asking everything. */
function anonNumber(id: number) {
  let h = Math.imul(id ^ 0x5bd1e995, 0x27d4eb2d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x165667b1);
  h ^= h >>> 13;
  return 1000 + ((h >>> 0) % 9000);
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("linkshit:asked", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("linkshit:asked", cb);
  };
}

/**
 * The public Q&A under "Talk to me": collapsed behind a toggle by default, scrollable when open.
 * Askers stay anonymous, but their own browser remembers what they asked, so when they come back
 * and it's been answered we open the list and point them at it.
 */
export function QAFeed({ userId, qa, buttonClass, buttonStyle, mutedClass, mutedStyle }: {
  userId: number;
  qa: { id: number; body: string; answer: string | null }[];
  buttonClass: string;
  buttonStyle?: React.CSSProperties;
  mutedClass: string;
  mutedStyle?: React.CSSProperties;
}) {
  const raw = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(askedKey(userId)); } catch { return null; } },
    () => null,
  );
  const asked = readAsked(raw);
  const mine = qa.filter((x) => asked.includes(x.id)).length;
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? mine > 0;
  const count = `${qa.length} answered question${qa.length === 1 ? "" : "s"}`;

  return (
    <div className="mt-3">
      {mine > 0 && (
        <p className="mb-2 text-center text-sm font-semibold">
          🎉 {mine === 1 ? "Your question got answered!" : `${mine} of your questions got answered!`}
        </p>
      )}
      <button
        type="button"
        onClick={() => setToggled(!open)}
        aria-expanded={open}
        className={`w-full text-center text-sm font-semibold underline decoration-2 underline-offset-4 ${mutedClass}`}
        style={mutedStyle}
      >
        {open ? `Hide ${count} ▴` : `💬 See ${count} ▾`}
      </button>
      {open && (
        <div className="tint mt-2 rounded-xl [--tint:0.05]">
          <ul className="max-h-[28rem] space-y-3 overflow-y-auto p-3" aria-label="Questions and answers">
            {qa.map((x) => {
              const yours = asked.includes(x.id);
              return (
                <li key={x.id} className="space-y-1.5">
                  <p className={`w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm tint px-3 py-2 text-sm ${yours ? "ring-2 ring-current" : ""}`}>
                    <span className={`block text-[11px] font-semibold ${mutedClass}`} style={mutedStyle}>
                      {yours ? "🫵 You asked" : `🕵️ Anonymous User #${anonNumber(x.id)}`}
                    </span>
                    {x.body}
                  </p>
                  <p className={`ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm px-3 py-2 text-sm ${buttonClass}`} style={buttonStyle}>
                    {x.answer}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
