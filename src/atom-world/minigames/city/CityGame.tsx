"use client";

import { useEffect, useRef, useState } from "react";
import { audio } from "../../systems/AudioManager";
import styles from "../minigames.module.css";
import { fa, formatTime, type MiniGameProps } from "../types";
import { exposeForTests, useCanvasLoop, useHudThrottle } from "../useCanvas";
import { VirtualStick } from "../VirtualStick";
import { block, type Car, CAR, type CityInput, type CityState, createCity, N, nearestCar, P, PICKUP_R, ROAD, SIZE, stepCity, WALK } from "./engine";

const DIFF: Record<string, string> = { easy: "آسان", normal: "معمولی", hard: "سخت" };
const FONT = "Vazirmatn, Tahoma, sans-serif";

/** Block kinds for drawing (club, park, parking, buildings), from the city's contents. */
function blockKinds(s: CityState) {
  const kinds: ("club" | "park" | "parking" | "city")[][] = [];
  for (let i = 0; i < N; i++) {
    kinds.push([]);
    for (let j = 0; j < N; j++) {
      const b = block(i, j);
      const has = (x: number, y: number) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
      kinds[i].push(
        s.buildings.some((bd) => bd.club && has(bd.x0 + 1, bd.y0 + 1))
          ? "club"
          : s.trees.some((t) => has(t.x, t.y))
            ? "park"
            : s.buildings.some((bd) => has(bd.x0 + 0.5, bd.y0 + 0.5))
              ? "city"
              : "parking",
      );
    }
  }
  return kinds;
}

/**
 * «شهر اتم» (GTA-style, no violence): top-down city that follows the player, a mini-map, an arrow
 * to the current taxi job. Touch: joystick + «سوار شو / پیاده شو» + handbrake; keys: arrows / WASD,
 * E or Enter, Space.
 */
