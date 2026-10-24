"use client";

import Link from "next/link";
import { SITE_URL } from "../config";
import { savePref, useWorld, worldStore } from "../store";
import { QUALITY_LEVELS, QUALITY_PRESETS } from "../systems/QualityManager";
import styles from "../styles/atomWorld.module.css";
import { ControlsGuide } from "./GameHUD";
import { OfflineSection } from "./OfflineSection";

/** Pause menu (Esc / ☰): resume, graphics quality, controls, change character, back to site. */
export function GameMenu() {
  const open = useWorld((s) => s.menuOpen);
  const quality = useWorld((s) => s.quality);
  const area = useWorld((s) => s.area);
  const sound = useWorld((s) => s.sound);
  const volume = useWorld((s) => s.volume);
  if (!open) return null;
  const close = () => worldStore.set({ menuOpen: false });

  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="aw-menu-title" style={{ maxWidth: 420 }}>
        <div className={styles.panelHead}>
          <h2 id="aw-menu-title" className={styles.panelTitle}>
            منو
          </h2>
          <button type="button" className={`${styles.btn} ${styles.iconBtn}`} aria-label="بستن" onClick={close}>
            ✕
          </button>
        </div>
        <div className={styles.menuList}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={close} autoFocus>
            ▶ ادامهٔ بازی
          </button>
          <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, listOpen: true })}>
            🎯 بازی‌ها و خدمات مجموعه
          </button>
          <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, scoresOpen: true })}>
            🏆 امتیازها و دستاوردها
          </button>
          <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, eventsOpen: true })}>
            📣 تورنومنت‌ها و رویدادها
          </button>
          <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, booking: { machineId: null } })}>
            📅 ساعت کاری و رزرو
          </button>
          {area === "zone" ? (
            <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, travel: "hall" })}>
              🚪 بازگشت به سالن اصلی
            </button>
          ) : (
            <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, travel: "construction-zone" })}>
              🚜 دنیای ماشین‌آلات راه‌سازی
            </button>
          )}
          <div className={styles.sectionLabel}>کیفیت گرافیک</div>
          <div className={styles.seg} role="group" aria-label="کیفیت گرافیک">
            {QUALITY_LEVELS.map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={quality === q}
                onClick={() => {
                  savePref("quality", q);
                  worldStore.set({ quality: q });
                }}
              >
                {QUALITY_PRESETS[q].label}
              </button>
            ))}
          </div>
          <div className={styles.sectionLabel}>صدا</div>
          <div className={styles.toggleRow}>
            <div className={styles.seg} role="group" aria-label="صدا" style={{ gridTemplateColumns: "repeat(2, 1fr)", flex: 1 }}>
              {[true, false].map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  aria-pressed={sound === on}
                  onClick={() => {
                    savePref("sound", on ? "1" : "0");
                    worldStore.set({ sound: on });
                  }}
                >
                  {on ? "🔊 روشن" : "🔇 خاموش"}
                </button>
              ))}
            </div>
          </div>
          <input
            className={styles.range}
            type="range"
            min={0.1}
            max={1}
            step={0.1}
            value={volume}
            disabled={!sound}
            aria-label="بلندی صدا"
            onChange={(e) => {
              const v = Number(e.target.value);
              savePref("volume", String(v));
              worldStore.set({ volume: v });
            }}
          />
          <OfflineSection />
          <div className={styles.sectionLabel}>راهنمای کنترل</div>
          <div style={{ fontSize: "0.85rem", lineHeight: 1.9 }}>
            <ControlsGuide />
          </div>
          <div className={styles.sectionLabel} />
          <button type="button" className={styles.btn} onClick={() => worldStore.set({ menuOpen: false, phase: "select" })}>
            👤 تغییر شخصیت
          </button>
          <Link className={styles.btn} href={SITE_URL}>
            ↩ بازگشت به سایت اصلی
          </Link>
        </div>
      </section>
    </div>
  );
}
