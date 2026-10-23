"use client";

import { useEffect, useRef, useState } from "react";
import { audio } from "../../systems/AudioManager";
import styles from "../minigames.module.css";
import { fa, formatTime, type MiniGameProps } from "../types";
import { exposeForTests, useCanvasLoop, useHudThrottle } from "../useCanvas";
import { VirtualStick } from "../VirtualStick";
import { armPose, BUCKET_CAP, type Controls, createExcavator, type ExcavatorState, SCENE, stepExcavator, swing, TRUCK } from "./engine";

const YELLOW = "#f6b21a";
const ORANGE = "#f07a12";
const VIEW = { y0: -1.05, y1: 4.6 };

/**
 * RC-excavator mini-game, side view of the club's sand area: soil pile on the right, dump truck on
 * the left. Joysticks on touch screens, keys on desktop. Models are temporary (simplified toys).
 */
export default function ExcavatorGame({ paused, onHud, onEnd }: MiniGameProps) {
  const sim = useRef<ExcavatorState>(createExcavator());
  const hud = useHudThrottle(onHud);
  const keys = useRef(new Set<string>());
  const sticks = useRef({ left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [msg, setMsg] = useState<string | null>(null);
  const sfx = useRef({ dig: 0, pour: 0, blocked: 0 });
  const ended = useRef(false);
  const pausedRef = useRef(paused);
  useEffect(() => exposeForTests(sim.current), []);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "q" || k === "e") {
        e.preventDefault();
        if (!e.repeat && !pausedRef.current) trySwing();
        return;
      }
      if (k.startsWith("arrow")) e.preventDefault();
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

  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 1600);
    return () => window.clearTimeout(t);
  }, [msg]);

  function trySwing() {
    swing(sim.current);
  }

  const canvas = useCanvasLoop((ctx, w, h, dt) => {
    const s = sim.current;
    if (!pausedRef.current && !ended.current) {
      const k = keys.current;
      const axis = (pos: string[], neg: string[]) => (pos.some((p) => k.has(p)) ? 1 : 0) - (neg.some((n) => k.has(n)) ? 1 : 0);
      const st = sticks.current;
      const c: Controls = {
        drive: clamp1(axis(["d"], ["a"]) + st.left.x),
        stick: clamp1(axis(["w"], ["s"]) + st.left.y),
        boom: clamp1(axis(["arrowup"], ["arrowdown"]) + st.right.y),
        bucket: clamp1(axis(["arrowright"], ["arrowleft"]) + st.right.x),
      };
      const fx = sfx.current;
      fx.dig -= dt;
      fx.pour -= dt;
      fx.blocked -= dt;
      for (const e of stepExcavator(s, c, dt)) {
        if (e.type === "dig" && fx.dig <= 0) {
          audio.dig();
          fx.dig = 0.18;
        } else if (e.type === "pour" && fx.pour <= 0) {
          audio.pour();
          fx.pour = 0.22;
        } else if (e.type === "blocked" && fx.blocked <= 0 && (c.boom || c.stick || c.bucket || c.drive)) {
          audio.blocked();
          fx.blocked = 0.5;
        } else if (e.type === "swingStart") {
          audio.blocked();
        } else if (e.type === "swingBlocked") {
          setMsg("این‌جا جای چرخیدن نیست؛ کمی جلو یا عقب بروید");
        } else if (e.type === "truckFull") {
          audio.truckHorn();
          setMsg(`کامیون پر شد! +${fa(50)} امتیاز`);
        }
      }
      if (s.over) {
        ended.current = true;
        const score = Math.round(s.score);
        onEnd({
          won: score > 0,
          headline: score > 0 ? `⏱️ وقت تمام شد — ${fa(score)} امتیاز` : "وقت تمام شد",
          lines: [
            `کامیون‌های پرشده: ${fa(s.trucksFilled)}`,
            `خاک جابه‌جاشده: ${fa(Math.round((s.delivered / BUCKET_CAP) * 10) / 10, 1)} جام`,
            score > 0 ? "برای امتیاز بیشتر، جام را پر کنید و کمتر خاک بریزید." : "جام را در تپه فرو کنید، با ← جمعش کنید، بعد بچرخید و روی کامیون با → خالی کنید.",
          ],
          score,
          detail: `${fa(s.trucksFilled)} کامیون`,
          stats: { trucks: s.trucksFilled, delivered: Math.round(s.delivered * 100) / 100, score },
        });
      }
    }
    hud([
      { label: "زمان", value: formatTime(s.timeLeft), warn: s.timeLeft < 15 },
      { label: "امتیاز", value: fa(Math.round(s.score)) },
      { label: "جام", value: `${fa(Math.round((s.load / BUCKET_CAP) * 100))}٪` },
      { label: "کامیون", value: s.truckAway > 0 ? "در راه" : `${fa(Math.round((s.truckLoad / TRUCK.cap) * 100))}٪` },
    ]);
    draw(ctx, w, h, s);
  });

  const setStick = (side: "left" | "right") => (x: number, y: number) => {
    sticks.current[side] = { x, y };
  };

  return (
    <div className={`${styles.digLayout} ${touch ? styles.digTouch : ""}`}>
      <div className={styles.canvasBox}>
        <canvas ref={canvas} className={styles.canvas} role="img" aria-label="محوطهٔ خاکی با بیل مکانیکی، تپهٔ خاک در سمت راست و کامیون در سمت چپ" />
        {msg && (
          <div className={styles.flash} role="status">
            {msg}
          </div>
        )}
      </div>
      {touch && (
        <>
          <p className={styles.rotateHint}>برای دید بهتر، گوشی را افقی بگیرید.</p>
          <div className={styles.padLeft}>
            <VirtualStick label="دستهٔ چپ" up="باز" down="بسته" left="◀ حرکت" right="حرکت ▶" onChange={setStick("left")} />
          </div>
          <div className={styles.padRight}>
            <VirtualStick label="دستهٔ راست" up="بوم ▲" down="بوم ▼" left="جمع" right="خالی" onChange={setStick("right")} />
          </div>
        </>
      )}
      <button type="button" className={`${styles.swingBtn} ${touch ? styles.swingBtnTouch : ""}`} onClick={trySwing} aria-label="چرخش کابین به سمت دیگر">
        🔄 چرخش
      </button>
    </div>
  );
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

