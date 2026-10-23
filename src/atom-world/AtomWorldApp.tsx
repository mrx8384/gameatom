"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { CharacterSelector } from "./components/CharacterSelector";
import { GameCanvas } from "./components/GameCanvas";
import { GameHUD } from "./components/GameHUD";
import { GameMenu } from "./components/GameMenu";
import { MachineList } from "./components/MachineList";
import { audio } from "./systems/AudioManager";
import { releasePhotoTextures } from "./systems/AssetLoader";
import { releaseCharacterModels } from "./characters/GltfCharacter";
import { InteractionPanel } from "./components/InteractionPanel";
import { MiniMap } from "./components/MiniMap";
import { MobileControls } from "./components/MobileControls";
import { loadRemoteMachines } from "./data/remoteMachines";
import { MiniGameHost } from "./minigames/MiniGameHost";
import { ScoresPanel } from "./minigames/ScoresPanel";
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
    // leaving /atom-world: drop cached models and textures so the site gets its memory back
    return () => {
      releasePhotoTextures();
      releaseCharacterModels();
      audio.stopAmbient();
    };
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
  const progress = useWorld((s) => s.loadProgress);
  const contextLost = useWorld((s) => s.contextLost);

  // loading progress of all textures / models (three.js default loading manager)
  useEffect(() => {
    const m = THREE.DefaultLoadingManager;
    const prev = m.onProgress;
    m.onProgress = (_url, loaded, total) => worldStore.set({ loadProgress: total ? loaded / total : 0 });
    return () => {
      m.onProgress = prev;
    };
  }, []);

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
    let mini = worldStore.get().miniGame;
    const unsub = worldStore.subscribe(() => {
      apply();
      const st = worldStore.get();
      if (st.panel && !panel) audio.openPanel();
      if (!st.panel && panel && !st.miniGame) audio.closePanel();
      panel = st.panel;
      // the hall ambience stops while a mini-game is open
      if (st.miniGame && !mini) audio.stopAmbient();
      if (!st.miniGame && mini) audio.startAmbient();
      mini = st.miniGame;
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

  // tariffs / descriptions / photos edited in the site's admin panel (if configured)
  useEffect(() => {
    void loadRemoteMachines();
  }, []);

  useEffect(() => {
    const kb = new KeyboardInput(
      runtime.current.input,
      () => {
        const s = worldStore.get();
        if (s.miniGame) return; // the mini-game handles Esc itself (pause)
        if (s.panel) worldStore.set({ panel: null });
        else if (s.scoresOpen) worldStore.set({ scoresOpen: false });
        else if (s.mapOpen) worldStore.set({ mapOpen: false, mapFocus: null });
        else if (s.listOpen) worldStore.set({ listOpen: false });
        else if (s.helpOpen) closeHelp();
        else worldStore.set({ menuOpen: !s.menuOpen });
      },
      () => {
        const s = worldStore.get();
        return s.menuOpen || s.mapOpen || s.listOpen || s.panel !== null || s.miniGame !== null || s.scoresOpen;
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
      worldStore.set({ nearby: null, panel: null, menuOpen: false, mapOpen: false, miniGame: null });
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
      <ScoresPanel />
      <MiniGameHost />
      <Toast />
      {!ready && (
        <div className={styles.loading}>
          <div className={styles.loadingInner}>
            <div className={styles.spinner} />
            <span>در حال بارگذاری سالن…</span>
            <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
      {contextLost && (
        <div className={styles.loading}>
          <div className={styles.error}>
            <p>نمایش سه‌بعدی به‌دلیل کمبود حافظهٔ گرافیکی دستگاه متوقف شد. با کیفیت سبک‌تر دوباره بارگذاری کنید.</p>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => {
                savePref("quality", "low");
                window.location.reload();
              }}
            >
              بارگذاری دوباره
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Short message that hides itself after a few seconds. */
function Toast() {
  const toast = useWorld((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => worldStore.set({ toast: null }), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className={styles.toast} role="status">
      {toast}
    </div>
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
