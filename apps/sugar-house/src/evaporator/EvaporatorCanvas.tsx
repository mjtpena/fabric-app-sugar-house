import { useEffect, useRef } from 'react';

import { STAGE_SHORT } from '../domain/config';
import type { OpportunityStage } from '../model';
import type { EvaporatorViewProps } from './EvaporatorSvg';

const PANS: Array<{ stage: OpportunityStage; name: string; sub: string; x: number }> = [
  { stage: 'identified', name: 'Sap tank', sub: 'Identified · 25%', x: 64 },
  { stage: 'approved', name: 'Flue pan', sub: 'Approved · 60%', x: 244 },
  { stage: 'implemented', name: 'Syrup pan', sub: 'Implemented · 90%', x: 424 },
  { stage: 'verified', name: 'Finishing pan', sub: 'Verified · 100%', x: 604 },
];

interface SteamParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

export function EvaporatorCanvas({
  target,
  opportunities,
  summary,
  leaks,
  focusedOppId,
  focusedStage,
  onSelectStage,
  isDark,
}: EvaporatorViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let tick = 0;

    const leakingCount = opportunities.filter((o) => leaks.get(o.id)?.isLeaking).length;
    const maxPanMonthly = Math.max(10_000, ...PANS.map((p) => summary.stageTotalsMonthly[p.stage]));
    const focusedOpp = focusedOppId ? opportunities.find((o) => o.id === focusedOppId) ?? null : null;
    const activeStage = focusedOpp ? focusedOpp.stage : focusedStage;

    // Capped steam particles (deterministic initial spread)
    const particles: SteamParticle[] = Array.from({ length: leakingCount > 0 ? 28 : 0 }, (_, i) => ({
      x: (i % 2 === 0 ? 498 : 678) + ((i * 19) % 44) - 22,
      y: 174 - ((i * 11) % 120),
      vx: ((i % 5) - 2) * 0.14,
      vy: -0.45 - (i % 4) * 0.12,
      r: 8 + (i % 5) * 3.2,
      alpha: 0.14 + (i % 4) * 0.06,
    }));

    const draw = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      tick += 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 960;
      const h = 520;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      // Background & warm lamplight
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, isDark ? '#1a1410' : '#f7f1e8');
      bg.addColorStop(1, isDark ? '#120e0b' : '#efe4d4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const lamp = ctx.createRadialGradient(420, 90, 12, 420, 140, 420);
      lamp.addColorStop(0, isDark ? 'rgba(245,168,78,0.22)' : 'rgba(235,162,72,0.22)');
      lamp.addColorStop(1, 'rgba(245,168,78,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);

      const copperStroke = isDark ? '#d98a4e' : '#9c5221';
      const copperFill = isDark ? '#2a1e16' : '#f4e6d4';
      const textMain = isDark ? '#f5eadb' : '#2a1d14';
      const textMuted = isDark ? '#b8a38d' : '#6b5542';
      const shelfWood = isDark ? '#3a271b' : '#b78962';

      // Overhead beam & lamp
      ctx.fillStyle = shelfWood;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, 0, w, 16);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = copperStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(420, 16);
      ctx.lineTo(420, 48);
      ctx.stroke();
      ctx.fillStyle = copperStroke;
      ctx.beginPath();
      ctx.moveTo(398, 48);
      ctx.lineTo(442, 48);
      ctx.lineTo(434, 62);
      ctx.lineTo(406, 62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f7c873';
      ctx.beginPath();
      ctx.ellipse(420, 64, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Connecting pipes with animated glowing flow dots
      for (let i = 0; i < 3; i++) {
        const x1 = PANS[i].x + 148;
        const x2 = PANS[i + 1].x;
        ctx.fillStyle = copperStroke;
        ctx.fillRect(x1, 258, x2 - x1, 12);
        const phase = ((tick * 0.8 + i * 14) % (x2 - x1));
        ctx.fillStyle = '#ffe3a8';
        ctx.beginPath();
        ctx.arc(x1 + phase, 264, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising steam particles (leakage)
      for (const p of particles) {
        p.x += p.vx + Math.sin(tick * 0.03 + p.y * 0.05) * 0.15;
        p.y += p.vy;
        if (p.y < 36) {
          p.y = 176;
          p.x = (p.x < 580 ? 498 : 678) + Math.sin(tick + p.r) * 18;
        }
        const fade = Math.max(0, Math.min(1, (p.y - 36) / 140));
        ctx.fillStyle = isDark
          ? `rgba(245, 226, 204, ${(p.alpha * fade).toFixed(3)})`
          : `rgba(130, 96, 72, ${(p.alpha * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - fade * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // Four copper pans
      for (const pan of PANS) {
        const total = summary.stageTotalsMonthly[pan.stage];
        const fillPct = Math.max(0.08, Math.min(1, total / maxPanMonthly));
        const panH = 128;
        const liquidH = Math.round(panH * fillPct);
        const liquidY = 180 + (panH - liquidH);
        const isFocused = activeStage === pan.stage;

        // Firebox glow
        ctx.fillStyle = isDark ? '#4a2310' : '#d6a374';
        ctx.fillRect(pan.x + 8, 180 + panH + 4, 132, 14);
        ctx.fillStyle = pan.stage === 'verified' ? '#f5a642' : '#d97736';
        ctx.fillRect(pan.x + 28, 180 + panH + 7, 92, 6);

        // Pan body
        ctx.fillStyle = copperFill;
        ctx.strokeStyle = isFocused ? '#f5b041' : copperStroke;
        ctx.lineWidth = isFocused ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(pan.x, 180, 148, panH, 8);
        ctx.fill();
        ctx.stroke();

        // Animated liquid fill with gentle wave
        const liqGrad = ctx.createLinearGradient(0, liquidY, 0, 180 + panH);
        liqGrad.addColorStop(0, isDark ? '#e69b4f' : '#c86d24');
        liqGrad.addColorStop(1, isDark ? '#9e4d16' : '#8f3f10');
        ctx.fillStyle = liqGrad;
        ctx.beginPath();
        ctx.moveTo(pan.x + 3, 180 + panH - 3);
        ctx.lineTo(pan.x + 3, liquidY);
        for (let lx = 0; lx <= 142; lx += 14) {
          const wy = liquidY + Math.sin(tick * 0.05 + lx * 0.08 + pan.x) * 2.2;
          ctx.lineTo(pan.x + 3 + lx, wy);
        }
        ctx.lineTo(pan.x + 145, 180 + panH - 3);
        ctx.closePath();
        ctx.fill();

        // Rim
        ctx.fillStyle = copperStroke;
        ctx.beginPath();
        ctx.roundRect(pan.x - 4, 176, 156, 8, 4);
        ctx.fill();

        // Labels
        ctx.fillStyle = textMain;
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pan.name, pan.x + 74, 166);
        ctx.font = '700 13px ui-monospace, monospace';
        ctx.fillText(`$${Math.round(total).toLocaleString()}/mo`, pan.x + 74, 180 + panH + 34);
        ctx.fillStyle = textMuted;
        ctx.font = '10.5px system-ui, sans-serif';
        ctx.fillText(pan.sub, pan.x + 74, 180 + panH + 49);
      }

      // Leak badge if leaking
      if (leakingCount > 0) {
        ctx.fillStyle = isDark ? 'rgba(180,58,42,0.32)' : 'rgba(180,58,42,0.14)';
        ctx.strokeStyle = '#c9563c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(612, 86, 152, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = textMain;
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(`Steam leak · ${leakingCount} item${leakingCount > 1 ? 's' : ''}`, 624, 101);
        ctx.fillStyle = textMuted;
        ctx.font = '10px ui-monospace, monospace';
        ctx.fillText(`-$${summary.totalLeakMonthlyUsd.toLocaleString()}/mo eroded`, 624, 114);
      }

      // Draw-off shelf & bottles
      const bottleCount = Math.min(10, Math.max(1, Math.round(summary.cashInFyUsd / 35_000)));
      ctx.textAlign = 'left';
      ctx.fillStyle = textMain;
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(
        `Draw-off shelf · Cash banked in FY${String(target.fy).slice(-2)}: $${Math.round(summary.cashInFyUsd).toLocaleString()}`,
        64,
        376,
      );
      ctx.fillStyle = shelfWood;
      ctx.fillRect(64, 440, 688, 10);
      for (let i = 0; i < bottleCount; i++) {
        const bx = 82 + i * 64;
        ctx.fillStyle = copperStroke;
        ctx.fillRect(bx + 10, 392, 10, 8);
        ctx.fillStyle = isDark ? '#c8732a' : '#b85c1b';
        ctx.beginPath();
        ctx.roundRect(bx + 4, 400, 22, 40, 4);
        ctx.fill();
        ctx.fillStyle = isDark ? '#f5eadb' : '#fffaf2';
        ctx.fillRect(bx + 9, 414, 12, 12);
      }

      // Sight glass
      const runRateRatio = Math.min(1, summary.runRateUsd / Math.max(1, target.annualTargetUsd));
      const projectedRatio = Math.min(
        1,
        (summary.runRateUsd + summary.riskWeightedPipelineAnnualUsd) / Math.max(1, target.annualTargetUsd),
      );
      ctx.textAlign = 'center';
      ctx.fillStyle = textMain;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('Sight glass', 852, 94);
      ctx.fillStyle = textMuted;
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText('Run-rate vs target', 852, 108);

      ctx.fillStyle = isDark ? '#1e1915' : '#fbf6ef';
      ctx.strokeStyle = copperStroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(830, 126, 44, 280, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDark ? 'rgba(230,155,79,0.28)' : 'rgba(200,109,36,0.25)';
      ctx.beginPath();
      ctx.roundRect(836, 126 + 274 * (1 - projectedRatio), 32, Math.max(4, 274 * projectedRatio), 14);
      ctx.fill();

      ctx.fillStyle = isDark ? '#e69b4f' : '#c86d24';
      ctx.beginPath();
      ctx.roundRect(836, 126 + 274 * (1 - runRateRatio), 32, Math.max(6, 274 * runRateRatio), 14);
      ctx.fill();

      ctx.strokeStyle = '#e2a03f';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(816, 146);
      ctx.lineTo(892, 146);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = textMain;
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillText(
        `$${Math.round(summary.runRateUsd / 1000)}k / $${Math.round(target.annualTargetUsd / 1000)}k`,
        852,
        426,
      );
      ctx.fillStyle = textMuted;
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText(`${summary.coveragePct}% covered`, 852, 442);

      // Focused opp label
      if (focusedOpp) {
        ctx.fillStyle = isDark ? 'rgba(32,24,18,0.92)' : 'rgba(255,250,242,0.94)';
        ctx.strokeStyle = copperStroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(64, 72, 310, 54, 10);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = textMain;
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillText(focusedOpp.title.slice(0, 38), 78, 94);
        ctx.fillStyle = textMuted;
        ctx.font = '10.5px ui-monospace, monospace';
        ctx.fillText(`${STAGE_SHORT[focusedOpp.stage]} · ${focusedOpp.service}`, 78, 112);
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [target, opportunities, summary, leaks, focusedOppId, focusedStage, isDark]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 960;
    const y = ((e.clientY - rect.top) / rect.height) * 520;
    if (y >= 176 && y <= 340) {
      const hit = PANS.find((p) => x >= p.x && x <= p.x + 148);
      if (hit) {
        onSelectStage(focusedStage === hit.stage ? null : hit.stage);
        return;
      }
    }
    onSelectStage(null);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="h-full w-full cursor-pointer object-contain"
      aria-label="Animated Sugar House copper evaporator"
    />
  );
}
