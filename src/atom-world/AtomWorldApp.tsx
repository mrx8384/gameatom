"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CharacterSelector } from "./components/CharacterSelector";
import { GameCanvas } from "./components/GameCanvas";
import { GameHUD } from "./components/GameHUD";
import { GameMenu } from "./components/GameMenu";
import { MachineList } from "./components/MachineList";
import { audio } from "./systems/AudioManager";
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
    const snd = loadPref("sound");
    const vol = Number(loadPref("volume"));
    worldStore.set({
      sound: snd !== "0",
      volume: Number.isFinite(vol) && vol > 0 && vol <= 1 ? vol : 0.7,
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
    audio.unlock(); // inside the click: browsers only allow audio after a gesture
    savePref("character", id);
    worldStore.set({ character: id, phase: "play", helpOpen: !hasSeenHelp() });
    setSession((n) => n + 1);
  };

  return (
    <div className={styles.root} onClickCapture={onUiClick}>
      {phase === "select" ? <CharacterSelector onStart={start} /> : <GameSession key={session} />}
    </div>
  );
}

/** Soft click for every UI button. */
function onUiClick(e: React.MouseEvent) {
  audio.unlock();
  if ((e.target as HTMLElement).closest("button, a")) audio.click();
}

function GameSession() {
  const [runtime] = useState(() => ({ current: createRuntime() }));
  const ready = useWorld((s) => s.ready);

  // sound settings, ambience and info-panel chimes
  useEffect(() => {
    const apply = () => {
      const st = worldStore.get();
      audio.setEnabled(st.sound);
      audio.setVolume(st.volume);
    };
    apply();
    audio.startAmbient();
    let panel = worldStore.get().panel;
    const unsub = worldStore.subscribe(() => {
      apply();
      const next = worldStore.get().panel;
      if (next && !panel) audio.openPanel();
      if (!next && panel) audio.closePanel();
      panel = next;
    });
    const unlock = () => {
      audio.unlock();
      audio.startAmbient();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      unsub();
      audio.stopAmbient();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    const kb = new KeyboardInput(
      runtime.current.input,
      () => {
        const s = worldStore.get();
        if (s.panel) worldStore.set({ panel: null });
        else if (s.mapOpen) worldStore.set({ mapOpen: false, mapFocus: null });
        else if (s.listOpen) worldStore.set({ listOpen: false });
        else if (s.helpOpen) closeHelp();
        else worldStore.set({ menuOpen: !s.menuOpen });
      },
      () => {
        const s = worldStore.get();
        return s.menuOpen || s.mapOpen || s.listOpen || s.panel !== null;
      },
    );
    kb.attach();
    // ?debug=1 exposes the runtime for automated tests (read-only use)
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { __atomWorld?: unknown }).__atomWorld = runtime.current;
      (window as unknown as { __atomAudio?: unknown }).__atomAudio = audio;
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
      <MachineList />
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
