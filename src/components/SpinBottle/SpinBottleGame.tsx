import React, { useRef, useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Shuffle, ChevronDown, ChevronUp, Users, Square } from 'lucide-react';
import { useSound } from '../../hooks/useSound';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import PeopleSetup, { Player, defaultBottlePlayers } from './PeopleSetup';
import EditableName from '../EditableName';

/* ─── helpers ──────────────────────────────────────────────────────────────── */

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// The same bottle as the landing page (see Landing.tsx), drawn in its 200×52 design units:
// neck points along +x, pivot at the middle, tip at x≈98.
const BOTTLE_BODY = new Path2D(
  'M-74 -22 H-4 C14 -22 22 -8 36 -8 H92 a6 6 0 0 1 0 16 H36 C22 8 14 22 -4 22 H-74 a22 22 0 0 1 0 -44Z'
);

function drawBottle(
  ctx: CanvasRenderingContext2D,
  scale: number,
  glowIntensity: number
) {
  const k = scale / 98;
  ctx.save();
  ctx.scale(k, k);

  // Shadow on the rug
  ctx.beginPath();
  ctx.ellipse(4, 10, 98, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5,8,31,0.35)';
  ctx.fill();

  // Green glass
  const glass = ctx.createLinearGradient(0, -22, 0, 22);
  glass.addColorStop(0, '#156a32');
  glass.addColorStop(0.45, '#2ea052');
  glass.addColorStop(1, '#0f4f25');
  ctx.fillStyle = glass;
  ctx.fill(BOTTLE_BODY);
  ctx.strokeStyle = '#0a3a1a';
  ctx.lineWidth = 1.5;
  ctx.stroke(BOTTLE_BODY);

  // Rani label with marigold stripes
  ctx.fillStyle = '#c2185b';
  ctx.fillRect(-62, -22, 34, 44);
  ctx.strokeStyle = '#f2a516';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-62, -9); ctx.lineTo(-28, -9);
  ctx.moveTo(-62, 9); ctx.lineTo(-28, 9);
  ctx.stroke();

  // Highlights
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-70, -14); ctx.lineTo(-8, -14); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(44, -4); ctx.lineTo(86, -4); ctx.stroke();

  // Spinning tip glow
  if (glowIntensity > 0) {
    const gR = 30 + glowIntensity * 18;
    const tip = ctx.createRadialGradient(98, 0, 0, 98, 0, gR);
    tip.addColorStop(0, `rgba(255,214,90,${+(0.9 * glowIntensity).toFixed(2)})`);
    tip.addColorStop(0.35, `rgba(242,165,22,${+(0.5 * glowIntensity).toFixed(2)})`);
    tip.addColorStop(1, 'rgba(242,165,22,0)');
    ctx.beginPath();
    ctx.arc(98, 0, gR, 0, Math.PI * 2);
    ctx.fillStyle = tip;
    ctx.fill();
  }
  ctx.restore();
}

/* ─── draw player avatar: circle with large initial only ────────────────────── */

/** Where the players sit around the table, shared by drawing and double-tap hit-testing. */
function seatGeometry(size: number, n: number) {
  const tableR = size * 0.44;
  // Circles at ~2/3 of the table radius so they stay well clear of the bottle
  const playerR = tableR * 0.66;
  const arcPerPlayer = (playerR * Math.PI * 2) / n;
  // Scale with canvas: max = 20% of tableR so circles grow on large screens
  const avatarR = Math.max(18, Math.min(tableR * 0.2, arcPerPlayer * 0.40));
  return { playerR, avatarR, segAngle: (Math.PI * 2) / n };
}

function seatAt(size: number, n: number, i: number) {
  const { playerR, segAngle } = seatGeometry(size, n);
  const angle = segAngle * i - Math.PI / 2;
  return { x: size / 2 + playerR * Math.cos(angle), y: size / 2 + playerR * Math.sin(angle) };
}