/** Scene → canvas drawing. */
function draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: ExcavatorState) {
  const scale = Math.min(w / SCENE.width, h / (VIEW.y1 - VIEW.y0));
  const ox = (w - SCENE.width * scale) / 2;
  // sit on the bottom edge (next to the joysticks on phones)
  const oy = h;
  const X = (x: number) => ox + x * scale;
  const Y = (y: number) => oy - (y - VIEW.y0) * scale;
  ctx.clearRect(0, 0, w, h);

  // dark wall of the RC room
  const g = ctx.createLinearGradient(0, Y(VIEW.y1), 0, Y(0));
  g.addColorStop(0, "#1b1f22");
  g.addColorStop(1, "#2a2f33");
  ctx.fillStyle = g;
  ctx.fillRect(X(0), Y(VIEW.y1), SCENE.width * scale, (VIEW.y1 - VIEW.y0) * scale);
  // neon strip
  ctx.fillStyle = "#39ff88";
  ctx.shadowColor = "#39ff88";
  ctx.shadowBlur = 12;
  ctx.fillRect(X(0), Y(4.45), SCENE.width * scale, 0.04 * scale);
  ctx.shadowBlur = 0;

  // soil height field
  ctx.fillStyle = "#3a2a1c";
  ctx.fillRect(X(0), Y(SCENE.bedrock), SCENE.width * scale, (SCENE.bedrock - VIEW.y0) * scale + 2);
  ctx.beginPath();
  ctx.moveTo(X(0), Y(SCENE.bedrock));
  s.heights.forEach((hgt, i) => ctx.lineTo(X((i + 0.5) * SCENE.col), Y(hgt)));
  ctx.lineTo(X(SCENE.width), Y(SCENE.bedrock));
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, Y(1.4), 0, Y(SCENE.bedrock));
  sg.addColorStop(0, "#c89a63");
  sg.addColorStop(1, "#8a6239");
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = "#e0b47a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  s.heights.forEach((hgt, i) => (i ? ctx.lineTo(X((i + 0.5) * SCENE.col), Y(hgt)) : ctx.moveTo(X(0.05), Y(hgt))));
  ctx.stroke();

  drawTruck(ctx, s, X, Y, scale);
  drawExcavator(ctx, s, X, Y, scale);

  // falling soil
  ctx.fillStyle = "#c89a63";
  for (const gr of s.grains) ctx.fillRect(X(gr.x) - 2, Y(gr.y) - 2, 4, 4);
}

