"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { MiniGameId } from "../data/machines";
import { useWorld, worldStore } from "../store";
import { audio } from "../systems/AudioManager";
import ui from "../styles/atomWorld.module.css";
import styles from "./minigames.module.css";
import { GAME_COMPONENTS, MINI_GAMES } from "./registry";
import { type Difficulty, fa, type HudItem, type MiniGameResult } from "./types";

type Phase = "intro" | "countdown" | "play" | "result";

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "آسان", normal: "معمولی", hard: "سخت" };

function readBest(id: MiniGameId) {
  try {
    const v = Number(window.localStorage.getItem(`atom-world:best:${id}`));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(id: MiniGameId, v: number) {
  try {
    window.localStorage.setItem(`atom-world:best:${id}`, String(v));
  } catch {
    /* private mode */
  }
}

/** Full-screen mini-game layer. While it is open the 3D world is paused (see GameCanvas). */
export function MiniGameHost() {
  const id = useWorld((s) => s.miniGame);
  if (!id) return null;
  return <Host key={id} id={id} />;
}

function Host({ id }: { id: MiniGameId }) {
  const meta = MINI_GAMES[id];
  const Game = GAME_COMPONENTS[id];
  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState(0);
  const [count, setCount] = useState(3);
  const [paused, setPaused] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [hud, setHud] = useState<HudItem[]>([]);
  const [result, setResult] = useState<{ r: MiniGameResult; best: number; record: boolean } | null>(null);
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const primary = useRef<HTMLButtonElement>(null);

  const exit = useCallback(() => worldStore.set({ miniGame: null }), []);

  const start = () => {
    audio.unlock();
    setResult(null);
    setPaused(false);
    setHud([]);
    setRound((n) => n + 1);
    setCount(3);
    setPhase("countdown");
  };

  // 3-2-1 before each round
  useEffect(() => {
    if (phase !== "countdown") return;
    audio.countdown(count === 0);
    if (count === 0) {
      const t = window.setTimeout(() => setPhase("play"), 500);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setCount((c) => c - 1), 700);
    return () => window.clearTimeout(t);
  }, [phase, count]);

  // Esc pauses / resumes (or leaves from the intro and result cards); hidden tab pauses
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (phase === "play") setPaused((p) => !p);
      else exit();
    };
    const onVis = () => document.hidden && phase === "play" && setPaused(true);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [phase, exit]);

  useEffect(() => {
    if (phase === "intro" || phase === "result" || paused) primary.current?.focus();
  }, [phase, paused]);

  const onEnd = useCallback(
    (r: MiniGameResult) => {
      const prev = readBest(id);
      const record = !!r.best && r.best.value > prev;
      if (record && r.best) saveBest(id, r.best.value);
      audio.result(r.won ?? true);
      setResult({ r, best: record && r.best ? r.best.value : prev, record });
      setPhase("result");
    },
    [id],
  );

  const playing = phase === "play" || phase === "countdown";
  const howTo = touch ? meta.howTo.touch : meta.howTo.desktop;

  return (
    <div className={styles.layer} role="dialog" aria-modal="true" aria-labelledby="aw-mg-title">
      <header className={styles.bar}>
        <h2 id="aw-mg-title" className={styles.title}>
          <span aria-hidden>{meta.emoji}</span> {meta.title}
        </h2>
        <div className={styles.hud} aria-live="off">
          {hud.map((h) => (
            <span key={h.label} className={`${styles.chip} ${h.warn ? styles.chipWarn : ""}`}>
              <span className={styles.chipLabel}>{h.label}</span>
              <strong>{h.value}</strong>
            </span>
          ))}
        </div>
        <div className={styles.barActions}>
          {phase === "play" && (
            <button type="button" className={`${ui.btn} ${ui.iconBtn}`} aria-label={paused ? "ادامه" : "توقف"} onClick={() => setPaused((p) => !p)}>
              {paused ? "▶" : "⏸"}
            </button>
          )}
          <button type="button" className={`${ui.btn} ${ui.iconBtn}`} aria-label="خروج از مینی‌گیم" onClick={exit}>
            ✕
          </button>
        </div>
      </header>

      <div className={styles.stage}>
        {round > 0 && (
          <Suspense fallback={<div className={styles.center}>در حال آماده‌سازی…</div>}>
            <Game key={round} paused={paused || phase !== "play"} difficulty={difficulty} onHud={setHud} onEnd={onEnd} />
          </Suspense>
        )}

        {phase === "countdown" && (
          <div className={styles.countdown} aria-live="assertive">
            {count > 0 ? fa(count) : "شروع!"}
          </div>
        )}

        {phase === "intro" && (
          <div className={styles.cardWrap}>
            <section className={styles.card}>
              <p>{meta.intro}</p>
              <h3 className={styles.cardHead}>راهنما</h3>
              <ul className={styles.howTo}>
                {howTo.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              {meta.difficulty && (
                <fieldset className={styles.levels}>
                  <legend>سطح حریف</legend>
                  {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
                    <button key={d} type="button" className={ui.btn} aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>
                      {DIFFICULTY_LABEL[d]}
                    </button>
                  ))}
                </fieldset>
              )}
              {readBest(id) > 0 && <p className={styles.best}>بهترین رکورد شما: {fa(readBest(id))}</p>}
              {meta.note && <p className={styles.note}>{meta.note}</p>}
              <div className={styles.cardActions}>
                <button ref={primary} type="button" className={`${ui.btn} ${ui.btnPrimary}`} onClick={start}>
                  شروع بازی
                </button>
                <button type="button" className={ui.btn} onClick={exit}>
                  بازگشت به دنیای اتم
                </button>
              </div>
            </section>
          </div>
        )}

        {paused && playing && (
          <div className={styles.cardWrap}>
            <section className={styles.card}>
              <h3 className={styles.cardHead}>بازی متوقف شد</h3>
              <div className={styles.cardActions}>
                <button ref={primary} type="button" className={`${ui.btn} ${ui.btnPrimary}`} onClick={() => setPaused(false)}>
                  ادامهٔ بازی
                </button>
                <button type="button" className={ui.btn} onClick={start}>
                  شروع دوباره
                </button>
                <button type="button" className={ui.btn} onClick={exit}>
                  خروج
                </button>
              </div>
            </section>
          </div>
        )}

        {phase === "result" && result && (
          <div className={styles.cardWrap}>
            <section className={styles.card} aria-live="polite">
              <h3 className={`${styles.resultHead} ${result.r.won === false ? styles.lost : ""}`}>{result.r.headline}</h3>
              <ul className={styles.howTo}>
                {result.r.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              {result.r.best && (
                <p className={styles.best}>{result.record ? `🏆 رکورد جدید: ${result.r.best.label(result.best)}` : `بهترین رکورد: ${result.r.best.label(result.best)}`}</p>
              )}
              <div className={styles.cardActions}>
                <button ref={primary} type="button" className={`${ui.btn} ${ui.btnPrimary}`} onClick={start}>
                  دوباره
                </button>
                <button type="button" className={ui.btn} onClick={exit}>
                  بازگشت به دنیای اتم
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