function drawPlayerHead(
  ctx: CanvasRenderingContext2D,
  px: number, py: number,
  r: number,
  color: string,
  name: string,
  isWinner: boolean
) {
  const [rr, gg, bb] = hexToRgb(color);

  /* ── circle fill with radial gradient ───────────────────────── */
  ctx.save();
  ctx.shadowColor  = 'rgba(0,0,0,0.50)';
  ctx.shadowBlur   = 10;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  const fill = ctx.createRadialGradient(px - r * 0.30, py - r * 0.30, 0, px, py, r);
  fill.addColorStop(0, `rgba(${Math.min(rr+65,255)},${Math.min(gg+65,255)},${Math.min(bb+65,255)},1)`);
  fill.addColorStop(0.6, color);
  fill.addColorStop(1,   `rgba(${Math.max(rr-30,0)},${Math.max(gg-30,0)},${Math.max(bb-30,0)},1)`);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  /* ── border ring ─────────────────────────────────────────────── */
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.strokeStyle = isWinner ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.32)';
  ctx.lineWidth   = isWinner ? 2.5 : 1.5;
  ctx.stroke();

  /* ── winner outer pulse ring ────────────────────────────────── */
  if (isWinner) {
    ctx.beginPath();
    ctx.arc(px, py, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${rr},${gg},${bb},0.48)`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  /* ── initial + name (two-line inside circle) ────────────────── */
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  ctx.save();
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  if (r >= 18) {
    // Compute name font size to fit within circle width
    const maxW      = r * 1.72;   // usable width ≈ 86% of diameter
    const baseSz    = Math.round(r * 0.26);
    const charW     = baseSz * 0.62;
    const maxChars  = Math.max(4, Math.floor(maxW / charW));
    const shortName = name.length > maxChars ? name.slice(0, maxChars - 1) + '…' : name;
    const nameSz    = Math.max(7, Math.min(baseSz, Math.floor(maxW / (shortName.length * 0.62))));

    // Initial (upper)
    ctx.font = `800 ${Math.round(r * 0.44)}px Mukta, system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(0,0,0,0.50)';
    ctx.lineWidth   = 3;
    ctx.lineJoin    = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.70)';
    ctx.shadowBlur  = 4;
    ctx.strokeText(initial, px, py - r * 0.20);
    ctx.fillStyle   = '#ffffff';
    ctx.fillText(initial, px, py - r * 0.20);

    // Name (lower)
    ctx.font = `700 ${nameSz}px Mukta, system-ui, sans-serif`;
    ctx.lineWidth   = 2;
    ctx.shadowBlur  = 3;
    ctx.strokeText(shortName, px, py + r * 0.42);
    ctx.fillStyle   = 'rgba(255,255,255,0.96)';
    ctx.fillText(shortName, px, py + r * 0.42);
  } else {
    // Very small circle: just initial
    ctx.font = `800 ${Math.round(r * 0.70)}px Mukta, system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth   = 3;
    ctx.lineJoin    = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.70)';
    ctx.shadowBlur  = 4;
    ctx.strokeText(initial, px, py);
    ctx.fillStyle   = '#ffffff';
    ctx.fillText(initial, px, py);
  }
  ctx.restore();
}

/* ─── canvas draw ───────────────────────────────────────────────────────────── */

function drawScene(
  ctx: CanvasRenderingContext2D,
  size: number,
  players: Player[],
  rotation: number,
  winnerIdx: number,
  isSpinning: boolean,
  isDark: boolean
) {
  const cx = size / 2;
  const cy = size / 2;
  const n = players.length;

  ctx.clearRect(0, 0, size, size);
  if (n === 0) return;

  /* ── table surface: a round neel rug, same weave as the landing page ── */
  const tableR = size * 0.44;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, tableR, 0, Math.PI * 2);
  const rug = ctx.createRadialGradient(cx, cy, 0, cx, cy, tableR);
  rug.addColorStop(0, '#23307a');
  rug.addColorStop(1, '#1b2563');
  ctx.fillStyle = rug;
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(26,23,64,0.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fill();
  ctx.restore();

  // Marigold border with a ring of woven diamonds inside it
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, tableR - 3, 0, Math.PI * 2);
  ctx.strokeStyle = '#f2a516';
  ctx.lineWidth = 3;
  ctx.stroke();
  const ringR = tableR - 14;
  const count = Math.max(24, Math.round((ringR * Math.PI * 2) / 22));
  const d = Math.max(3, size * 0.011);
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + ringR * Math.cos(a), cy + ringR * Math.sin(a));
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath();
    ctx.fillStyle = k % 2 ? '#d81b60' : '#f2a516';
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, tableR - 25, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(243,241,250,0.18)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 5]);
  ctx.stroke();
  ctx.restore();

  /* ── players ────────────────────────────────────────────────────────── */
  const { avatarR } = seatGeometry(size, n);

  players.forEach((player, i) => {
    const { x: px, y: py } = seatAt(size, n, i);
    const isWinner = i === winnerIdx;

    // Winner halo
    if (isWinner) {
      ctx.save();
      const [wr, wg, wb] = hexToRgb(player.color);
      const glowPulse = 0.75 + 0.25 * Math.sin(Date.now() * 0.006);
      const halo = ctx.createRadialGradient(px, py, avatarR, px, py, avatarR * 3.2);
      halo.addColorStop(0,   `rgba(${wr},${wg},${wb},${+(0.70 * glowPulse).toFixed(2)})`);
      halo.addColorStop(0.5, `rgba(${wr},${wg},${wb},${+(0.28 * glowPulse).toFixed(2)})`);
      halo.addColorStop(1,   `rgba(${wr},${wg},${wb},0)`);
      ctx.beginPath();
      ctx.arc(px, py, avatarR * 3.2, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();
      ctx.restore();
    }

    // Avatar: circle with initial + name inside
    drawPlayerHead(ctx, px, py, avatarR, player.color, player.name, isWinner);
  });

  /* ── centre pivot ───────────────────────────────────────────────────── */
  ctx.save();
  const pivotR = Math.max(6, size * 0.025);
  const pivotGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, pivotR);
  pivotGrad.addColorStop(0,   '#ffffff');
  pivotGrad.addColorStop(0.5, '#d0d0d0');
  pivotGrad.addColorStop(1,   '#888888');
  ctx.beginPath();
  ctx.arc(cx, cy, pivotR, 0, Math.PI * 2);
  ctx.fillStyle = pivotGrad;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  /* ── bottle ─────────────────────────────────────────────────────────── */
  const bottleScale = tableR * 0.44;
  const glowIntensity = isSpinning ? 0.5 : winnerIdx >= 0 ? 0.0 : 0.0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  drawBottle(ctx, bottleScale, glowIntensity);
  ctx.restore();
}

/* ─── physics constants ─────────────────────────────────────────────────────── */

// Friction factor applied per millisecond (delta-time independent).
// Equivalent to ×0.985 per frame at 60 fps → stops a hard flick in ~5 s.
const FRICTION_PER_MS = Math.pow(0.985, 1 / 16.667);

// Below this angular speed (rad/ms) the bottle is considered stopped
const STOP_THRESHOLD = 0.00014; // ≈ 0.5°/frame @ 60 fps

// Maximum flick speed the UI accepts (rad/ms).
const MAX_VELOCITY = 0.065; // ≈ 10 rotations/s at peak — feels like a real hard flick

/* ─── main component ────────────────────────────────────────────────────────── */

interface SpinBottleGameProps {
  soundEnabled: boolean;
  isDark: boolean;
  onWinner?: (player: Player) => void;
}

const SpinBottleGame: React.FC<SpinBottleGameProps> = ({ soundEnabled, isDark, onWinner }) => {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Rotation & animation
  const rotRef        = useRef(0);         // current bottle angle (radians)
  const velRef        = useRef(0);         // angular velocity (rad / ms)
  const animRef       = useRef(0);         // RAF handle
  const rafPulseRef   = useRef(0);         // winner-glow RAF handle
  const isSpinningRef = useRef(false);     // physics active?

  // Pointer drag tracking
  const isDraggingRef        = useRef(false);
  const lastPtrAngleRef      = useRef(0);  // previous angle from centre (rad)
  const lastPtrTimeRef       = useRef(0);  // timestamp of last pointermove
  // Sliding window of recent (deltaAngle, time) samples for velocity estimation
  const velSamplesRef        = useRef<{ dA: number; dt: number }[]>([]);
  const wasSpinningRef       = useRef(false); // was physics active when this drag began?

  const [size, setSize]         = useState(340);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [winnerIdx, setWinnerIdx]   = useState(-1);
  // collapsed by default on mobile, expanded on desktop
  const [playersExpanded, setPlayersExpanded] = useState(() => window.innerWidth >= 1024);
  // Double-tap (or double-click) a player on the table to rename them there.
  const [tableEdit, setTableEdit] = useState<{ id: string; x: number; y: number } | null>(null);
  const lastTapRef = useRef<{ t: number; x: number; y: number }>({ t: 0, x: 0, y: 0 });

  // Key bumped to v4 so the shared default names load fresh for existing users
  const [players, setPlayers] = useLocalStorage<Player[]>('stb-players-v4', defaultBottlePlayers());

  const { startBottleSpin, stopBottleSpin, playBottleStop } = useSound(soundEnabled);

  /* ── size observer ────────────────────────────────────────────────────── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const s = Math.min(r.width, r.height, 520);
      if (s > 40) setSize(s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ── render ───────────────────────────────────────────────────────────── */
  const render = useCallback(
    (rotation: number, wIdx: number, spinning: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      // Retina / high-DPI: render at device resolution so text & art are sharp
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawScene(ctx, size, players, rotation, wIdx, spinning, isDark);
    },
    [players, size, isDark]
  );

  useEffect(() => {
    render(rotRef.current, winnerIdx, isSpinning);
  }, [render, winnerIdx, isSpinning]);

  // Keep the winner glow pulsing
  useEffect(() => {
    if (winnerIdx < 0) return;
    const loop = () => {
      render(rotRef.current, winnerIdx, false);
      rafPulseRef.current = requestAnimationFrame(loop);
    };
    rafPulseRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafPulseRef.current);
  }, [winnerIdx, render]);

  // Leaving the game mid-spin stops the bottle and its sound, so nothing finishes off-screen.
  useEffect(() => () => {
    cancelAnimationFrame(animRef.current);
    cancelAnimationFrame(rafPulseRef.current);
    isSpinningRef.current = false;
    stopBottleSpin();
  }, [stopBottleSpin]);

  // Notify a parent (e.g. the Combo tab) whenever the bottle picks a player
  useEffect(() => {
    if (winnerIdx >= 0 && players[winnerIdx]) {
      onWinner?.(players[winnerIdx]);
    }
  }, [winnerIdx]); // eslint-disable-line

  /* ── helper: angle from canvas centre ────────────────────────────────── */
  const angleFromCentre = useCallback((clientX: number, clientY: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const r = canvas.getBoundingClientRect();
    return Math.atan2(clientY - (r.top + r.height / 2), clientX - (r.left + r.width / 2));
  }, []);

  /* ── helper: determine nearest player given current rotation ──────────── */
  const nearestPlayer = useCallback(
    (rotation: number): number => {
      const n = players.length;
      if (n === 0) return -1;
      const seg = (Math.PI * 2) / n;
      // Bottle neck points RIGHT (0 rad). Player i is at angle seg*i - π/2.
      // So the neck points at player i when rotation ≡ seg*i - π/2.
      // Rearranging: i ≈ (rotation + π/2) / seg  (mod n)
      const norm = ((rotation + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.round(norm / seg) % n;
    },
    [players.length]
  );

  /* ── snap animation: ease bottle to exact player angle ───────────────── */
  const snapToPlayer = useCallback(
    (idx: number) => {
      const n = players.length;
      if (n === 0) return;
      const seg = (Math.PI * 2) / n;
      const targetRot = seg * idx - Math.PI / 2;

      // Shortest delta to target (keeping accumulated rotations)
      let delta = ((targetRot - rotRef.current) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;

      const snapFrom = rotRef.current;
      const duration = 220; // ms
      const startTime = performance.now();

      const step = (now: number) => {
        const p = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3); // cubic ease-out
        rotRef.current = snapFrom + delta * eased;
        render(rotRef.current, idx, false);

        if (p < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          isSpinningRef.current = false;
          setIsSpinning(false);
          setWinnerIdx(idx);
          playBottleStop();
        }
      };
      animRef.current = requestAnimationFrame(step);
    },
    [players.length, render, playBottleStop]
  );

  /* ── physics loop: apply velocity + friction each frame ──────────────── */
  const startPhysics = useCallback(
    (initialVelocity: number) => {
      cancelAnimationFrame(animRef.current);
      cancelAnimationFrame(rafPulseRef.current);

      velRef.current = initialVelocity;
      isSpinningRef.current = true;
      setIsSpinning(true);
      setWinnerIdx(-1);

      // Pre-schedule sound for estimated stop time
      const estimatedSec = Math.log(STOP_THRESHOLD / Math.abs(initialVelocity)) /
        Math.log(FRICTION_PER_MS) / 1000;
      startBottleSpin(Math.max(0.5, estimatedSec), initialVelocity);

      let lastTime: number | null = null;

      const loop = (ts: number) => {
        if (lastTime === null) { lastTime = ts; animRef.current = requestAnimationFrame(loop); return; }
        const dt = Math.min(ts - lastTime, 64); // clamp for tab-switch gaps
        lastTime = ts;

        // Integrate
        rotRef.current += velRef.current * dt;
        // Apply friction
        velRef.current *= Math.pow(FRICTION_PER_MS, dt);

        render(rotRef.current, -1, true);

        if (Math.abs(velRef.current) > STOP_THRESHOLD) {
          animRef.current = requestAnimationFrame(loop);
        } else {
          velRef.current = 0;
          stopBottleSpin();
          const idx = nearestPlayer(rotRef.current);
          snapToPlayer(idx);
        }
      };

      animRef.current = requestAnimationFrame(loop);
    },
    [render, nearestPlayer, snapToPlayer, startBottleSpin, stopBottleSpin]
  );

  /* ── a tap that didn't move the bottle: two in quick succession on a player renames them ── */
  const onStillTap = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const last = lastTapRef.current;
      const isDouble = e.timeStamp - last.t < 400 && Math.hypot(x - last.x, y - last.y) < 24;
      lastTapRef.current = isDouble ? { t: 0, x: 0, y: 0 } : { t: e.timeStamp, x, y };
      if (!isDouble) return;
      const n = players.length;
      const { avatarR } = seatGeometry(size, n);
      const hit = players.findIndex((_, i) => {
        const seat = seatAt(size, n, i);
        return Math.hypot(x - seat.x, y - seat.y) <= avatarR * 1.2;
      });
      if (hit >= 0) {
        const seat = seatAt(size, n, hit);
        setTableEdit({ id: players[hit].id, x: seat.x, y: seat.y });
      }
    },
    [players, size]
  );

  /* ── pointer down: begin drag, cancel any ongoing physics ────────────── */
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (players.length < 2) return;

      // Interrupt physics so user can grab the bottle mid-spin
      wasSpinningRef.current = isSpinningRef.current;
      cancelAnimationFrame(animRef.current);
      cancelAnimationFrame(rafPulseRef.current);
      isSpinningRef.current = false;
      setIsSpinning(false);
      velRef.current = 0;
      // Cut the pre-scheduled spin sound immediately — otherwise it keeps
      // playing even though the bottle has visually stopped.
      if (wasSpinningRef.current) stopBottleSpin();

      isDraggingRef.current = true;
      setIsDragging(true);
      lastPtrAngleRef.current = angleFromCentre(e.clientX, e.clientY);
      lastPtrTimeRef.current  = e.timeStamp;
      velSamplesRef.current   = [];

      ;(e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    },
    [players.length, angleFromCentre, stopBottleSpin]
  );

  /* ── pointer move: rotate bottle live with the drag ──────────────────── */
  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDraggingRef.current) return;

      const now  = e.timeStamp;
      const angle = angleFromCentre(e.clientX, e.clientY);
      const dt   = now - lastPtrTimeRef.current;

      if (dt > 0) {
        let dA = angle - lastPtrAngleRef.current;
        // Clamp large jumps from wraparound (±π → ±2π edge)
        if (dA >  Math.PI) dA -= Math.PI * 2;
        if (dA < -Math.PI) dA += Math.PI * 2;

        rotRef.current += dA;
        render(rotRef.current, -1, false);

        // Store sample for velocity estimation (keep last 80 ms)
        velSamplesRef.current.push({ dA, dt });
        velSamplesRef.current = velSamplesRef.current.filter(
          (_, i, arr) => arr.slice(i).reduce((s, x) => s + x.dt, 0) <= 80
        );
      }

      lastPtrAngleRef.current = angle;
      lastPtrTimeRef.current  = now;
    },
    [angleFromCentre, render]
  );

  /* ── pointer up: compute flick velocity and release ──────────────────── */
  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      ;(e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);

      const samples = velSamplesRef.current;
      const hadSpin = wasSpinningRef.current;
      wasSpinningRef.current = false;

      // If the user had interrupted an in-progress spin and doesn't flick it
      // again, finish the stop the same way the Stop button does — otherwise
      // the bottle freezes with no result shown.
      const finalizeStop = () => {
        const idx = nearestPlayer(rotRef.current);
        snapToPlayer(idx);
      };

      if (samples.length === 0) {
        if (hadSpin) finalizeStop();
        else { render(rotRef.current, -1, false); onStillTap(e); }
        return;
      }

      // Weighted average: more recent samples get higher weight
      let wSum = 0, vSum = 0;
      samples.forEach(({ dA, dt }, i) => {
        const w = i + 1; // linear ramp: latest sample has highest weight
        vSum += (dA / dt) * w;
        wSum += w;
      });
      const flickVel = vSum / wSum; // rad / ms

      // Ignore micro-touches that weren't real flicks
      if (Math.abs(flickVel) < 0.0008) {
        if (hadSpin) finalizeStop();
        else { render(rotRef.current, -1, false); onStillTap(e); } // just redraw at rest
        return;
      }

      const clamped = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, flickVel));
      startPhysics(clamped);
    },
    [startPhysics, render, nearestPlayer, snapToPlayer, onStillTap]
  );

  /* ── button: stop the bottle mid-spin ───────────────────────────────── */
  const stopBottle = useCallback(() => {
    if (!isSpinningRef.current) return;
    cancelAnimationFrame(animRef.current);
    velRef.current = 0;
    stopBottleSpin();
    const idx = nearestPlayer(rotRef.current);
    snapToPlayer(idx);
  }, [nearestPlayer, snapToPlayer, stopBottleSpin]);

  /* ── button: simulate a random forceful flick ────────────────────────── */
  const randomFlick = useCallback(() => {
    if (players.length < 2 || isSpinningRef.current) return;
    setWinnerIdx(-1);
    const v = (0.030 + Math.random() * 0.035) * (Math.random() < 0.5 ? 1 : -1);
    startPhysics(v);
  }, [players.length, startPhysics]);

  /* ── keyboard ─────────────────────────────────────────────────────────── */
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') randomFlick();
    },
    [randomFlick]
  );

  const winner  = winnerIdx >= 0 ? players[winnerIdx] : null;
  const canFlick = players.length >= 2;

  /* ── cursor style ─────────────────────────────────────────────────────── */
  const cursor = isDragging
    ? 'cursor-grabbing'
    : isSpinning
    ? 'cursor-wait'
    : canFlick
    ? 'cursor-grab'
    : 'cursor-default';

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start w-full">
      {/* ── Stage: table, controls, result ── */}
      <div className="glass-card p-4 sm:p-8 flex flex-col items-center gap-5 min-w-0">
        <div
          ref={containerRef}
          className="relative w-full"
          style={{ maxWidth: 520, aspectRatio: '1 / 1' }}
        >
          <canvas
            ref={canvasRef}
            width={size}
            height={size}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            tabIndex={0}
            aria-label="Spin the bottle. Drag and flick it, or press Enter for a random spin"
            className={`${cursor} rounded-full select-none`}
            style={{ width: size, height: size, display: 'block', touchAction: 'none' }}
          />
          {tableEdit && players.some((p) => p.id === tableEdit.id) && (
            <div className="absolute -translate-x-1/2 -translate-y-1/2 w-40 z-10" style={{ left: tableEdit.x, top: tableEdit.y }}>
              <EditableName
                value={players.find((p) => p.id === tableEdit.id)!.name}
                onRename={(name) => setPlayers((ps) => ps.map((p) => (p.id === tableEdit.id ? { ...p, name } : p)))}
                maxLength={20}
                editing
                onEditingChange={(on) => { if (!on) setTableEdit(null); }}
                inputClassName="w-full text-center !shadow-lg"
              />
            </div>
          )}
        </div>

        {/* Result, or how to spin */}
        <div className="min-h-[64px] w-full max-w-md flex items-center justify-center" aria-live="polite">
          <AnimatePresence mode="wait">
            {winner && !isSpinning ? (
              <motion.div
                key={winner.id + String(winnerIdx)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className="flex items-center gap-3.5 w-full"
              >
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.1, type: 'spring', stiffness: 500 }}
                  className="w-14 h-14 rounded-full flex items-center justify-center text-white font-display text-2xl flex-shrink-0 pt-1"
                  style={{ backgroundColor: winner.color, boxShadow: '0 3px 0 rgba(26,23,64,0.3)' }}
                >
                  {winner.name[0]?.toUpperCase()}
                </motion.span>
                <span className="flex-1 min-w-0">
                  <span className="block text-stone-500 dark:text-stone-400 leading-tight">The bottle points at</span>
                  <span className="block font-display text-3xl leading-tight text-stone-900 dark:text-white truncate">{winner.name}</span>
                </span>
                <button
                  onClick={() => {
                    cancelAnimationFrame(rafPulseRef.current);
                    setWinnerIdx(-1);
                    render(rotRef.current, -1, false);
                  }}
                  className="icon-btn flex-shrink-0"
                  aria-label="Clear the result"
                  title="Clear the result"
                >
                  <RotateCcw size={17} />
                </button>
              </motion.div>
            ) : (
              <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hint text-center text-base">
                {!canFlick
                  ? 'Add at least two players to spin.'
                  : isSpinning
                  ? 'Round and round it goes…'
                  : 'Grab the bottle and flick it, or let it spin on its own. Double-tap a player to rename them.'}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="flex gap-2.5">
          <button onClick={stopBottle} disabled={!isSpinning} className="btn-secondary !min-h-[50px]" aria-label="Stop the bottle">
            <Square size={13} fill="currentColor" /> Stop
          </button>
          <button onClick={randomFlick} disabled={!canFlick || isSpinning} className="btn-primary !min-h-[50px] !px-8 !text-base">
            <Shuffle size={16} /> Spin for me
          </button>
        </div>
      </div>

      {/* ── Players panel ── */}
      <aside className="glass-card overflow-hidden lg:sticky lg:top-20">
        <button
          onClick={() => setPlayersExpanded((e) => !e)}
          className="w-full flex items-center gap-2 px-5 py-4 text-left hover:bg-[var(--raised)] transition-colors"
          aria-expanded={playersExpanded}
        >
          <Users size={17} className="text-crimson-600 dark:text-crimson-400 flex-shrink-0" />
          <span className="panel-title pt-1">Players</span>
          <span className="text-stone-500 dark:text-stone-400">{players.length}</span>
          <span className="ml-auto text-stone-500 dark:text-stone-400">
            {playersExpanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          </span>
        </button>
        <AnimatePresence initial={false}>
          {playersExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 flex flex-col overflow-hidden" style={{ height: 'clamp(320px, calc(100vh - 13rem), 640px)' }}>
                <PeopleSetup players={players} onChange={(p) => { setWinnerIdx(-1); setPlayers(p); }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
};

export default SpinBottleGame;
