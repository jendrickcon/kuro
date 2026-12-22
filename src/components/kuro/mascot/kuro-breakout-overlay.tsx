"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { KuroMascot } from "@/components/kuro/mascot/kuro-mascot";
import type {
  KuroFinishMode,
  KuroMascotState,
} from "@/lib/experience/mascot-3d/types";
import {
  createInitialPoofComboState,
  registerKuroPokeCombo,
  stepFreeRoamBody,
  type CornerName,
  type FreeRoamBodyState,
} from "@/lib/experience/mascot-3d/plush-physics";

export interface BreakoutStudioRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface KuroBreakoutOverlayProps {
  visible: boolean;
  initialPos: {
    x: number;
    y: number;
    launchVx?: number;
    launchVy?: number;
    corner?: CornerName;
  };
  studioRect?: BreakoutStudioRect | null;
  finishMode: KuroFinishMode;
  mascotState: KuroMascotState;
  reducedMotion: boolean;
  lowPowerMode: boolean;
  onToggleFinishMode?: () => void;
  onDockBack: () => void;
}

interface YarnPuffParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

const YARN_PUFF_COLORS = [
  "#EFE4CF", // warm oatmeal cream
  "#E7BD65", // golden fleece
  "#E06536", // terracotta coral knot
  "#38D8F5", // embroidered cyan thread
  "#5492D4", // cornflower yarn
];

/**
 * Full-screen transparent overlay when the user pulls plush Kuro past the
 * Loading Studio frame border. Kuro floats/bobs freely with starry eyes,
 * remains pokeable and tossable across the viewport, celebrates at 100%
 * (never auto-docked!), and provides a steady "Dock Kuro back" pill.
 */
