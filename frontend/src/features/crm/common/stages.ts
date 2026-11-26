/** The stages and statuses, matching `backend/crm/stages.py`. */
import type { BadgeTone } from "@/shared/ui/Badge";

export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"] as const satisfies readonly Stage[];
export const CLOSED_STAGES = ["won", "lost"] as const satisfies readonly Stage[];
/** The funnel's bands: the open stages, then Won (decision 8). */
export const FUNNEL_STAGES = [...OPEN_STAGES, "won"] as const satisfies readonly Stage[];

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

/** Each stage's color, used in its column, its badge and its part of every chart (decision 3). */
export const STAGE_COLOR: Record<Stage, `--stage-${Stage}`> = {
  new: "--stage-new",
  qualified: "--stage-qualified",
  proposal: "--stage-proposal",
  negotiation: "--stage-negotiation",
  won: "--stage-won",
  lost: "--stage-lost",
};

export const STAGE_BADGE: Record<Stage, BadgeTone> = {
  new: "cerulean",
  qualified: "marigold",
  proposal: "coral",
  negotiation: "midnight",
  won: "sea-green",
  lost: "grey",
};

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_BADGE: Record<Status, BadgeTone> = {
  lead: "cerulean",
  qualified: "marigold",
  customer: "sea-green",
};

export const ACTIVITY_TYPES = ["note", "call", "email"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export function isOpen(stage: Stage): boolean {
  return (OPEN_STAGES as readonly Stage[]).includes(stage);
}

export function isClosed(stage: Stage): boolean {
  return !isOpen(stage);
}

/** The badge's token names, for the tests and for anything drawn by hand. */
export function badgeTokens(tone: BadgeTone): { bg: `--${string}`; text: `--${string}` } {
  if (tone === "grey-on-column") return { bg: "--badge-grey-on-column-bg", text: "--badge-grey-text" };
  return { bg: `--badge-${tone}-bg`, text: `--badge-${tone}-text` };
}
