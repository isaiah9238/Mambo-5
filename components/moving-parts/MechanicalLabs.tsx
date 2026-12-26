/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Sparkles, Sliders } from 'lucide-react';

interface LabCommonProps {
  isDarkMode: boolean;
  onGenerateInfographic?: (topic: string) => void;
}

/* ============================================================================
 * 1. CRANK-SLIDER PISTON MECHANISM (Rotary -> Linear Reciprocating Motion)
 * ==========================================================================*/
export const CrankSliderLab: React.FC<LabCommonProps> = ({
  isDarkMode,
  onGenerateInfographic,
}) => {
  const [crankAngle, setCrankAngle] = useState<number>(0.75); // radians
  const [crankRadius, setCrankRadius] = useState<number>(1.0); // meters-scale units
  const [rodLength, setRodLength] = useState<number>(2.8);
  const [rpm, setRpm] = useState<number>(24);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const omega = (rpm * 2 * Math.PI) / 60;
      setCrankAngle((prev) => (prev + dt * omega) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, rpm]);

  const effectiveRod = Math.max(rodLength, crankRadius * 1.45);
  const sinA = Math.sin(crankAngle);
  const cosA = Math.cos(crankAngle);
  const crankX = crankRadius * cosA;
  const crankY = crankRadius * sinA;
  const rootTerm = Math.sqrt(Math.max(0.0001, effectiveRod * effectiveRod - crankY * crankY));
  const pistonX = crankX + rootTerm;
  const omega = (rpm * 2 * Math.PI) / 60;
  // dx/dt = -r*omega*sin(theta) * (1 + r*cos(theta) / sqrt(L^2 - r^2*sin^2(theta)))
  const pistonVelocity = -crankRadius * omega * sinA * (1 + (crankRadius * cosA) / rootTerm);
  const strokeLength = 2 * crankRadius;
  const angleDeg = ((crankAngle * 180) / Math.PI) % 360;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(340, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const c = isDarkMode
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.1)',
          text: '#f1f5f9',
          muted: '#94a3b8',
          flywheel: 'rgba(56, 189, 248, 0.12)',
          flywheelRim: '#38bdf8',
          crankArm: '#0284c7',
          rod: '#f59e0b',
          piston: '#34d399',
          cylinder: 'rgba(148, 163, 184, 0.25)',
          chamber: 'rgba(52, 211, 153, 0.12)',
          graphCurve: '#34d399',
          velCurve: '#f59e0b',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(15, 23, 42, 0.06)',
          text: '#0f172a',
          muted: '#475569',
          flywheel: 'rgba(2, 132, 199, 0.08)',
          flywheelRim: '#0284c7',
          crankArm: '#0369a1',
          rod: '#d97706',
          piston: '#059669',
          cylinder: 'rgba(15, 23, 42, 0.22)',
          chamber: 'rgba(5, 150, 105, 0.1)',
          graphCurve: '#059669',
          velCurve: '#d97706',
        };

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, width, height);

    // Upper 62% = mechanical linkage cutaway, Lower 38% = live displacement graph
    const mechH = Math.floor(height * 0.62);
    const graphTop = mechH + 14;
    const graphH = height - graphTop - 22;

    // Subtle grid in mechanical stage
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    for (let x = 24; x < width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x, mechH - 8);
      ctx.stroke();
    }
    for (let y = 24; y < mechH - 8; y += 32) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(width - 12, y);
      ctx.stroke();
    }

    // Scale mechanism cleanly to fit width
    const totalSpanUnits = crankRadius + effectiveRod + crankRadius + 1.4;
    const pxPerUnit = Math.min((width - 110) / totalSpanUnits, (mechH - 80) / (crankRadius * 2.5));
    const originX = 56 + crankRadius * pxPerUnit + 16;
    const originY = mechH / 2 + 6;

    const pinX = originX + crankX * pxPerUnit;
    const pinY = originY - crankY * pxPerUnit;
    const wristX = originX + pistonX * pxPerUnit;
    const wristY = originY;

    // Cylinder cutaway housing around piston travel
    const minPistonX = originX + (effectiveRod - crankRadius) * pxPerUnit;
    const maxPistonX = originX + (effectiveRod + crankRadius) * pxPerUnit;
    const pistonW = Math.max(36, pxPerUnit * 0.72);
    const pistonH = Math.max(44, pxPerUnit * 0.85);
    const cylLeft = minPistonX - pistonW * 0.65;
    const cylRight = maxPistonX + pistonW * 0.85;

    // Compressed chamber shade on right side of piston
    ctx.fillStyle = c.chamber;
    ctx.fillRect(wristX + pistonW * 0.45, originY - pistonH / 2 - 4, Math.max(0, cylRight - (wristX + pistonW * 0.45)), pistonH + 8);

    // Cylinder walls
    ctx.strokeStyle = c.cylinder;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cylLeft, originY - pistonH / 2 - 6);
    ctx.lineTo(cylRight, originY - pistonH / 2 - 6);
    ctx.lineTo(cylRight, originY + pistonH / 2 + 6);
    ctx.lineTo(cylLeft, originY + pistonH / 2 + 6);
    ctx.stroke();

    // Centerline guide
    ctx.strokeStyle = c.grid;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(originX - crankRadius * pxPerUnit - 18, originY);
    ctx.lineTo(cylRight + 10, originY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Flywheel disk
    const wheelR = crankRadius * pxPerUnit * 1.18;
    ctx.beginPath();
    ctx.arc(originX, originY, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = c.flywheel;
    ctx.fill();
    ctx.strokeStyle = c.flywheelRim;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Flywheel rotating spoke markers
    for (let k = 0; k < 6; k++) {
      const a = crankAngle + (k * Math.PI) / 3;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(originX + Math.cos(a) * 10, originY - Math.sin(a) * 10);
      ctx.lineTo(originX + Math.cos(a) * (wheelR - 5), originY - Math.sin(a) * (wheelR - 5));
      ctx.stroke();
    }

    // Crank Arm (Origin -> Crankpin)
    ctx.strokeStyle = c.crankArm;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(pinX, pinY);
    ctx.stroke();

    // Connecting Rod (Crankpin -> Wrist Pin)
    ctx.strokeStyle = c.rod;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    // Piston Head
    ctx.fillStyle = c.piston;
    ctx.beginPath();
    ctx.roundRect(wristX - pistonW * 0.45, originY - pistonH / 2, pistonW, pistonH, 6);
    ctx.fill();
    // Piston compression rings
    ctx.strokeStyle = c.bg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wristX + pistonW * 0.22, originY - pistonH / 2 + 2);
    ctx.lineTo(wristX + pistonW * 0.22, originY + pistonH / 2 - 2);
    ctx.moveTo(wristX + pistonW * 0.34, originY - pistonH / 2 + 2);
    ctx.lineTo(wristX + pistonW * 0.34, originY + pistonH / 2 - 2);
    ctx.stroke();

    // Pivot Pins (Main Bearing, Crankpin, Wrist Pin)
    const drawPin = (px: number, py: number, color: string) => {
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    };
    drawPin(originX, originY, c.flywheelRim);
    drawPin(pinX, pinY, c.rod);
    drawPin(wristX, wristY, c.piston);

    // Part Callout Labels
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.fillText(`Crank (r=${crankRadius.toFixed(1)})`, originX, originY + wheelR + 18);
    ctx.fillText(`Connecting Rod (L=${effectiveRod.toFixed(1)})`, (pinX + wristX) / 2, Math.min(pinY, wristY) - 16);
    ctx.fillText('Piston', wristX, originY - pistonH / 2 - 14);

    // =========================================================================
    // LOWER PANEL: SYNCHRONIZED POSITION x(θ) GRAPH
    // =========================================================================
    const gx0 = 44;
    const gw = width - 66;
    const gMidY = graphTop + graphH / 2;

    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(gx0, graphTop, gw, graphH);

    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText('Piston Displacement x(θ) over 360° Crank Rotation', gx0 + 8, graphTop + 15);

    const xMin = effectiveRod - crankRadius;
    const xMax = effectiveRod + crankRadius;

    ctx.strokeStyle = c.graphCurve;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let s = 0; s <= 120; s++) {
      const th = (s / 120) * Math.PI * 2;
      const px = crankRadius * Math.cos(th) + Math.sqrt(Math.max(0.0001, effectiveRod * effectiveRod - Math.pow(crankRadius * Math.sin(th), 2)));
      const norm = (px - xMin) / Math.max(0.001, xMax - xMin);
      const sx = gx0 + (s / 120) * gw;
      const sy = graphTop + graphH - 12 - norm * (graphH - 30);
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Live indicator dot on displacement curve
    const currNorm = (pistonX - xMin) / Math.max(0.001, xMax - xMin);
    const dotX = gx0 + (crankAngle / (Math.PI * 2)) * gw;
    const dotY = graphTop + graphH - 12 - currNorm * (graphH - 30);

    ctx.strokeStyle = c.rod;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(dotX, graphTop);
    ctx.lineTo(dotX, graphTop + graphH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
    ctx.fillStyle = c.piston;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = c.muted;
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('0°', gx0 + 12, graphTop + graphH + 14);
    ctx.fillText('180°', gx0 + gw / 2 + 10, graphTop + graphH + 14);
    ctx.fillText('360°', gx0 + gw, graphTop + graphH + 14);
    ctx.textAlign = 'right';
    ctx.fillText('TDC', gx0 - 6, graphTop + 20);
    ctx.fillText('BDC', gx0 - 6, graphTop + graphH - 8);
    void gMidY;

    ctx.restore();
  }, [isDarkMode, crankAngle, crankRadius, effectiveRod, crankX, crankY, pistonX]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight">
              Crank-Slider Piston Linkage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rotary flywheel motion drives a connecting rod and reciprocating linear piston
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCrankAngle(0.75);
                setCrankRadius(1.0);
                setRodLength(2.8);
                setRpm(24);
                setIsPlaying(true);
              }}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Reset mechanism"
              aria-label="Reset mechanism"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div ref={containerRef} className="relative flex-1 min-h-[420px] lg:min-h-[470px] w-full">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Kinematic Equation
              </div>
              <div className="font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums">
                x(θ) = r·cosθ + √(L² − r²sin²θ)
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Piston Position
              </div>
              <div className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {pistonX.toFixed(2)} u  (stroke {strokeLength.toFixed(1)} u)
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Instantaneous Velocity
              </div>
              <div className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {pistonVelocity >= 0 ? '+' : ''}
                {pistonVelocity.toFixed(2)} u/s
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="space-y-5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Linkage Parameters</span>
          </h3>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="crank-angle-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Crank Angle (θ)
              </label>
              <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400 tabular-nums">
                {angleDeg.toFixed(0)}°
              </span>
            </div>
            <input
              id="crank-angle-slider"
              type="range"
              min={0}
              max={Math.PI * 2}
              step={0.02}
              value={crankAngle}
              onChange={(e) => {
                setIsPlaying(false);
                setCrankAngle(parseFloat(e.target.value));
              }}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="crank-radius-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Crank Radius (r)
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {crankRadius.toFixed(2)} units
              </span>
            </div>
            <input
              id="crank-radius-slider"
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={crankRadius}
              onChange={(e) => setCrankRadius(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="rod-length-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Connecting Rod (L)
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {effectiveRod.toFixed(2)} units
              </span>
            </div>
            <input
              id="rod-length-slider"
              type="range"
              min={2.2}
              max={4.0}
              step={0.1}
              value={rodLength}
              onChange={(e) => setRodLength(parseFloat(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="crank-rpm-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Rotation Speed
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {rpm} RPM
              </span>
            </div>
            <input
              id="crank-rpm-slider"
              type="range"
              min={4}
              max={60}
              step={2}
              value={rpm}
              onChange={(e) => setRpm(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Shorter connecting rods increase piston acceleration near top dead center (TDC), producing an asymmetric velocity curve compared to pure harmonic motion.
          </p>
          {onGenerateInfographic && (
            <button
              type="button"
              onClick={() =>
                onGenerateInfographic(
                  'Crank-slider piston mechanism showing rotary crankshaft motion converted into linear reciprocating piston motion with kinematic displacement equation'
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              <span>Create Static Infographic for This Topic</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. PLANETARY EPICYCLIC GEAR TRAIN (Meshing Gears Driving Each Other)
 * ==========================================================================*/
type GearHoldMode = 'ring' | 'carrier';

export const PlanetaryGearLab: React.FC<LabCommonProps> = ({
  isDarkMode,
  onGenerateInfographic,
}) => {
  const [sunTeeth, setSunTeeth] = useState<number>(18);
  const [planetTeeth, setPlanetTeeth] = useState<number>(12);
  const [holdMode, setHoldMode] = useState<GearHoldMode>('ring');
  const [inputSpeed, setInputSpeed] = useState<number>(1.4); // rad/s of sun gear
  const [sunAngle, setSunAngle] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSunAngle((prev) => prev + dt * inputSpeed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, inputSpeed]);

  // Exact Willis planetary gear kinematics:
  // Ring teeth Zr = Zs + 2 * Zp
  const ringTeeth = sunTeeth + 2 * planetTeeth;
  let carrierAngle = 0;
  let ringAngle = 0;
  let planetSelfAngle = 0;
  let ratioText = '';

  if (holdMode === 'ring') {
    // Fixed Ring (w_r = 0): w_c = w_s * Zs / (Zs + Zr)
    carrierAngle = (sunAngle * sunTeeth) / (sunTeeth + ringTeeth);
    ringAngle = 0;
    // Relative to carrier: w_p_rel = -(w_s - w_c) * (Zs / Zp)
    // Absolute planet rotation: w_p = w_c - (w_s - w_c) * (Zs / Zp)
    planetSelfAngle = carrierAngle - ((sunAngle - carrierAngle) * sunTeeth) / planetTeeth;
    const ratio = (sunTeeth + ringTeeth) / sunTeeth;
    ratioText = `${ratio.toFixed(2)} : 1 reduction (Sun → Carrier)`;
  } else {
    // Fixed Carrier (w_c = 0): planets spin in place, reversing the Ring gear
    carrierAngle = 0;
    planetSelfAngle = (-sunAngle * sunTeeth) / planetTeeth;
    ringAngle = (-sunAngle * sunTeeth) / ringTeeth;
    const ratio = ringTeeth / sunTeeth;
    ratioText = `-${ratio.toFixed(2)} : 1 reverse (Sun → Ring)`;
  }

  const drawGear = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    teeth: number,
    modulePx: number,
    rotation: number,
    fillColor: string,
    strokeColor: string,
    internal = false
  ) => {
    const pitchR = (teeth * modulePx) / 2;
    const addendum = modulePx * 0.72;
    const dedendum = modulePx * 0.85;
    const rOuter = internal ? pitchR + dedendum : pitchR + addendum;
    const rInner = internal ? pitchR - addendum : pitchR - dedendum;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    if (internal) {
      // Draw outer solid ring boundary and cut inner toothed profile
      const outerShellR = rOuter + modulePx * 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, outerShellR, 0, Math.PI * 2);
      // Inner gear tooth loop (reverse winding)
      const step = (Math.PI * 2) / teeth;
      for (let i = teeth; i >= 0; i--) {
        const a0 = i * step;
        const a1 = a0 - step * 0.22;
        const a2 = a0 - step * 0.36;
        const a3 = a0 - step * 0.68;
        const a4 = a0 - step * 0.82;
        if (i === teeth) {
          ctx.moveTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
        }
        ctx.lineTo(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter);
        ctx.lineTo(Math.cos(a2) * rInner, Math.sin(a2) * rInner);
        ctx.lineTo(Math.cos(a3) * rInner, Math.sin(a3) * rInner);
        ctx.lineTo(Math.cos(a4) * rOuter, Math.sin(a4) * rOuter);
      }
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill('evenodd');
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      const step = (Math.PI * 2) / teeth;
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.18;
        const a2 = a0 + step * 0.32;
        const a3 = a0 + step * 0.62;
        const a4 = a0 + step * 0.76;
        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
        } else {
          ctx.lineTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
        }
        ctx.lineTo(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
        ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
        ctx.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
        ctx.lineTo(Math.cos(a4) * rInner, Math.sin(a4) * rInner);
      }
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Orientation spoke marker so rotation is clearly legible
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rInner * 0.78, 0);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Center axle hole
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, pitchR * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = isDarkMode ? '#0b1220' : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(340, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = isDarkMode ? '#0b1220' : '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.42;
    const modulePx = (maxR * 2) / (ringTeeth + 6);

    const sunPitchR = (sunTeeth * modulePx) / 2;
    const planetPitchR = (planetTeeth * modulePx) / 2;
    const orbitR = sunPitchR + planetPitchR;

    // 1. Ring Gear
    drawGear(
      ctx,
      cx,
      cy,
      ringTeeth,
      modulePx,
      ringAngle,
      isDarkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(71, 85, 105, 0.14)',
      isDarkMode ? '#94a3b8' : '#475569',
      true
    );

    // 2. Carrier Arm (triangular spider connecting 3 planet axles)
    const planetCount = 3;
    const planetPositions: { x: number; y: number; ang: number }[] = [];
    for (let i = 0; i < planetCount; i++) {
      const ang = carrierAngle + (i * Math.PI * 2) / planetCount;
      planetPositions.push({
        x: cx + Math.cos(ang) * orbitR,
        y: cy + Math.sin(ang) * orbitR,
        ang,
      });
    }

    ctx.save();
    ctx.strokeStyle = isDarkMode ? 'rgba(52, 211, 153, 0.5)' : 'rgba(5, 150, 105, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    planetPositions.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 3. Sun Gear (Center)
    drawGear(
      ctx,
      cx,
      cy,
      sunTeeth,
      modulePx,
      sunAngle,
      isDarkMode ? 'rgba(245, 158, 11, 0.25)' : 'rgba(217, 119, 6, 0.2)',
      isDarkMode ? '#fbbf24' : '#d97706',
      false
    );

    // 4. Three Planet Gears (phase offset ensures teeth mesh cleanly with Sun)
    for (let i = 0; i < planetCount; i++) {
      const p = planetPositions[i];
      const toothPhase = Math.PI / planetTeeth;
      // Compute phase alignment along the line of centers
      const relCarrierToPlanet = p.ang;
      const sunRelative = sunAngle - relCarrierToPlanet;
      const alignedPlanetRot =
        relCarrierToPlanet + Math.PI - (sunRelative * sunTeeth) / planetTeeth + toothPhase;

      drawGear(
        ctx,
        p.x,
        p.y,
        planetTeeth,
        modulePx,
        alignedPlanetRot,
        isDarkMode ? 'rgba(56, 189, 248, 0.24)' : 'rgba(2, 132, 199, 0.18)',
        isDarkMode ? '#38bdf8' : '#0284c7',
        false
      );
    }

    // Legend top-left
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = isDarkMode ? '#fbbf24' : '#d97706';
    ctx.fillText(`● Sun (${sunTeeth}T)`, 18, 26);
    ctx.fillStyle = isDarkMode ? '#38bdf8' : '#0284c7';
    ctx.fillText(`● Planets ×3 (${planetTeeth}T)`, 18, 44);
    ctx.fillStyle = isDarkMode ? '#34d399' : '#059669';
    ctx.fillText(`● Carrier Arm`, 18, 62);
    ctx.fillStyle = isDarkMode ? '#94a3b8' : '#475569';
    ctx.fillText(`● Ring (${ringTeeth}T)`, 18, 80);

    void planetSelfAngle;
    ctx.restore();
  }, [isDarkMode, sunTeeth, planetTeeth, ringTeeth, sunAngle, carrierAngle, ringAngle, planetSelfAngle]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight">
              Planetary Epicyclic Gear Train
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Interlocking sun, planet, carrier, and internal ring gears governed by Willis kinematics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSunTeeth(18);
                setPlanetTeeth(12);
                setHoldMode('ring');
                setInputSpeed(1.4);
                setIsPlaying(true);
              }}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Reset gears"
              aria-label="Reset gears"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div ref={containerRef} className="relative flex-1 min-h-[420px] lg:min-h-[470px] w-full">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Tooth Constraint
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                Z<sub>r</sub> = Z<sub>s</sub> + 2Z<sub>p</sub> = {ringTeeth}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Willis Gear Ratio
              </div>
              <div className="font-mono text-sm font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums">
                {ratioText}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Active Constraint
              </div>
              <div className="font-mono text-sm text-emerald-700 dark:text-emerald-400">
                {holdMode === 'ring' ? 'Ring Locked (ω_r = 0)' : 'Carrier Locked (ω_c = 0)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="space-y-5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Gear Train Controls</span>
          </h3>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Held / Stationary Member
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setHoldMode('ring')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  holdMode === 'ring'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Fixed Ring
              </button>
              <button
                type="button"
                onClick={() => setHoldMode('carrier')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  holdMode === 'carrier'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Fixed Carrier
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="sun-teeth-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Sun Gear Teeth (Z<sub>s</sub>)
              </label>
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {sunTeeth} teeth
              </span>
            </div>
            <input
              id="sun-teeth-slider"
              type="range"
              min={12}
              max={30}
              step={3}
              value={sunTeeth}
              onChange={(e) => setSunTeeth(parseInt(e.target.value, 10))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="planet-teeth-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Planet Gear Teeth (Z<sub>p</sub>)
              </label>
              <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400 tabular-nums">
                {planetTeeth} teeth
              </span>
            </div>
            <input
              id="planet-teeth-slider"
              type="range"
              min={9}
              max={18}
              step={3}
              value={planetTeeth}
              onChange={(e) => setPlanetTeeth(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="gear-speed-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Sun Drive Speed (ω<sub>s</sub>)
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {inputSpeed.toFixed(1)} rad/s
              </span>
            </div>
            <input
              id="gear-speed-slider"
              type="range"
              min={-3}
              max={3}
              step={0.2}
              value={inputSpeed}
              onChange={(e) => setInputSpeed(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Holding the outer ring turns the sun gear into a high-torque forward speed reducer; holding the carrier arm reverses the ring gear&apos;s direction.
          </p>
          {onGenerateInfographic && (
            <button
              type="button"
              onClick={() =>
                onGenerateInfographic(
                  'Planetary epicyclic gear train showing sun gear, planet gears, carrier arm, and internal ring gear with Willis gear ratio formulas'
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              <span>Create Static Infographic for This Topic</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. UNIT CIRCLE TO SINE & COSINE WAVE (Circular Motion -> Harmonic Waves)
 * ==========================================================================*/
export const HarmonicWaveLab: React.FC<LabCommonProps> = ({
  isDarkMode,
  onGenerateInfographic,
}) => {
  const [theta, setTheta] = useState<number>(0.85);
  const [amplitude, setAmplitude] = useState<number>(1.0);
  const [frequency, setFrequency] = useState<number>(1.0);
  const [showCosine, setShowCosine] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTheta((prev) => (prev + dt * 1.45 * frequency) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, frequency]);

  const sinVal = amplitude * Math.sin(theta);
  const cosVal = amplitude * Math.cos(theta);
  const deg = ((theta * 180) / Math.PI) % 360;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(340, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const c = isDarkMode
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.1)',
          axis: 'rgba(148, 163, 184, 0.45)',
          muted: '#94a3b8',
          circle: '#38bdf8',
          sine: '#f59e0b',
          cosine: '#a78bfa',
          link: 'rgba(245, 158, 11, 0.5)',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(15, 23, 42, 0.06)',
          axis: 'rgba(15, 23, 42, 0.4)',
          muted: '#475569',
          circle: '#0284c7',
          sine: '#d97706',
          cosine: '#7c3aed',
          link: 'rgba(217, 119, 6, 0.45)',
        };

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, width, height);

    const maxR = Math.min(width * 0.17, height * 0.32);
    const pxR = maxR * (0.5 + 0.5 * ((amplitude - 0.4) / 1.1));
    const cx = Math.max(pxR + 36, width * 0.22);
    const cy = height / 2;

    const waveX0 = cx + maxR + 46;
    const waveW = Math.max(120, width - waveX0 - 24);

    // Axes for circle
    ctx.strokeStyle = c.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - maxR - 18, cy);
    ctx.lineTo(cx + maxR + 18, cy);
    ctx.moveTo(cx, cy - maxR - 20);
    ctx.lineTo(cx, cy + maxR + 20);
    ctx.stroke();

    // Unit circle
    ctx.beginPath();
    ctx.arc(cx, cy, pxR, 0, Math.PI * 2);
    ctx.strokeStyle = c.circle;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rotating point
    const px = cx + Math.cos(theta) * pxR;
    const py = cy - Math.sin(theta) * pxR;

    // Cosine horizontal leg
    ctx.strokeStyle = c.cosine;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, cy);
    ctx.stroke();

    // Sine vertical leg
    ctx.strokeStyle = c.sine;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Radius arm
    ctx.strokeStyle = c.circle;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Angle arc
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(26, pxR * 0.35), 0, -theta, true);
    ctx.stroke();

    // Wave axis
    ctx.strokeStyle = c.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(waveX0, cy);
    ctx.lineTo(waveX0 + waveW, cy);
    ctx.moveTo(waveX0, cy - maxR - 20);
    ctx.lineTo(waveX0, cy + maxR + 20);
    ctx.stroke();

    // Horizontal mechanical linkage rod from rotating point to wave pen
    ctx.strokeStyle = c.link;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(waveX0, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sine Wave traced rightward from waveX0 (newest sample at waveX0)
    const cyclesVisible = 1.75;
    ctx.strokeStyle = c.sine;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const u = i / 180;
      const sx = waveX0 + u * waveW;
      const phase = theta - u * cyclesVisible * Math.PI * 2;
      const sy = cy - Math.sin(phase) * pxR;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Optional Cosine Wave
    if (showCosine) {
      ctx.strokeStyle = c.cosine;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const u = i / 180;
        const sx = waveX0 + u * waveW;
        const phase = theta - u * cyclesVisible * Math.PI * 2;
        const sy = cy - Math.cos(phase) * pxR;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active dots (circle tip + wave pen tip)
    const drawDot = (x: number, y: number, color: string) => {
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    drawDot(px, py, c.sine);
    drawDot(waveX0, py, c.sine);

    // Captions
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'left';
    ctx.fillText('1. Rotating Vector Arm', 18, 26);
    ctx.fillText('2. Coupled Harmonic Wave', waveX0, 26);

    ctx.restore();
  }, [isDarkMode, theta, amplitude, showCosine]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight">
              Unit Circle to Harmonic Wave
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              A rotating radius arm directly drives vertical sine and horizontal cosine projections
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTheta(0.85);
                setAmplitude(1.0);
                setFrequency(1.0);
                setShowCosine(true);
                setIsPlaying(true);
              }}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Reset wave"
              aria-label="Reset wave"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div ref={containerRef} className="relative flex-1 min-h-[420px] lg:min-h-[470px] w-full">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Angle (θ)
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                {deg.toFixed(0)}°  ({theta.toFixed(2)} rad)
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Vertical Projection (Sine)
              </div>
              <div className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                y = A·sin(θ) = {sinVal.toFixed(3)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Horizontal Projection (Cosine)
              </div>
              <div className="font-mono text-sm font-semibold text-violet-600 dark:text-violet-400 tabular-nums">
                x = A·cos(θ) = {cosVal.toFixed(3)}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="space-y-5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Wave Parameters</span>
          </h3>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="wave-theta-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Phase Angle (θ)
              </label>
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {deg.toFixed(0)}°
              </span>
            </div>
            <input
              id="wave-theta-slider"
              type="range"
              min={0}
              max={Math.PI * 2}
              step={0.02}
              value={theta}
              onChange={(e) => {
                setIsPlaying(false);
                setTheta(parseFloat(e.target.value));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="wave-amp-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Amplitude (A)
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {amplitude.toFixed(2)} units
              </span>
            </div>
            <input
              id="wave-amp-slider"
              type="range"
              min={0.4}
              max={1.5}
              step={0.05}
              value={amplitude}
              onChange={(e) => setAmplitude(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="wave-freq-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Angular Speed (ω)
              </label>
              <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                {frequency.toFixed(1)}×
              </span>
            </div>
            <input
              id="wave-freq-slider"
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={frequency}
              onChange={(e) => setFrequency(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          <label className="flex items-center justify-between pt-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Show Cosine Wave (90° shifted)</span>
            <input
              type="checkbox"
              checked={showCosine}
              onChange={(e) => setShowCosine(e.target.checked)}
              className="w-4 h-4 accent-violet-500 cursor-pointer"
            />
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Every simple harmonic oscillation is the shadow of uniform circular motion, linking geometry (<span className="font-mono">x² + y² = A²</span>) directly to periodic waves.
          </p>
          {onGenerateInfographic && (
            <button
              type="button"
              onClick={() =>
                onGenerateInfographic(
                  'Unit circle trigonometry showing how uniform circular motion generates coupled sine and cosine harmonic waves'
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              <span>Create Static Infographic for This Topic</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
