"use client";

import { useSyncExternalStore } from "react";
import { ProfileView, type ProfileData } from "@/components/ProfileView";
import type { Link } from "@/db/schema";
import { getLookDraft, getServerLookDraft, LOOK_FORM_ID, subscribeLookDraft } from "./lookDraft";

/** The dashboard's phone preview, which also reflects unsaved Look & feel changes. */
export function LivePreview({ user, links, qa }: { user: ProfileData; links: Link[]; qa?: { id: number; body: string; answer: string; answeredAt: Date }[] }) {
  const draft = useSyncExternalStore(subscribeLookDraft, getLookDraft, getServerLookDraft);
  const shown = draft ? { ...user, theme: draft.theme, style: draft.style } : user;
  return (
    <>
      {draft?.dirty && (
        // A <p>, not a <div>: the phone frame stretches its child divs to full height
        <p data-chaos-safe role="status" className="sticky top-0 z-50 flex items-center justify-between gap-2 px-4 py-2 text-xs font-semibold" style={{ backgroundColor: "#fcd34d", color: "#1c1917" }}>
          <span>Unsaved look. Your live page doesn&apos;t show this yet.</span>
          <button type="submit" form={LOOK_FORM_ID} className="shrink-0 rounded-full px-3 py-1 font-bold" style={{ backgroundColor: "#1c1917", color: "#ffffff" }}>
            Save look
          </button>
        </p>
      )}
      <ProfileView user={shown} links={links} qa={qa} preview />
    </>
  );
}