function drawTruck(ctx: CanvasRenderingContext2D, s: ExcavatorState, X: (x: number) => number, Y: (y: number) => number, scale: number) {
  // leaving (first half) / arriving (second half) from the left edge
  const t = s.truckAway;
  const off = t === 0 ? 0 : t > 1.5 ? -((3 - t) / 1.5) * 5 : -(t / 1.5) * 5;
  const x0 = TRUCK.x0 + off;
  const x1 = TRUCK.x1 + off;
  const box = (ax: number, ay: number, bx: number, by: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(X(ax), Y(by), (bx - ax) * scale, (by - ay) * scale);
  };
  // chassis + cab (cab on the left, bed on the right next to the excavator)
  box(x0 - 0.65, 0.35, x1, 0.75, "#2b2b2b");
  box(x0 - 0.6, 0.7, x0 - 0.05, 1.75, ORANGE);
  box(x0 - 0.5, 1.2, x0 - 0.15, 1.62, "#9fd6ff");
  // bed
  const fill = t === 0 ? s.truckLoad / TRUCK.cap : t > 1.5 ? 1 : 0;
  box(x0, TRUCK.bed - 0.25, x1, TRUCK.bed, YELLOW);
  box(x0, TRUCK.bed, x0 + 0.1, TRUCK.wall, YELLOW);
  box(x1 - 0.1, TRUCK.bed, x1, TRUCK.wall, YELLOW);
  if (fill > 0) {
    const top = TRUCK.bed + fill * (TRUCK.wall - TRUCK.bed - 0.05);
    ctx.fillStyle = "#c89a63";
    ctx.beginPath();
    ctx.moveTo(X(x0 + 0.1), Y(TRUCK.bed));
    ctx.lineTo(X(x0 + 0.1), Y(top));
    ctx.quadraticCurveTo(X((x0 + x1) / 2), Y(top + 0.25 * fill), X(x1 - 0.1), Y(top));
    ctx.lineTo(X(x1 - 0.1), Y(TRUCK.bed));
    ctx.fill();
  }
  // wheels
  ctx.fillStyle = "#111";
  for (const wx of [x0 - 0.25, x0 + 0.7, x1 - 0.45]) {
    ctx.beginPath();
    ctx.arc(X(wx), Y(0.33), 0.32 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#777";
  for (const wx of [x0 - 0.25, x0 + 0.7, x1 - 0.45]) {
    ctx.beginPath();
    ctx.arc(X(wx), Y(0.33), 0.12 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawExcavator(ctx: CanvasRenderingContext2D, s: ExcavatorState, X: (x: number) => number, Y: (y: number) => number, scale: number) {
  // seen from the side, a turning cab looks like its arm shortens and comes back on the other side
  const f = -s.facing * Math.cos(Math.PI * s.swingT);
  const bx = s.baseX;
  // tracks
  ctx.fillStyle = "#1d1d1d";
  roundRect(ctx, X(bx - 1.25), Y(0.62), 2.5 * scale, 0.62 * scale, 0.3 * scale);
  ctx.fill();
  ctx.fillStyle = "#555";
  for (let i = -1; i <= 1; i += 0.5) {
    ctx.beginPath();
    ctx.arc(X(bx + i), Y(0.31), 0.16 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // upper body: counterweight behind, cab in front (mirrors with the swing)
  const body = (ax: number, ay: number, bw: number, bh: number, c: string) => {
    const xa = bx + f * ax;
    const xb = bx + f * (ax + bw);
    ctx.fillStyle = c;
    ctx.fillRect(X(Math.min(xa, xb)), Y(ay + bh), Math.abs(xb - xa) * scale + 0.5, bh * scale);
  };
  body(-1.15, 0.65, 2.1, 0.6, YELLOW);
  body(-1.25, 0.7, 0.45, 0.5, "#2d2d2d");
  body(-0.15, 1.25, 0.95, 0.85, YELLOW);
  body(-0.05, 1.4, 0.75, 0.6, "#9fd6ff");
  // arm
  const p = armPose({ baseX: s.baseX, facing: f, boom: s.boom, stick: s.stick, bucket: s.bucket });
  ctx.lineCap = "round";
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 0.3 * scale;
  ctx.beginPath();
  ctx.moveTo(X(p.pivot.x), Y(p.pivot.y));
  ctx.lineTo(X(p.elbow.x), Y(p.elbow.y));
  ctx.stroke();
  ctx.lineWidth = 0.22 * scale;
  ctx.beginPath();
  ctx.moveTo(X(p.elbow.x), Y(p.elbow.y));
  ctx.lineTo(X(p.wrist.x), Y(p.wrist.y));
  ctx.stroke();
  // hydraulic cylinder on the boom
  ctx.strokeStyle = "#cfd3d6";
  ctx.lineWidth = 0.08 * scale;
  ctx.beginPath();
  ctx.moveTo(X(bx + f * 0.55), Y(0.95));
  ctx.lineTo(X((p.pivot.x + p.elbow.x) / 2), Y((p.pivot.y + p.elbow.y) / 2 - 0.1));
  ctx.stroke();
  // bucket: a cup from the wrist to the tip, opening towards the mouth side
  const dx = p.tip.x - p.wrist.x;
  const dy = p.tip.y - p.wrist.y;
  const len = Math.hypot(dx, dy) || 1;
  // mouth side in scene space (local clockwise normal, mirrored by facing)
  const nx = (dy / len) * Math.sign(f || 1);
  const ny = (-dx / len) * Math.sign(f || 1);
  const back = { x: p.wrist.x - nx * 0.42 + dx * 0.55, y: p.wrist.y - ny * 0.42 + dy * 0.55 };
  ctx.fillStyle = "#3b3f42";
  ctx.beginPath();
  ctx.moveTo(X(p.wrist.x), Y(p.wrist.y));
  ctx.quadraticCurveTo(X(back.x), Y(back.y), X(p.tip.x), Y(p.tip.y));
  ctx.lineTo(X(p.wrist.x + nx * 0.06), Y(p.wrist.y + ny * 0.06));
  ctx.closePath();
  ctx.fill();
  // load in the bucket
  if (s.load > 0.005) {
    ctx.fillStyle = "#c89a63";
    ctx.beginPath();
    const k = Math.min(1, s.load / BUCKET_CAP);
    ctx.arc(X((p.wrist.x + p.tip.x) / 2 + nx * 0.05), Y((p.wrist.y + p.tip.y) / 2 + ny * 0.05), (0.08 + 0.17 * k) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // pins
  ctx.fillStyle = "#222";
  for (const j of [p.pivot, p.elbow, p.wrist]) {
    ctx.beginPath();
    ctx.arc(X(j.x), Y(j.y), 0.07 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