export default function CityGame({ paused, difficulty, onHud, onEnd }: MiniGameProps) {
  const [initial] = useState(() => createCity(difficulty));
  const sim = useRef<CityState>(initial);
  const [kinds] = useState(() => blockKinds(initial));
  const hud = useHudThrottle(onHud);
  const keys = useRef(new Set<string>());
  const stick = useRef({ x: 0, y: 0 });
  const action = useRef(false);
  const hand = useRef(false);
  const pausedRef = useRef(paused);
  const ended = useRef(false);
  const cam = useRef({ x: initial.player.x, y: initial.player.y, zoom: 22 });
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [inCar, setInCar] = useState(false);
  const last = useRef({ money: 0, crashes: 0, deliveries: 0 });
  useEffect(() => exposeForTests(sim.current), []);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "e" || k === "enter") {
        e.preventDefault();
        if (!e.repeat) action.current = true;
        return;
      }
      if (k === " " || k.startsWith("arrow")) e.preventDefault();
      keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const canvas = useCanvasLoop((g, w, h, dt) => {
    const s = sim.current;
    if (!pausedRef.current && !ended.current) {
      const k = keys.current;
      const ax = (pos: string[], neg: string[]) => (pos.some((p) => k.has(p)) ? 1 : 0) - (neg.some((n) => k.has(n)) ? 1 : 0);
      const input: CityInput = {
        x: clamp1(ax(["arrowright", "d"], ["arrowleft", "a"]) + stick.current.x),
        y: clamp1(ax(["arrowup", "w"], ["arrowdown", "s"]) + stick.current.y),
        handbrake: k.has(" ") || hand.current,
        action: action.current,
      };
      action.current = false;
      stepCity(s, dt, input);
      // sounds: money, crashes
      const l = last.current;
      if (s.deliveries > l.deliveries) audio.goal(true);
      else if (s.money > l.money) audio.click();
      if (s.crashes > l.crashes) audio.hockeyWall(4);
      Object.assign(l, { money: s.money, crashes: s.crashes, deliveries: s.deliveries });
      const now = s.player.car !== null;
      if (now !== inCar) setInCar(now);
    }
    const car = s.player.car !== null ? s.cars.find((c) => c.id === s.player.car)! : null;
    hud([
      { label: "زمان", value: formatTime(s.left), warn: s.left < 20 },
      { label: "پول", value: `${fa(s.money)} 💰` },
      { label: "مسافر", value: fa(s.deliveries) },
      ...(car ? [{ label: "ماشین", value: `${fa(Math.round(car.health))}٪`, warn: car.health < 30 }] : []),
    ]);
    draw(g, w, h, s, kinds, cam.current, car, dt);
    if (s.over && !ended.current) {
      ended.current = true;
      onEnd({
        won: s.deliveries >= 3,
        headline: s.deliveries >= 3 ? "رانندهٔ نمونهٔ شهر اتم! 🚕" : "وقت تمام شد!",
        lines: [
          `🚕 ${fa(s.deliveries)} مسافر رساندید — 🪙 ${fa(s.coinsTaken)} سکه`,
          `💰 درآمد: ${fa(s.money)}`,
          `💥 ${fa(s.crashes)} تصادف${s.crashes === 0 ? " — بی‌نقص!" : ""}`,
          "🎮 این بازی نمایشی است؛ برای بازی‌های واقعی به گیم‌نت اتم سر بزنید.",
        ],
        score: s.money,
        detail: `${fa(s.deliveries)} مسافر · ${fa(s.money)} (${DIFF[s.difficulty]})`,
        stats: { money: s.money, deliveries: s.deliveries, crashes: s.crashes, coins: s.coinsTaken },
      });
    }
  });

  const setStick = (x: number, y: number) => {
    stick.current = { x, y };
  };

  return (
    <div className={`${styles.digLayout} ${touch ? styles.digTouch : ""}`}>
      <div className={styles.canvasBox}>
        <canvas ref={canvas} role="img" aria-label="شهر اتم از بالا: شما، ماشین‌ها و مقصد" />
      </div>
      {touch && (
        <>
          <div className={styles.padLeft}>
            <VirtualStick label={inCar ? "فرمان و گاز" : "راه رفتن"} up={inCar ? "گاز" : "بالا"} down={inCar ? "ترمز" : "پایین"} left="◀" right="▶" onChange={setStick} />
          </div>
          <div className={styles.padRight} style={{ flexDirection: "column", gap: "0.5rem", alignItems: "flex-end", justifyContent: "flex-end" }}>
            {inCar && (
              <button
                type="button"
                className={styles.cityBtn}
                onPointerDown={() => (hand.current = true)}
                onPointerUp={() => (hand.current = false)}
                onPointerCancel={() => (hand.current = false)}
                onPointerLeave={() => (hand.current = false)}
              >
                ✋ ترمز دستی
              </button>
            )}
            <button type="button" className={`${styles.cityBtn} ${styles.cityBtnMain}`} onClick={() => (action.current = true)}>
              {inCar ? "🚪 پیاده شو" : "🚕 سوار شو"}
            </button>
          </div>
        </>
      )}
      {!touch && (
        <button type="button" className={`${styles.cityBtn} ${styles.cityBtnMain} ${styles.cityKeyBtn}`} onClick={() => (action.current = true)}>
          {inCar ? "🚪 پیاده شو (E)" : "🚕 سوار شو (E)"}
        </button>
      )}
    </div>
  );
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

