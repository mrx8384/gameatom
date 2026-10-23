"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CharacterSelector } from "./components/CharacterSelector";
import { GameCanvas } from "./components/GameCanvas";
import { GameHUD } from "./components/GameHUD";
import { GameMenu } from "./components/GameMenu";
import { InteractionPanel } from "./components/InteractionPanel";
import { MiniMap } from "./components/MiniMap";
import { MobileControls } from "./components/MobileControls";
import { type CharacterId, isCharacterId } from "./data/characters";
import { closeHelp, hasSeenHelp, loadPref, savePref, useWorld, worldStore } from "./store";
import { KeyboardInput } from "./systems/input";
import { detectQuality, isQualityLevel, readDeviceHints } from "./systems/QualityManager";
import { createRuntime } from "./systems/runtime";
import { SITE_URL } from "./config";
import styles from "./styles/atomWorld.module.css";


/** ATOM World: character selection → game session. */
export function AtomWorldApp() {
  const phase = useWorld((s) => s.phase);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [session, setSession] = useState(0);

  useEffect(() => {
    const c = loadPref("character");
    const q = loadPref("quality");
    worldStore.set({
      phase: "select",
      character: isCharacterId(c) ? c : "boy",
      quality: isQualityLevel(q) ? q : detectQuality(readDeviceHints()),
      nearby: null,
      panel: null,
      menuOpen: false,
      mapOpen: false,
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time capability probe on mount
    setWebgl(hasWebGL());
  }, []);

  if (webgl === false) {
    return (
      <div className={styles.root}>
        <div className={styles.loading}>
          <div className={styles.error}>
            <p>مرورگر شما از WebGL پشتیبانی نمی‌کند یا شتاب‌دهندهٔ گرافیکی غیرفعال است؛ برای ورود به دنیای سه‌بعدی از یک مرورگر به‌روز استفاده کنید.</p>
            <Link className={styles.btn} href={SITE_URL}>
              بازگشت به سایت
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (webgl === null) return <div className={styles.root} />;

  const start = (id: CharacterId) => {
    savePref("character", id);
    worldStore.set({ character: id, phase: "play", helpOpen: !hasSeenHelp() });
    setSession((n) => n + 1);
  };

  return (
    <div className={styles.root}>
      {phase === "select" ? <CharacterSelector onStart={start} /> : <GameSession key={session} />}
    </div>
  );
}

function GameSession() {
  const [runtime] = useState(() => ({ current: createRuntime() }));
  const ready = useWorld((s) => s.ready);

  useEffect(() => {
    const kb = new KeyboardInput(
      runtime.current.input,
      () => {
        const s = worldStore.get();
        if (s.panel) worldStore.set({ panel: null });
        else if (s.mapOpen) worldStore.set({ mapOpen: false });
        else if (s.helpOpen) closeHelp();
        else worldStore.set({ menuOpen: !s.menuOpen });
      },
      () => {
        const s = worldStore.get();
        return s.menuOpen || s.mapOpen || s.panel !== null;
      },
    );
    kb.attach();
    // ?debug=1 exposes the runtime for automated tests (read-only use)
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __atomWorld?: unknown }).__atomWorld = runtime.current;
    }
    return () => {
      kb.detach();
      worldStore.set({ nearby: null, panel: null, menuOpen: false, mapOpen: false });
    };
  }, [runtime]);

  return (
    <>
      <GameCanvas runtime={runtime} />
      <GameHUD />
      <MiniMap />
      <MobileControls inputRef={{ current: runtime.current.input }} />
      <InteractionPanel />
      <GameMenu />
      {!ready && (
        <div className={styles.loading}>
          <div className={styles.loadingInner}>
            <div className={styles.spinner} />
            <span>در حال بارگذاری سالن…</span>
          </div>
        </div>
      )}
    </>
  );
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
