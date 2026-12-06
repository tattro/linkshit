"use client";

import type { Style } from "@/db/schema";

/**
 * Unsaved Look & feel choices, shared between the form and the phone preview.
 * `dirty` is true when they differ from what's saved, i.e. when the public page still looks different.
 */
export type LookDraft = { theme: string; style: Style; dirty: boolean } | null;

/** The id of the Look & feel form, so a Save button outside it (on the preview) can submit it. */
export const LOOK_FORM_ID = "look-form";

let draft: LookDraft = null;
const listeners = new Set<() => void>();

export function setLookDraft(next: LookDraft) {
  draft = next;
  listeners.forEach((l) => l());
}

export function subscribeLookDraft(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getLookDraft = () => draft;
export const getServerLookDraft = (): LookDraft => null;

/** A comparable fingerprint of a look: key order and unset fields don't matter. */
export function lookKey(theme: string, style: Style) {
  const entries = Object.entries(style).filter(([, v]) => v !== undefined && v !== null && v !== false && v !== "");
  return JSON.stringify([theme, entries.sort(([a], [b]) => a.localeCompare(b))]);
}