function draw(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: CityState,
  kinds: ("club" | "park" | "parking" | "city")[][],
  cam: { x: number; y: number; zoom: number },
  car: Car | null,
  dt: number,
) {
  // camera: follows the player, sees further the faster the car goes
  const wantZoom = Math.min(w, h) / (car ? 26 + Math.abs(car.speed) * 0.9 : 22);
  cam.zoom += (wantZoom - cam.zoom) * Math.min(1, dt * 2);
  const ahead = car ? 0.5 : 0;
  const tx = s.player.x + (car ? Math.cos(car.angle) * car.speed * ahead : 0);
  const ty = s.player.y + (car ? Math.sin(car.angle) * car.speed * ahead : 0);
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);
  const z = cam.zoom;
  const toS = (x: number, y: number): [number, number] => [(x - cam.x) * z + w / 2, (y - cam.y) * z + h / 2];
  const vx0 = cam.x - w / 2 / z - 2;
  const vx1 = cam.x + w / 2 / z + 2;
  const vy0 = cam.y - h / 2 / z - 2;
  const vy1 = cam.y + h / 2 / z + 2;
  const vis = (x0: number, y0: number, x1: number, y1: number) => x1 > vx0 && x0 < vx1 && y1 > vy0 && y0 < vy1;

  // outside the city, then roads
  g.fillStyle = "#2b3a24";
  g.fillRect(0, 0, w, h);
  const [ox, oy] = toS(0, 0);
  g.fillStyle = "#3b3f45";
  g.fillRect(ox, oy, SIZE * z, SIZE * z);
  // lane lines
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = Math.max(1, z * 0.12);
  g.setLineDash([z * 1.5, z * 1.5]);
  for (let k = 0; k <= N; k++) {
    const c = k * P + ROAD / 2;
    if (c > vy0 && c < vy1) {
      g.beginPath();
      g.moveTo(...toS(Math.max(0, vx0), c));
      g.lineTo(...toS(Math.min(SIZE, vx1), c));
      g.stroke();
    }
    if (c > vx0 && c < vx1) {
      g.beginPath();
      g.moveTo(...toS(c, Math.max(0, vy0)));
      g.lineTo(...toS(c, Math.min(SIZE, vy1)));
      g.stroke();
    }
  }
  g.setLineDash([]);

  // blocks: sidewalk ring, then the lot
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const b = block(i, j);
      if (!vis(b.x0, b.y0, b.x1, b.y1)) continue;
      const [x0, y0] = toS(b.x0, b.y0);
      g.fillStyle = "#c2bcae";
      g.fillRect(x0, y0, (b.x1 - b.x0) * z, (b.y1 - b.y0) * z);
      const kind = kinds[i][j];
      g.fillStyle = kind === "park" ? "#5f8f4a" : kind === "parking" ? "#696d72" : "#a8a397";
      g.fillRect(x0 + WALK * z, y0 + WALK * z, (b.x1 - b.x0 - 2 * WALK) * z, (b.y1 - b.y0 - 2 * WALK) * z);
      if (kind === "parking") {
        g.strokeStyle = "rgba(255,255,255,0.5)";
        g.lineWidth = Math.max(1, z * 0.08);
        for (let k = 0; k < 4; k++) {
          const [lx, ly] = toS(b.x0 + WALK + 0.4 + k * 3.6, b.y0 + WALK);
          g.beginPath();
          g.moveTo(lx, ly);
          g.lineTo(lx, ly + 4.6 * z);
          g.stroke();
        }
      }
    }

  // coins and job markers (under cars and people)
  const pulse = 0.5 + 0.5 * Math.sin(s.time * 5);
  for (const c of s.coins) {
    if (!vis(c.x - 1, c.y - 1, c.x + 1, c.y + 1)) continue;
    const [cx, cy] = toS(c.x, c.y);
    g.fillStyle = "#f2c230";
    g.beginPath();
    g.arc(cx, cy, z * 0.45, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#a57a00";
    g.font = `800 ${Math.round(z * 0.55)}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("★", cx, cy + z * 0.03);
  }
  const m = s.mission;
  const target = m ? (m.stage === "pickup" ? m.pickup : m.dest) : null;
  if (m && target) {
    const [mx, my] = toS(target.x, target.y);
    g.fillStyle = m.stage === "pickup" ? `rgba(57,255,136,${0.18 + 0.15 * pulse})` : `rgba(255,79,163,${0.18 + 0.15 * pulse})`;
    g.strokeStyle = m.stage === "pickup" ? "#39ff88" : "#ff4fa3";
    g.lineWidth = Math.max(2, z * 0.15);
    g.beginPath();
    g.arc(mx, my, PICKUP_R * z, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (m.stage === "pickup") person(g, mx, my, z, "#ffcf3d", s.time * 6);
  }

  // buildings (with a soft shadow), trees
  for (const b of s.buildings) {
    if (!vis(b.x0, b.y0, b.x1 + 1, b.y1 + 1)) continue;
    const [x0, y0] = toS(b.x0, b.y0);
    const bw = (b.x1 - b.x0) * z;
    const bh = (b.y1 - b.y0) * z;
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(x0 + z * 0.7, y0 + z * 0.7, bw, bh);
    g.fillStyle = b.color;
    g.fillRect(x0, y0, bw, bh);
    g.fillStyle = b.roof;
    g.fillRect(x0 + z * 0.6, y0 + z * 0.6, bw - z * 1.2, bh - z * 1.2);
    if (b.club) {
      g.strokeStyle = "#39ff88";
      g.lineWidth = Math.max(2, z * 0.2);
      g.strokeRect(x0 + z * 0.3, y0 + z * 0.3, bw - z * 0.6, bh - z * 0.6);
      g.fillStyle = "#39ff88";
      g.font = `900 ${Math.round(z * 1.1)}px ${FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("ATOM", x0 + bw / 2, y0 + bh / 2 - z * 0.8);
      g.fillStyle = "#ff4fa3";
      g.font = `700 ${Math.round(z * 0.75)}px ${FONT}`;
      g.fillText("GAME CLUB", x0 + bw / 2, y0 + bh / 2 + z * 0.6);
    } else if (b.name) {
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.font = `700 ${Math.round(z * 0.7)}px ${FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(b.name, x0 + bw / 2, y0 + bh / 2);
    }
  }
  for (const t of s.trees) {
    if (!vis(t.x - 2, t.y - 2, t.x + 2, t.y + 2)) continue;
    const [cx, cy] = toS(t.x, t.y);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.arc(cx + z * 0.4, cy + z * 0.4, t.r * z, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#2f6b2a";
    g.beginPath();
    g.arc(cx, cy, t.r * z, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3f8a37";
    g.beginPath();
    g.arc(cx - t.r * z * 0.25, cy - t.r * z * 0.25, t.r * z * 0.55, 0, Math.PI * 2);
    g.fill();
  }

  // people
  for (const p of s.peds) {
    if (!vis(p.x - 1, p.y - 1, p.x + 1, p.y + 1)) continue;
    const [px, py] = toS(p.x, p.y);
    person(g, px, py, z, p.color, s.time * 5 + p.x);
  }

  // cars
  for (const c of s.cars) {
    if (!vis(c.x - 3, c.y - 3, c.x + 3, c.y + 3)) continue;
    drawCar(g, ...toS(c.x, c.y), z, c, s.time);
  }

  // the player on foot
  if (!car) {
    const [px, py] = toS(s.player.x, s.player.y);
    g.fillStyle = "rgba(57,255,136,0.25)";
    g.beginPath();
    g.arc(px, py, z * 0.9, 0, Math.PI * 2);
    g.fill();
    person(g, px, py, z * 1.15, "#111", s.player.walk, "#39ff88");
    const near = nearestCar(s);
    if (near) {
      const [nx, ny] = toS(near.x, near.y);
      g.strokeStyle = near.health > 0 ? "#39ff88" : "#ff5a5f";
      g.lineWidth = 2;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.arc(nx, ny, z * 2.6, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
  }

  // arrow to the job when it is off screen, with the distance
  if (m && target) {
    const [mx, my] = toS(target.x, target.y);
    const off = mx < 0 || my < 0 || mx > w || my > h;
    const d = Math.hypot(target.x - s.player.x, target.y - s.player.y);
    const col = m.stage === "pickup" ? "#39ff88" : "#ff4fa3";
    if (off) {
      const a = Math.atan2(my - h / 2, mx - w / 2);
      const rx = w / 2 - 34;
      const ry = h / 2 - 34;
      const k = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
      const ex = w / 2 + Math.cos(a) * k;
      const ey = h / 2 + Math.sin(a) * k;
      g.save();
      g.translate(ex, ey);
      g.rotate(a);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(18, 0);
      g.lineTo(-10, -12);
      g.lineTo(-4, 0);
      g.lineTo(-10, 12);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = "#fff";
      g.font = `700 13px ${FONT}`;
      g.textAlign = "center";
      g.fillText(`${fa(Math.round(d))} م`, ex - Math.cos(a) * 26, ey - Math.sin(a) * 26);
    }
  }

  // job banner (top) and the latest message (bottom)
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (m) {
    const txt = m.stage === "pickup" ? `🧍 مسافر منتظر است (${fa(Math.max(0, Math.ceil(m.timeLeft)))} ثانیه)` : `📍 ببرید به «${m.dest.name}» (${fa(Math.max(0, Math.ceil(m.timeLeft)))} ثانیه)`;
    g.font = `700 15px ${FONT}`;
    const tw = g.measureText(txt).width + 24;
    g.fillStyle = "rgba(5,6,5,0.75)";
    g.beginPath();
    g.roundRect(w / 2 - tw / 2, 8, tw, 30, 15);
    g.fill();
    g.fillStyle = m.stage === "pickup" ? "#39ff88" : "#ff8fc4";
    g.fillText(txt, w / 2, 23);
  }
  if (s.note && s.time - s.note.t < 3.5) {
    g.globalAlpha = Math.min(1, 3.5 - (s.time - s.note.t));
    g.font = `600 14px ${FONT}`;
    const tw = g.measureText(s.note.text).width + 24;
    g.fillStyle = "rgba(5,6,5,0.8)";
    g.beginPath();
    g.roundRect(w / 2 - tw / 2, h - 46, tw, 30, 15);
    g.fill();
    g.fillStyle = "#fff";
    g.fillText(s.note.text, w / 2, h - 31);
    g.globalAlpha = 1;
  }

  // mini-map (top-left)
  const mm = Math.min(120, w * 0.26);
  const k = mm / SIZE;
  const mx0 = 10;
  const my0 = 46;
  g.fillStyle = "rgba(5,6,5,0.75)";
  g.fillRect(mx0 - 3, my0 - 3, mm + 6, mm + 6);
  g.fillStyle = "#3b3f45";
  g.fillRect(mx0, my0, mm, mm);
  g.fillStyle = "#8d887c";
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const b = block(i, j);
      g.fillStyle = kinds[i][j] === "club" ? "#39ff88" : kinds[i][j] === "park" ? "#5f8f4a" : "#8d887c";
      g.fillRect(mx0 + b.x0 * k, my0 + b.y0 * k, (b.x1 - b.x0) * k, (b.y1 - b.y0) * k);
    }
  if (target) {
    g.fillStyle = m!.stage === "pickup" ? "#39ff88" : "#ff4fa3";
    g.beginPath();
    g.arc(mx0 + target.x * k, my0 + target.y * k, 3 + pulse * 2, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(mx0 + s.player.x * k, my0 + s.player.y * k, 3, 0, Math.PI * 2);
  g.fill();
}

function person(g: CanvasRenderingContext2D, x: number, y: number, z: number, body: string, phase: number, trim?: string) {
  const sw = Math.sin(phase) * z * 0.12;
  g.fillStyle = "#2a2a2a";
  g.beginPath();
  g.arc(x - z * 0.15, y + sw, z * 0.12, 0, Math.PI * 2);
  g.arc(x + z * 0.15, y - sw, z * 0.12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(x, y, z * 0.32, z * 0.24, 0, 0, Math.PI * 2);
  g.fill();
  if (trim) {
    g.strokeStyle = trim;
    g.lineWidth = Math.max(1.5, z * 0.08);
    g.stroke();
  }
  g.fillStyle = "#e0b48c";
  g.beginPath();
  g.arc(x, y, z * 0.16, 0, Math.PI * 2);
  g.fill();
}

function drawCar(g: CanvasRenderingContext2D, x: number, y: number, z: number, c: Car, t: number) {
  const L = CAR.len * z;
  const W = CAR.wid * z;
  const broken = c.health <= 0;
  g.save();
  g.translate(x, y);
  g.rotate(c.angle);
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.beginPath();
  g.roundRect(-L / 2 + z * 0.3, -W / 2 + z * 0.3, L, W, z * 0.5);
  g.fill();
  g.fillStyle = broken ? "#555" : c.color;
  g.beginPath();
  g.roundRect(-L / 2, -W / 2, L, W, z * 0.5);
  g.fill();
  // windscreens and roof
  g.fillStyle = "#1b2633";
  g.fillRect(L * 0.08, -W * 0.38, L * 0.18, W * 0.76);
  g.fillRect(-L * 0.36, -W * 0.36, L * 0.12, W * 0.72);
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(-L * 0.22, -W * 0.36, L * 0.3, W * 0.72);
  // lights
  g.fillStyle = "#fff6c9";
  g.fillRect(L / 2 - z * 0.25, -W * 0.42, z * 0.2, W * 0.22);
  g.fillRect(L / 2 - z * 0.25, W * 0.2, z * 0.2, W * 0.22);
  g.fillStyle = "#e23b3b";
  g.fillRect(-L / 2 + z * 0.05, -W * 0.42, z * 0.16, W * 0.22);
  g.fillRect(-L / 2 + z * 0.05, W * 0.2, z * 0.16, W * 0.22);
  if (c.kind === "player-taxi") {
    g.fillStyle = "#050605";
    g.font = `900 ${Math.round(z * 0.55)}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("ATOM", -L * 0.08, 0);
  }
  g.restore();
  if (broken) {
    for (let k = 0; k < 3; k++) {
      const a = (t * 0.8 + k / 3) % 1;
      g.fillStyle = `rgba(90,90,90,${0.5 * (1 - a)})`;
      g.beginPath();
      g.arc(x + Math.sin(k * 2.1) * z * 0.5, y - a * z * 3, z * (0.5 + a), 0, Math.PI * 2);
      g.fill();
    }
  }
}
