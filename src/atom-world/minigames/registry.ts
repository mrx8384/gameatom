import { lazy } from "react";
import type { MiniGameId } from "../data/machines";
import type { MiniGameMeta, MiniGameProps } from "./types";

export const MINI_GAMES: Record<MiniGameId, MiniGameMeta> = {
  "air-hockey": {
    id: "air-hockey",
    title: "ایرهاکی",
    emoji: "🏒",
    intro: "روی میز ایرهاکی اتم با کامپیوتر مسابقه بدهید. هر کس زودتر ۵ گل بزند برنده است.",
    howTo: {
      touch: ["انگشت خود را روی نیمهٔ میزِ خودتان بکشید تا دسته حرکت کند.", "دیسک را به سمت دروازهٔ حریف بزنید."],
      desktop: ["دسته با حرکت ماوس جابه‌جا می‌شود (یا با کلیدهای جهت‌نما / WASD).", "دیسک را به سمت دروازهٔ حریف بزنید. Esc = توقف."],
    },
    difficulty: true,
  },
  "construction-excavator": {
    id: "construction-excavator",
    title: "بیل مکانیکی RC",
    emoji: "🚜",
    intro: "با بیل مکانیکی کنترلی خاک را از تپه بردارید و در کامیون بریزید. دو دقیقه وقت دارید؛ هر کامیون پر امتیاز اضافه دارد.",
    howTo: {
      touch: [
        "دستهٔ چپ: چپ و راست = حرکت شنی‌ها، بالا و پایین = باز و بسته‌کردن بازو.",
        "دستهٔ راست: بالا و پایین = بالا و پایین‌بردن بوم، چپ = جمع‌کردن جام (برداشتن خاک)، راست = خالی‌کردن جام.",
        "دکمهٔ «چرخش» کابین را به سمت کامیون یا تپه می‌چرخاند؛ اگر جام پایین باشد، اول خودش بوم را بالا می‌برد. خاک داخل جام نمی‌ریزد.",
      ],
      desktop: [
        "A / D: حرکت شنی‌ها — W / S: باز و بسته‌کردن بازو.",
        "↑ / ↓: بالا و پایین‌بردن بوم — ← جمع‌کردن جام (برداشتن خاک) — → خالی‌کردن جام.",
        "Space: چرخش کابین به سمت کامیون یا تپه (اگر جام پایین باشد، بوم خودکار بالا می‌رود). Esc = توقف.",
      ],
    },
    difficulty: false,
    note: "مدل بیل و کامیون موقت است و از روی ماشین‌های کنترلی مجموعه ساده‌سازی شده.",
  },
};

export const GAME_COMPONENTS: Record<MiniGameId, React.LazyExoticComponent<React.ComponentType<MiniGameProps>>> = {
  "air-hockey": lazy(() => import("./airHockey/AirHockeyGame")),
  "construction-excavator": lazy(() => import("./excavator/ExcavatorGame")),
};
