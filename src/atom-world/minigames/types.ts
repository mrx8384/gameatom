import type { MiniGameId } from "../data/machines";

export type Difficulty = "easy" | "normal" | "hard";

export interface HudItem {
  label: string;
  value: string;
  /** Highlight (e.g. the last seconds). */
  warn?: boolean;
}

export interface MiniGameResult {
  won?: boolean;
  headline: string;
  lines: string[];
  /** Higher is better; kept per game in the browser. */
  best?: { value: number; label: (v: number) => string };
}

export interface MiniGameProps {
  paused: boolean;
  difficulty: Difficulty;
  onHud: (items: HudItem[]) => void;
  onEnd: (r: MiniGameResult) => void;
}

export interface MiniGameMeta {
  id: MiniGameId;
  title: string;
  emoji: string;
  intro: string;
  howTo: { touch: string[]; desktop: string[] };
  difficulty: boolean;
  /** Toy / temporary-model note shown on the intro card. */
  note?: string;
}

export const fa = (n: number, digits = 0) => n.toLocaleString("fa-IR", { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function formatTime(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${fa(Math.floor(s / 60))}:${fa(s % 60).padStart(2, "۰")}`;
}
