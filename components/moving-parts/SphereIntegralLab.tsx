/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, StepForward, Sparkles, Sliders, Eye } from 'lucide-react';

interface SphereIntegralLabProps {
  isDarkMode: boolean;
  onGenerateInfographic?: (topic: string) => void;
}

const SphereIntegralLab: React.FC<SphereIntegralLabProps> = ({
  isDarkMode,
  onGenerateInfographic,
}) => {
  const [radius, setRadius] = useState<number>(3.0);
  const [sliceCount, setSliceCount] = useState<number>(24);
  // sweepProgress goes from 0 (x = -R) to 1 (x = +R)
  const [sweepProgress, setSweepProgress] = useState<number>(0.68);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(0.35);
  const [viewYaw, setViewYaw] = useState<number>(0.42);
  const [viewPitch, setViewPitch] = useState<number>(0.28);
  const [showWireframe, setShowWireframe] = useState<boolean>(true);
  const [revolveSpin, setRevolveSpin] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragModeRef = useRef<'none' | 'scrub' | 'orbit'>('none');
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const circleBoundsRef = useRef<{ cx: number; cy: number; pxRadius: number }>({
    cx: 200,
    cy: 200,
    pxRadius: 110,
  });

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setIsPlaying(false);
    }
  }, []);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      setSweepProgress((prev) => {
        const next = prev + dt * speed * 0.42;
        return next > 1 ? 0 : next;
      });
      setRevolveSpin((prev) => (prev + dt * 1.8) % (Math.PI * 2));

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  // Derived mathematical quantities
  const currentX = -radius + sweepProgress * 2 * radius;
  const activeSliceRadius = Math.sqrt(Math.max(0, radius * radius - currentX * currentX));
  const activeDiskArea = Math.PI * activeSliceRadius * activeSliceRadius;
  const dx = (2 * radius) / sliceCount;

  // Exact partial integral from -R to currentX: pi * [R^2*t - t^3/3] from -R to x
  const integralAntideriv = (t: number, R: number) => Math.PI * (R * R * t - (t * t * t) / 3);
  const exactPartialVolume =
    integralAntideriv(currentX, radius) - integralAntideriv(-radius, radius);
  const exactFullVolume = (4 / 3) * Math.PI * Math.pow(radius, 3);

  // Midpoint Riemann sum up to currentX and full Riemann sum for comparison
  let riemannPartialVolume = 0;
  let riemannFullVolume = 0;
  const activeDiskIndex = Math.min(
    sliceCount - 1,
    Math.max(0, Math.floor(sweepProgress * sliceCount))
  );

  for (let i = 0; i < sliceCount; i++) {
    const xLeft = -radius + i * dx;
    const xMid = xLeft + dx / 2;
    const yMid = Math.sqrt(Math.max(0, radius * radius - xMid * xMid));
    const diskVol = Math.PI * yMid * yMid * dx;
    riemannFullVolume += diskVol;
    if (xMid <= currentX + 1e-6) {
      riemannPartialVolume += diskVol;
    }
  }

  const approximationAccuracy = Math.max(
    0,
    Math.min(100, (1 - Math.abs(riemannFullVolume - exactFullVolume) / exactFullVolume) * 100)
  );

  // Draw the dual-panel canvas: Left = 2D Circle Equation + Moving Slice, Right = 3D Stacked Disks Revolution
  const renderCanvas = useCallback(() => {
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

    // Palette aligned with theme
    const colors = isDarkMode
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.11)',
          axis: 'rgba(148, 163, 184, 0.45)',
          divider: 'rgba(148, 163, 184, 0.16)',
          textPrimary: '#f1f5f9',
          textMuted: '#94a3b8',
          circleStroke: '#38bdf8',
          circleFill: 'rgba(56, 189, 248, 0.08)',
          sweptFill: 'rgba(14, 165, 233, 0.16)',
          activeStroke: '#f59e0b',
          activeFill: 'rgba(245, 158, 11, 0.28)',
          radiusVec: '#a78bfa',
          diskFront: 'rgba(56, 189, 248, 0.34)',
          diskRim: 'rgba(125, 211, 252, 0.72)',
          diskSide: 'rgba(2, 132, 199, 0.22)',
          activeDiskFront: 'rgba(245, 158, 11, 0.42)',
          activeDiskRim: '#fbbf24',
          wireframe: 'rgba(148, 163, 184, 0.22)',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(15, 23, 42, 0.06)',
          axis: 'rgba(15, 23, 42, 0.4)',
          divider: 'rgba(15, 23, 42, 0.1)',
          textPrimary: '#0f172a',
          textMuted: '#475569',
          circleStroke: '#0284c7',
          circleFill: 'rgba(2, 132, 199, 0.06)',
          sweptFill: 'rgba(2, 132, 199, 0.14)',
          activeStroke: '#d97706',
          activeFill: 'rgba(217, 119, 6, 0.24)',
          radiusVec: '#7c3aed',
          diskFront: 'rgba(2, 132, 199, 0.25)',
          diskRim: 'rgba(3, 105, 161, 0.65)',
          diskSide: 'rgba(14, 165, 233, 0.18)',
          activeDiskFront: 'rgba(217, 119, 6, 0.35)',
          activeDiskRim: '#d97706',
          wireframe: 'rgba(15, 23, 42, 0.15)',
        };

    // Clear background
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);

    const isStacked = width < 640;
    const leftW = isStacked ? width : Math.floor(width * 0.46);
    const leftH = isStacked ? Math.floor(height * 0.46) : height;
    const rightX0 = isStacked ? 0 : leftW;
    const rightY0 = isStacked ? leftH : 0;
    const rightW = isStacked ? width : width - leftW;
    const rightH = isStacked ? height - leftH : height;

    // Subtle divider between 2D circle and 3D solid of revolution
    ctx.strokeStyle = colors.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (isStacked) {
      ctx.moveTo(16, leftH);
      ctx.lineTo(width - 16, leftH);
    } else {
      ctx.moveTo(leftW, 18);
      ctx.lineTo(leftW, height - 18);
    }
    ctx.stroke();

    // =========================================================================
    // LEFT PANEL: 2D CIRCLE EQUATION x² + y² = R² WITH MOVING dx SLICE
    // =========================================================================
    const cx2d = leftW / 2;
    const cy2d = leftH / 2 + 12;
    const maxPxR = Math.min(leftW, leftH) * 0.34;
    // Scale visually slightly with radius slider (1..5 -> 60%..100% of maxPxR)
    const pxRadius = maxPxR * (0.58 + 0.42 * ((radius - 1) / 4));
    circleBoundsRef.current = { cx: cx2d, cy: cy2d, pxRadius };

    // Panel title
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('1. Generating Circle  (drag slice horizontally)', 18, 26);

    // Coordinate grid
    const gridStep = pxRadius / 4;
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    for (let i = -5; i <= 5; i++) {
      const gx = cx2d + i * gridStep;
      const gy = cy2d + i * gridStep;
      if (gx > 14 && gx < leftW - 14) {
        ctx.beginPath();
        ctx.moveTo(gx, 40);
        ctx.lineTo(gx, leftH - 22);
        ctx.stroke();
      }
      if (gy > 40 && gy < leftH - 22) {
        ctx.beginPath();
        ctx.moveTo(14, gy);
        ctx.lineTo(leftW - 14, gy);
        ctx.stroke();
      }
    }

    // X and Y Axes
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(22, cy2d);
    ctx.lineTo(leftW - 22, cy2d);
    ctx.moveTo(cx2d, leftH - 26);
    ctx.lineTo(cx2d, 42);
    ctx.stroke();

    // Axis labels
    ctx.font = 'italic 12px "IBM Plex Mono", monospace';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText('x', leftW - 24, cy2d - 7);
    ctx.textAlign = 'left';
    ctx.fillText('y = √(R² − x²)', cx2d + 8, 52);

    // Swept region under semicircle (from -R to currentX)
    const activePxX = cx2d + (currentX / radius) * pxRadius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx2d, cy2d, pxRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = colors.sweptFill;
    ctx.fillRect(cx2d - pxRadius, cy2d - pxRadius, activePxX - (cx2d - pxRadius), pxRadius * 2);
    ctx.restore();

    // Full circle outline
    ctx.beginPath();
    ctx.arc(cx2d, cy2d, pxRadius, 0, Math.PI * 2);
    ctx.fillStyle = colors.circleFill;
    ctx.fill();
    ctx.strokeStyle = colors.circleStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw Riemann slice strips inside the swept region
    const pxDx = (2 * pxRadius) / sliceCount;
    for (let i = 0; i < sliceCount; i++) {
      const xLeft = -radius + i * dx;
      const xMid = xLeft + dx / 2;
      if (xMid > currentX + 1e-6) continue;
      const yMid = Math.sqrt(Math.max(0, radius * radius - xMid * xMid));
      const sx = cx2d + (xLeft / radius) * pxRadius;
      const syH = (yMid / radius) * pxRadius;

      const isCurrent = i === activeDiskIndex;
      ctx.fillStyle = isCurrent ? colors.activeFill : 'rgba(56, 189, 248, 0.14)';
      ctx.strokeStyle = isCurrent ? colors.activeStroke : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = isCurrent ? 1.8 : 0.75;
      ctx.fillRect(sx, cy2d - syH, pxDx, syH * 2);
      ctx.strokeRect(sx, cy2d - syH, pxDx, syH * 2);
    }

    // Moving right-triangle showing R, x, and y = sqrt(R^2 - x^2)
    const activePxY = cy2d - (activeSliceRadius / radius) * pxRadius;
    // Horizontal leg (x)
    ctx.strokeStyle = colors.textPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx2d, cy2d);
    ctx.lineTo(activePxX, cy2d);
    ctx.stroke();

    // Vertical leg (y = r_slice)
    ctx.strokeStyle = colors.activeStroke;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(activePxX, cy2d);
    ctx.lineTo(activePxX, activePxY);
    ctx.stroke();

    // Hypotenuse (R)
    ctx.strokeStyle = colors.radiusVec;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(cx2d, cy2d);
    ctx.lineTo(activePxX, activePxY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active point on circumference
    ctx.beginPath();
    ctx.arc(activePxX, activePxY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = colors.activeStroke;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.bg;
    ctx.stroke();

    // Revolution arrow around X-axis to show 2D -> 3D coupling
    ctx.strokeStyle = colors.activeStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(activePxX, cy2d, 10, Math.max(8, (activeSliceRadius / radius) * pxRadius * 0.92), 0, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    // Labels for -R, +R, and live (x, y)
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(`-${radius.toFixed(1)}`, cx2d - pxRadius, cy2d + 16);
    ctx.fillText(`+${radius.toFixed(1)}`, cx2d + pxRadius, cy2d + 16);

    // Live point readout near slice
    ctx.fillStyle = colors.activeStroke;
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = currentX >= 0 ? 'left' : 'right';
    const labelOffsetX = currentX >= 0 ? 10 : -10;
    ctx.fillText(
      `y=${activeSliceRadius.toFixed(2)}`,
      activePxX + labelOffsetX,
      Math.max(54, activePxY - 6)
    );

    // =========================================================================
    // RIGHT PANEL: 3D SOLID OF REVOLUTION (STACKED CIRCULAR DISKS ALONG X-AXIS)
    // =========================================================================
    const cx3d = rightX0 + rightW / 2;
    const cy3d = rightY0 + rightH / 2 + 12;
    const scale3d = Math.min(rightW, rightH) * 0.34 * (0.58 + 0.42 * ((radius - 1) / 4));

    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('2. 3D Revolved Disks  (drag to rotate view)', rightX0 + 18, rightY0 + 26);

    const cosY = Math.cos(viewYaw);
    const sinY = Math.sin(viewYaw);
    const cosP = Math.cos(viewPitch);
    const sinP = Math.sin(viewPitch);

    const project = (xNorm: number, yNorm: number, zNorm: number) => {
      // Rotate around Y (yaw)
      const x1 = xNorm * cosY - zNorm * sinY;
      const z1 = xNorm * sinY + zNorm * cosY;
      // Rotate around X (pitch)
      const y2 = yNorm * cosP - z1 * sinP;
      const z2 = yNorm * sinP + z1 * cosP;
      const persp = 3.6 / (3.6 - z2 * 0.45);
      return {
        x: cx3d + x1 * scale3d * persp,
        y: cy3d - y2 * scale3d * persp,
        depth: z2,
      };
    };

    // Draw 3D revolution axis (X-axis)
    const axisStart = project(-1.35, 0, 0);
    const axisEnd = project(1.35, 0, 0);
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(axisStart.x, axisStart.y);
    ctx.lineTo(axisEnd.x, axisEnd.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'italic 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('axis of revolution (x)', axisEnd.x - 108, axisEnd.y - 10);

    // Optional sphere wireframe cage (meridians & latitude rings)
    if (showWireframe) {
      ctx.strokeStyle = colors.wireframe;
      ctx.lineWidth = 1;
      // 4 meridian rings
      for (let m = 0; m < 4; m++) {
        const phi = (m * Math.PI) / 4;
        ctx.beginPath();
        for (let s = 0; s <= 48; s++) {
          const theta = (s / 48) * Math.PI * 2;
          const xn = Math.cos(theta);
          const rn = Math.sin(theta);
          const yn = rn * Math.cos(phi);
          const zn = rn * Math.sin(phi);
          const pt = project(xn, yn, zn);
          if (s === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
    }

    // Build and depth-sort the visible circular disks
    interface DiskRenderItem {
      idx: number;
      xLeftNorm: number;
      xRightNorm: number;
      rNorm: number;
      depth: number;
      isCurrent: boolean;
    }

    const disks: DiskRenderItem[] = [];
    for (let i = 0; i < sliceCount; i++) {
      const xLeft = -radius + i * dx;
      const xRight = xLeft + dx;
      const xMid = (xLeft + xRight) / 2;
      if (xMid > currentX + 1e-6) continue;
      const yMid = Math.sqrt(Math.max(0, radius * radius - xMid * xMid));
      const xMidNorm = xMid / radius;
      const centerProj = project(xMidNorm, 0, 0);
      disks.push({
        idx: i,
        xLeftNorm: xLeft / radius,
        xRightNorm: xRight / radius,
        rNorm: yMid / radius,
        depth: centerProj.depth,
        isCurrent: i === activeDiskIndex,
      });
    }

    // Painter's algorithm: farthest first
    disks.sort((a, b) => a.depth - b.depth);

    const ringSteps = 32;
    for (const disk of disks) {
      if (disk.rNorm < 0.015) continue;

      const leftPts: { x: number; y: number }[] = [];
      const rightPts: { x: number; y: number }[] = [];

      for (let s = 0; s <= ringSteps; s++) {
        const ang = (s / ringSteps) * Math.PI * 2;
        const yn = disk.rNorm * Math.cos(ang);
        const zn = disk.rNorm * Math.sin(ang);
        leftPts.push(project(disk.xLeftNorm, yn, zn));
        rightPts.push(project(disk.xRightNorm, yn, zn));
      }

      // Draw cylindrical side band connecting left & right rims
      ctx.fillStyle = disk.isCurrent ? colors.activeDiskFront : colors.diskSide;
      ctx.beginPath();
      for (let s = 0; s <= ringSteps; s++) {
        if (s === 0) ctx.moveTo(leftPts[s].x, leftPts[s].y);
        else ctx.lineTo(leftPts[s].x, leftPts[s].y);
      }
      for (let s = ringSteps; s >= 0; s--) {
        ctx.lineTo(rightPts[s].x, rightPts[s].y);
      }
      ctx.closePath();
      ctx.fill();

      // Determine front-facing face based on yaw direction
      const frontPts = sinY >= 0 ? rightPts : leftPts;
      ctx.beginPath();
      for (let s = 0; s <= ringSteps; s++) {
        if (s === 0) ctx.moveTo(frontPts[s].x, frontPts[s].y);
        else ctx.lineTo(frontPts[s].x, frontPts[s].y);
      }
      ctx.closePath();
      ctx.fillStyle = disk.isCurrent ? colors.activeDiskFront : colors.diskFront;
      ctx.fill();
      ctx.strokeStyle = disk.isCurrent ? colors.activeDiskRim : colors.diskRim;
      ctx.lineWidth = disk.isCurrent ? 2 : 0.9;
      ctx.stroke();

      // On the active disk, animate a revolving radius spoke to visibly demonstrate rotation around X-axis
      if (disk.isCurrent) {
        const xMidNorm = (disk.xLeftNorm + disk.xRightNorm) / 2;
        const cPt = project(xMidNorm, 0, 0);
        const spokePt = project(
          xMidNorm,
          disk.rNorm * Math.cos(revolveSpin),
          disk.rNorm * Math.sin(revolveSpin)
        );
        ctx.strokeStyle = colors.activeStroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cPt.x, cPt.y);
        ctx.lineTo(spokePt.x, spokePt.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(spokePt.x, spokePt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = colors.activeStroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Bottom coupling caption
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(
      `Disk #${activeDiskIndex + 1}/${sliceCount}  ·  r = ${activeSliceRadius.toFixed(2)}  ·  dV = πr²dx = ${(activeDiskArea * dx).toFixed(2)}`,
      rightX0 + rightW / 2,
      rightY0 + rightH - 12
    );

    ctx.restore();
  }, [
    isDarkMode,
    radius,
    sliceCount,
    currentX,
    activeSliceRadius,
    activeDiskArea,
    activeDiskIndex,
    dx,
    viewYaw,
    viewPitch,
    showWireframe,
    revolveSpin,
  ]);

  // Render on state updates and container resize
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => renderCanvas());
    ro.observe(container);
    return () => ro.disconnect();
  }, [renderCanvas]);

  // Pointer interaction: left side scrubs x-slice, right side orbits 3D sphere
  const updateScrubFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const { cx, pxRadius } = circleBoundsRef.current;
    const normalized = (localX - (cx - pxRadius)) / (2 * pxRadius);
    const clamped = Math.max(0, Math.min(1, normalized));
    setSweepProgress(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const isStacked = rect.width < 640;
    const inLeftZone = isStacked ? localY < rect.height * 0.46 : localX < rect.width * 0.46;

    canvas.setPointerCapture(e.pointerId);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    if (inLeftZone) {
      dragModeRef.current = 'scrub';
      setIsPlaying(false);
      updateScrubFromPointer(e.clientX);
    } else {
      dragModeRef.current = 'orbit';
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current === 'scrub') {
      updateScrubFromPointer(e.clientX);
    } else if (dragModeRef.current === 'orbit') {
      const dxPx = e.clientX - lastPointerRef.current.x;
      const dyPx = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      setViewYaw((prev) => prev + dxPx * 0.008);
      setViewPitch((prev) => Math.max(-1.1, Math.min(1.1, prev + dyPx * 0.008)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current !== 'none') {
      dragModeRef.current = 'none';
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    setSweepProgress((prev) => {
      const step = 1 / sliceCount;
      const next = prev + step;
      return next > 1 ? step : next;
    });
  };

  const handleReset = () => {
    setRadius(3.0);
    setSliceCount(24);
    setSweepProgress(0.68);
    setViewYaw(0.42);
    setViewPitch(0.28);
    setSpeed(0.35);
    setIsPlaying(true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left / Main Stage: 2D Circle <-> 3D Integral Disks Canvas */}
      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        {/* Stage Header Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-tight">
              Volume of a Sphere via Circle Integral
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sweep the circle slice <span className="font-mono">x</span> to revolve disks of radius{' '}
              <span className="font-mono">y = √(R² − x²)</span> into a 3D sphere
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
              onClick={handleStepForward}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Advance by one disk slice"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>Step</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title="Reset simulation"
              aria-label="Reset simulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Dual Canvas */}
        <div ref={containerRef} className="relative flex-1 min-h-[420px] lg:min-h-[470px] w-full">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
          />
        </div>

        {/* Live Equation Derivation Strip */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                1. Circle Equation
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                x² + y² = R²
              </div>
              <div className="font-mono text-xs text-cyan-700 dark:text-cyan-400 mt-0.5 tabular-nums">
                r(x) = √({radius.toFixed(1)}² − ({currentX.toFixed(2)})²) = {activeSliceRadius.toFixed(2)}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                2. Disk Cross-Section Area
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                A(x) = π(R² − x²)
              </div>
              <div className="font-mono text-xs text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                A({currentX.toFixed(2)}) = {activeDiskArea.toFixed(2)} u²
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                3. Accumulated Volume Integral
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                V = ∫<sub>−R</sub><sup>x</sup> π(R² − t²) dt
              </div>
              <div className="font-mono text-xs text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                V({currentX.toFixed(2)}) = {exactPartialVolume.toFixed(2)} u³
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Zone: Control & Calculus Concept Deck */}
      <div className="lg:col-span-4 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Moving Part Parameters</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowWireframe((w) => !w)}
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                showWireframe
                  ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30'
                  : 'text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Cage</span>
            </button>
          </div>

          {/* Sweep Position Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sphere-x-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Slice Position (x)
              </label>
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {currentX >= 0 ? '+' : ''}
                {currentX.toFixed(2)} units
              </span>
            </div>
            <input
              id="sphere-x-slider"
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={sweepProgress}
              onChange={(e) => {
                setIsPlaying(false);
                setSweepProgress(parseFloat(e.target.value));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>−R ({(-radius).toFixed(1)})</span>
              <span>0</span>
              <span>+R (+{radius.toFixed(1)})</span>
            </div>
          </div>

          {/* Sphere Radius Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sphere-r-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Sphere Radius (R)
              </label>
              <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400 tabular-nums">
                {radius.toFixed(1)} units
              </span>
            </div>
            <input
              id="sphere-r-slider"
              type="range"
              min={1}
              max={5}
              step={0.1}
              value={radius}
              onChange={(e) => setRadius(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          {/* Number of Disks Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sphere-n-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Disk Slices (n)
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {sliceCount} disks · Δx = {dx.toFixed(2)}
              </span>
            </div>
            <input
              id="sphere-n-slider"
              type="range"
              min={4}
              max={72}
              step={2}
              value={sliceCount}
              onChange={(e) => setSliceCount(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          {/* Sweep Speed Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sphere-speed-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                Sweep Speed
              </label>
              <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                {(speed * 2).toFixed(1)}×
              </span>
            </div>
            <input
              id="sphere-speed-slider"
              type="range"
              min={0.1}
              max={1.2}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>

          {/* Numerical Convergence Readout */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Riemann Sum (up to x)</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {riemannPartialVolume.toFixed(2)} u³
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Full Disk Sum ({sliceCount} slices)</span>
              <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums">
                {riemannFullVolume.toFixed(2)} u³
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Exact Formula (⁴⁄₃πR³)</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {exactFullVolume.toFixed(2)} u³
              </span>
            </div>
            <div className="pt-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>Integral Convergence (n → ∞)</span>
                <span className="font-mono tabular-nums">{approximationAccuracy.toFixed(2)}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${approximationAccuracy}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Step-by-step Analytical Summary + Infographic Bridge */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            As <span className="font-mono">n → ∞</span>, summing disk volumes{' '}
            <span className="font-mono">π(R² − x²)Δx</span> evaluates to{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              π[R²x − x³/3]<sub>−R</sub><sup>R</sup> = ⁴⁄₃πR³
            </span>
            .
          </p>

          {onGenerateInfographic && (
            <button
              type="button"
              onClick={() =>
                onGenerateInfographic(
                  'Volume of a sphere derived from the equation of a circle x^2 + y^2 = R^2 using disk integration V = integral from -R to R of pi*(R^2 - x^2) dx = (4/3)*pi*R^3'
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

export default SphereIntegralLab;