export function KuroBreakoutOverlay({
  visible,
  initialPos,
  studioRect = null,
  finishMode,
  mascotState,
  reducedMotion,
  lowPowerMode,
  onToggleFinishMode,
  onDockBack,
}: KuroBreakoutOverlayProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>({
    x: initialPos.x,
    y: initialPos.y,
  });
  const [motion, setMotion] = useState<{
    angleDeg: number;
    scaleX: number;
    scaleY: number;
  }>({ angleDeg: 0, scaleX: 1, scaleY: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [yarnPuffs, setYarnPuffs] = useState<YarnPuffParticle[]>([]);
  const [pokeSignal, setPokeSignal] = useState(0);
  const [pokeComboStep, setPokeComboStep] = useState(1);
  const [poofSignal, setPoofSignal] = useState(0);
  const [happySignal, setHappySignal] = useState(0);
  const puffsRef = useRef<YarnPuffParticle[]>([]);
  const poofComboRef = useRef(createInitialPoofComboState());

  const bodyRef = useRef<FreeRoamBodyState>({
    x: initialPos.x,
    y: initialPos.y,
    vx: 0.14,
    vy: -0.18,
    dragging: false,
    spinVel: 0,
    angleDeg: 0,
    angularVel: 0,
    impactScaleX: 1,
    impactScaleY: 1,
    impactVelX: 0,
    impactVelY: 0,
    hitEdge: null,
    impactStrength: 0,
  });

  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTimeMs: number;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTimeMs: 0,
  });

  // Launch diagonally right out of the broken corner/wall + spawn warm yarn-puff burst
  useEffect(() => {
    if (!visible) {
      puffsRef.current = [];
      const raf = window.requestAnimationFrame(() => setYarnPuffs([]));
      return () => window.cancelAnimationFrame(raf);
    }

    const startX = Math.max(0.11, Math.min(0.89, initialPos.x));
    const startY = Math.max(0.14, Math.min(0.82, initialPos.y));
    const vx =
      initialPos.launchVx !== undefined
        ? initialPos.launchVx
        : startX < 0.5
          ? -0.34
          : 0.34;
    const vy =
      initialPos.launchVy !== undefined ? initialPos.launchVy : -0.26;

    bodyRef.current = {
      x: startX,
      y: startY,
      vx,
      vy,
      dragging: false,
      spinVel: initialPos.corner ? 2.4 : 1.5,
      angleDeg: 0,
      angularVel: (vx >= 0 ? 1 : -1) * (initialPos.corner ? 240 : 165),
      impactScaleX: 1.16,
      impactScaleY: 0.84,
      impactVelX: 0,
      impactVelY: 0,
      hitEdge: null,
      impactStrength: 0,
    };

    const spawned: YarnPuffParticle[] = !reducedMotion
      ? Array.from({ length: 18 }, (_, i) => {
          const baseAngle = Math.atan2(vy, vx);
          const fan =
            i < 10
              ? baseAngle + (i / 9 - 0.5) * 1.45
              : ((i - 10) / 8) * Math.PI * 2;
          const speed = (i < 10 ? 0.38 : 0.22) + (i % 4) * 0.085;
          return {
            id: i,
            x: startX,
            y: startY,
            vx: Math.cos(fan) * speed,
            vy: Math.sin(fan) * speed * 1.15 - 0.04,
            size: 8 + (i % 4) * 4,
            color: YARN_PUFF_COLORS[i % YARN_PUFF_COLORS.length],
            life: 1,
          };
        })
      : [];
    puffsRef.current = spawned;

    const raf = window.requestAnimationFrame(() => {
      setPos({ x: startX, y: startY });
      setYarnPuffs(spawned);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [visible, initialPos, reducedMotion]);

  // Free-roam floating & soft viewport edge-bounce physics + yarn-puff particle burst loop
  useEffect(() => {
    if (!visible || reducedMotion) return;

    let rafId = 0;
    let lastMs = performance.now();
    let elapsedSec = 0;

    const loop = (nowMs: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        lastMs = nowMs;
        rafId = requestAnimationFrame(loop);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      elapsedSec += dt;

      if (!bodyRef.current.dragging) {
        const stepped = stepFreeRoamBody(bodyRef.current, dt, elapsedSec);
        bodyRef.current = stepped;
        setPos({ x: stepped.x, y: stepped.y });
        setMotion({
          angleDeg: stepped.angleDeg ?? 0,
          scaleX: stepped.impactScaleX ?? 1,
          scaleY: stepped.impactScaleY ?? 1,
        });
        if (stepped.hitEdge) {
          setHappySignal((n) => n + 1);
        }
      }

      if (puffsRef.current.length > 0) {
        const drag = Math.exp(-3.1 * dt);
        const nextPuffs: YarnPuffParticle[] = [];
        for (const p of puffsRef.current) {
          const life = p.life - dt * 1.08;
          if (life <= 0) continue;
          const nvx = p.vx * drag;
          const nvy = (p.vy + 0.28 * dt) * drag;
          nextPuffs.push({
            ...p,
            x: p.x + nvx * dt,
            y: p.y + nvy * dt,
            vx: nvx,
            vy: nvy,
            life,
          });
        }
        puffsRef.current = nextPuffs;
        setYarnPuffs(nextPuffs);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [visible, reducedMotion]);

  if (!visible) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button[data-dock-btn='true']")) {
      return;
    }
    const now = performance.now();
    bodyRef.current.dragging = true;
    bodyRef.current.vx = 0;
    bodyRef.current.vy = 0;
    bodyRef.current.angularVel = 0;
    bodyRef.current.angleDeg = 0;
    bodyRef.current.impactScaleX = 1;
    bodyRef.current.impactScaleY = 1;
    setMotion({ angleDeg: 0, scaleX: 1, scaleY: 1 });
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTimeMs: now,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointers
    }
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!bodyRef.current.dragging) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - dragStateRef.current.lastTimeMs) / 1000);
    const vw = Math.max(320, window.innerWidth || 1280);
    const vh = Math.max(480, window.innerHeight || 800);

    const dxPx = e.clientX - dragStateRef.current.lastX;
    const dyPx = e.clientY - dragStateRef.current.lastY;

    const nextX = Math.max(0.09, Math.min(0.91, e.clientX / vw));
    const nextY = Math.max(0.13, Math.min(0.84, e.clientY / vh));

    const rawVx = dxPx / vw / dt;
    const rawVy = dyPx / vh / dt;
    bodyRef.current.x = nextX;
    bodyRef.current.y = nextY;
    bodyRef.current.vx = Math.max(-1.6, Math.min(1.6, rawVx * 0.65));
    bodyRef.current.vy = Math.max(-1.6, Math.min(1.6, rawVy * 0.65));

    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastY = e.clientY;
    dragStateRef.current.lastTimeMs = now;
    setPos({ x: nextX, y: nextY });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!bodyRef.current.dragging) return;
    const totalMoved = Math.hypot(
      e.clientX - dragStateRef.current.startX,
      e.clientY - dragStateRef.current.startY,
    );
    bodyRef.current.dragging = false;
    setIsDragging(false);
    if (dragStateRef.current.pointerId !== null) {
      try {
        e.currentTarget.releasePointerCapture(dragStateRef.current.pointerId);
      } catch {
        // ignore
      }
      dragStateRef.current.pointerId = null;
    }

    if (totalMoved < 9) {
      const res = registerKuroPokeCombo(poofComboRef.current, performance.now());
      poofComboRef.current = res.next;
      if (res.triggered) {
        setPoofSignal((n) => n + 1);
        onToggleFinishMode?.();
        if (!reducedMotion) {
          bodyRef.current.impactScaleX = 1.2;
          bodyRef.current.impactScaleY = 0.8;
          bodyRef.current.angularVel = 280;
        }
      } else {
        setPokeComboStep(res.step);
        setPokeSignal((n) => n + 1);
        if (!reducedMotion) {
          bodyRef.current.impactScaleX = 1.14;
          bodyRef.current.impactScaleY = 0.86;
          bodyRef.current.angularVel = (res.step % 2 === 0 ? 1 : -1) * 95;
        }
      }
    } else if (!reducedMotion) {
      bodyRef.current.angularVel = Math.max(
        -440,
        Math.min(440, bodyRef.current.vx * 290 - bodyRef.current.vy * 130),
      );
    }
  };

  return (
    <div
      data-testid="kuro-breakout-overlay"
      data-breakout-corner={initialPos.corner ?? "edge"}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none"
    >
      {/* Joyful burst of warm fuzzy yarn-puff particles on corner/wall breakout */}
      {yarnPuffs.length > 0 ? (
        <div
          aria-hidden="true"
          data-testid="yarn-puff-burst"
          className="pointer-events-none fixed inset-0"
        >
          {yarnPuffs.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: `${p.x * 100}%`,
                top: `${p.y * 100}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                opacity: Math.max(0, Math.min(1, p.life * 1.15)),
                transform: `translate(-50%, -50%) scale(${0.55 + p.life * 0.65})`,
                background: `radial-gradient(circle at 35% 35%, #FFF8EA 0%, ${p.color} 55%, rgba(20, 16, 14, 0.25) 100%)`,
                boxShadow: `0 0 ${Math.round(p.size * 0.6)}px ${p.color}66`,
              }}
            />
          ))}
        </div>
      ) : null}

      {/* Floating, tossable & pokeable escaped plush Kuro (always z-50 above z-40 dock bar!) */}
      <div
        data-testid="breakout-kuro-actor"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        style={{
          left: `${pos.x * 100}%`,
          top: `${pos.y * 100}%`,
          transform: reducedMotion
            ? "translate(-50%, -50%)"
            : `translate(-50%, -50%) rotate(${motion.angleDeg.toFixed(1)}deg) scale(${motion.scaleX.toFixed(3)}, ${motion.scaleY.toFixed(3)})`,
          touchAction: "none",
        }}
        className={`pointer-events-auto absolute z-50 flex flex-col items-center ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          className={`relative h-[190px] w-[190px] sm:h-[248px] sm:w-[248px] ${
            mascotState === "ready" && !isDragging && !reducedMotion
              ? "kuro-25d-float"
              : ""
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full"
            style={{
              background:
                mascotState === "ready"
                  ? "radial-gradient(circle, rgba(56, 232, 255, 0.32) 0%, rgba(245, 190, 88, 0.22) 48%, rgba(20, 18, 16, 0) 74%)"
                  : "radial-gradient(circle, rgba(56, 232, 255, 0.22) 0%, rgba(245, 190, 88, 0.14) 48%, rgba(20, 18, 16, 0) 74%)",
            }}
          />

          {/* Celebratory Spark Puffs When Episode Hits 100% While Kuro Is Free-Roaming */}
          {mascotState === "ready" ? (
            <div
              aria-hidden="true"
              data-testid="breakout-ready-sparks"
              className="pointer-events-none absolute -inset-4 z-20"
            >
              {[
                { left: "10%", top: "18%", color: "#38E8FF", size: 14, delay: "0s" },
                { left: "84%", top: "14%", color: "#F5BE58", size: 15, delay: "0.3s" },
                { left: "6%", top: "70%", color: "#F5BE58", size: 11, delay: "0.65s" },
                { left: "88%", top: "68%", color: "#38E8FF", size: 12, delay: "0.45s" },
                { left: "48%", top: "4%", color: "#FF7B5E", size: 12, delay: "0.15s" },
              ].map((sp, i) => (
                <svg
                  key={i}
                  viewBox="0 0 16 16"
                  width={sp.size}
                  height={sp.size}
                  className="kuro-ready-spark absolute"
                  style={{
                    left: sp.left,
                    top: sp.top,
                    color: sp.color,
                    animationDelay: sp.delay,
                  }}
                >
                  <path
                    d="M8 0.5 C8.8 5.6 10.4 7.2 15.5 8 C10.4 8.8 8.8 10.4 8 15.5 C7.2 10.4 5.6 8.8 0.5 8 C5.6 7.2 7.2 5.6 8 0.5 Z"
                    fill="currentColor"
                  />
                </svg>
              ))}
            </div>
          ) : null}

          <KuroMascot
            state={mascotState}
            finishMode={finishMode}
            eyeExpressionOverride="starry"
            showOrbitSparks
            motionEnabled={!reducedMotion}
            enable3D
            isHomeRoute={false}
            allowMascot3DSurface
            roomRoamMode
            pokeSignal={pokeSignal}
            pokeComboStep={pokeComboStep}
            poofSignal={poofSignal}
            happySignal={happySignal}
            lowPower={lowPowerMode}
            className="relative z-10 h-full w-full"
          />
        </div>
      </div>

      {/* Bottom dock pill aligned cleanly to the Loading Studio frame on desktop & inset safely inside mobile viewports */}
      <div
        data-testid="breakout-dock-bar"
        data-dock-placement="bottom-right"
        style={
          studioRect && typeof window !== "undefined" && window.innerWidth >= 768
            ? {
                right: `${Math.max(16, Math.round(window.innerWidth - studioRect.right + 14))}px`,
                bottom: `${Math.max(16, Math.round(window.innerHeight - studioRect.bottom + 14))}px`,
              }
            : undefined
        }
        className="pointer-events-auto fixed inset-x-3 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] z-40 flex max-w-[calc(100vw-1.5rem)] items-center justify-between gap-2 rounded-full border border-[#32C5E9]/45 bg-[#1C1612]/96 px-2.5 py-1.5 shadow-[0_16px_38px_rgba(0,0,0,0.72)] backdrop-blur-md sm:inset-x-auto sm:right-4 sm:w-auto sm:justify-start sm:gap-2.5 sm:px-3 sm:py-2 md:right-6 md:bottom-4"
      >
        <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 pl-1 text-xs font-medium text-[#32C5E9] sm:flex-initial">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {mascotState === "ready"
              ? "Episode ready · Kuro’s celebrating!"
              : "Kuro escaped · toss me!"}
          </span>
        </span>
        <button
          type="button"
          data-dock-btn="true"
          data-testid="dock-kuro-back-btn"
          onClick={onDockBack}
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#D94B2B] px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[#FAF7F2] transition-colors hover:bg-[#B83B1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] sm:px-3.5"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Dock Kuro back</span>
        </button>
      </div>
    </div>
  );
}
