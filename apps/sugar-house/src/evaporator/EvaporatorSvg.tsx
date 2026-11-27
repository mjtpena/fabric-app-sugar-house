import type { Opportunity, OpportunityStage, SavingsTarget } from '../model';
import { KIND_LABELS, STAGE_SHORT } from '../domain/config';
import type { LeakStatus, TargetSummary } from '../domain/rules';
import { riskWeightedMonthly } from '../domain/rules';

export type EvaporatorLens = 'stage' | 'service' | 'kind' | 'owner' | 'confidence';

export interface EvaporatorViewProps {
  target: SavingsTarget;
  opportunities: Opportunity[];
  summary: TargetSummary;
  leaks: Map<string, LeakStatus>;
  lens: EvaporatorLens;
  focusedOppId: string | null;
  focusedStage: OpportunityStage | null;
  onSelectStage: (stage: OpportunityStage | null) => void;
  onSelectOpp: (oppId: string | null) => void;
  isDark: boolean;
}

const PANS: Array<{ stage: OpportunityStage; name: string; sub: string; x: number }> = [
  { stage: 'identified', name: 'Sap tank', sub: 'Identified · 25%', x: 64 },
  { stage: 'approved', name: 'Flue pan', sub: 'Approved · 60%', x: 244 },
  { stage: 'implemented', name: 'Syrup pan', sub: 'Implemented · 90%', x: 424 },
  { stage: 'verified', name: 'Finishing pan', sub: 'Verified · 100%', x: 604 },
];

export function EvaporatorSvg({
  target,
  opportunities,
  summary,
  leaks,
  lens,
  focusedOppId,
  focusedStage,
  onSelectStage,
  isDark,
}: EvaporatorViewProps) {
  const maxPanMonthly = Math.max(
    10_000,
    ...PANS.map((p) => summary.stageTotalsMonthly[p.stage]),
  );

  const focusedOpp = focusedOppId ? opportunities.find((o) => o.id === focusedOppId) ?? null : null;
  const activeStage = focusedOpp ? focusedOpp.stage : focusedStage;

  const leakingOpps = opportunities.filter((o) => leaks.get(o.id)?.isLeaking);
  const bottleCount = Math.min(10, Math.max(1, Math.round(summary.cashInFyUsd / 35_000)));
  const runRateRatio = Math.min(1.15, summary.runRateUsd / Math.max(1, target.annualTargetUsd));
  const projectedRatio = Math.min(
    1.15,
    (summary.runRateUsd + summary.riskWeightedPipelineAnnualUsd) / Math.max(1, target.annualTargetUsd),
  );

  const bgTop = isDark ? '#1a1410' : '#f7f1e8';
  const bgBot = isDark ? '#120e0b' : '#efe4d4';
  const copperStroke = isDark ? '#d98a4e' : '#9c5221';
  const copperFill = isDark ? '#2a1e16' : '#f4e6d4';
  const liquidTop = isDark ? '#e69b4f' : '#c86d24';
  const liquidBot = isDark ? '#9e4d16' : '#8f3f10';
  const textMain = isDark ? '#f5eadb' : '#2a1d14';
  const textMuted = isDark ? '#b8a38d' : '#6b5542';
  const steamColor = isDark ? 'rgba(245, 226, 204, 0.42)' : 'rgba(130, 96, 72, 0.34)';
  const shelfWood = isDark ? '#3a271b' : '#b78962';

  return (
    <svg
      viewBox="0 0 960 520"
      className="h-full w-full select-none"
      role="img"
      aria-label="Sugar House copper evaporator showing four savings pipeline pans, steam leaks, draw-off bottles, and run-rate sight glass"
    >
      <defs>
        <linearGradient id="sh-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bgTop} />
          <stop offset="100%" stopColor={bgBot} />
        </linearGradient>
        <radialGradient id="sh-lamp" cx="46%" cy="22%" r="55%">
          <stop offset="0%" stopColor={isDark ? 'rgba(245,168,78,0.22)' : 'rgba(235,162,72,0.24)'} />
          <stop offset="100%" stopColor="rgba(245,168,78,0)" />
        </radialGradient>
        <linearGradient id="sh-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={liquidTop} />
          <stop offset="100%" stopColor={liquidBot} />
        </linearGradient>
        <linearGradient id="sh-pipe" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c97938" />
          <stop offset="50%" stopColor="#f3b668" />
          <stop offset="100%" stopColor="#c97938" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="960" height="520" fill="url(#sh-bg)" />
      <rect x="0" y="0" width="960" height="520" fill="url(#sh-lamp)" />

      {/* Overhead timber beam & brass lamp */}
      <rect x="0" y="0" width="960" height="16" fill={shelfWood} opacity={0.5} />
      <line x1="420" y1="16" x2="420" y2="48" stroke={copperStroke} strokeWidth="2" />
      <path d="M398 48 L442 48 L434 62 L406 62 Z" fill={copperStroke} />
      <ellipse cx="420" cy="64" rx="14" ry="5" fill="#f7c873" opacity={0.9} />

      {/* Connecting copper pipes between pans */}
      {[0, 1, 2].map((i) => {
        const x1 = PANS[i].x + 148;
        const x2 = PANS[i + 1].x;
        return (
          <g key={i}>
            <rect x={x1} y={258} width={x2 - x1} height={12} rx={3} fill="url(#sh-pipe)" opacity={0.85} />
            <circle cx={(x1 + x2) / 2} cy={264} r={4} fill="#ffe3a8" />
          </g>
        );
      })}

      {/* Steam plumes above Syrup & Finishing pans when leaking */}
      {leakingOpps.length > 0 && (
        <g data-testid="evaporator-steam-plumes">
          {[498, 678].map((cx, idx) => (
            <g key={cx} opacity={idx === 1 ? 0.95 : 0.65}>
              <path
                d={`M${cx} 175 C${cx - 24} 145, ${cx + 22} 120, ${cx - 8} 88 C${cx - 28} 68, ${cx + 12} 54, ${cx + 4} 38`}
                fill="none"
                stroke={steamColor}
                strokeWidth="22"
                strokeLinecap="round"
              />
              <path
                d={`M${cx + 16} 175 C${cx + 34} 148, ${cx - 8} 124, ${cx + 18} 95`}
                fill="none"
                stroke={steamColor}
                strokeWidth="12"
                strokeLinecap="round"
              />
            </g>
          ))}
          <g transform="translate(612, 86)">
            <rect
              x="0"
              y="0"
              width="148"
              height="34"
              rx="8"
              fill={isDark ? 'rgba(180,58,42,0.28)' : 'rgba(180,58,42,0.14)'}
              stroke="#c9563c"
              strokeWidth="1.2"
            />
            <text x="12" y="15" fontSize="11" fontWeight="600" fill={textMain}>
              Steam leak · {leakingOpps.length} item{leakingOpps.length > 1 ? 's' : ''}
            </text>
            <text x="12" y="28" fontSize="10" fill={textMuted} fontFamily="monospace">
              -${summary.totalLeakMonthlyUsd.toLocaleString()}/mo eroded
            </text>
          </g>
        </g>
      )}

      {/* Four copper evaporator pans */}
      {PANS.map((pan) => {
        const total = summary.stageTotalsMonthly[pan.stage];
        const stageOpps = opportunities.filter((o) => o.stage === pan.stage);
        const fillPct = Math.max(0.08, Math.min(1, total / maxPanMonthly));
        const panH = 128;
        const liquidH = Math.round(panH * fillPct);
        const liquidY = 180 + (panH - liquidH);
        const isFocused = activeStage === pan.stage;

        // Lens subtitle per pan
        let lensNote = `${stageOpps.length} opp${stageOpps.length === 1 ? '' : 's'}`;
        if (lens === 'service' && stageOpps.length > 0) {
          const top = stageOpps[0].service;
          lensNote = top;
        } else if (lens === 'kind' && stageOpps.length > 0) {
          lensNote = KIND_LABELS[stageOpps[0].kind];
        } else if (lens === 'owner' && stageOpps.length > 0) {
          lensNote = stageOpps[0].ownerName.split(' ')[0];
        } else if (lens === 'confidence' && stageOpps.length > 0) {
          const avg = Math.round(stageOpps.reduce((s, o) => s + o.confidencePct, 0) / stageOpps.length);
          lensNote = `Avg ${avg}% conf`;
        }

        return (
          <g
            key={pan.stage}
            transform={`translate(${pan.x}, 180)`}
            onClick={() => onSelectStage(focusedStage === pan.stage ? null : pan.stage)}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={`${pan.name}: $${total.toLocaleString()} per month`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStage(focusedStage === pan.stage ? null : pan.stage);
              }
            }}
          >
            {/* Copper arch firebox glow */}
            <rect x="8" y={panH + 4} width="132" height="14" rx="4" fill={isDark ? '#4a2310' : '#d6a374'} />
            <rect
              x="28"
              y={panH + 7}
              width="92"
              height="6"
              rx="3"
              fill={pan.stage === 'verified' ? '#f5a642' : '#d97736'}
              opacity={0.75}
            />

            {/* Pan body */}
            <rect
              x="0"
              y="0"
              width="148"
              height={panH}
              rx="8"
              fill={copperFill}
              stroke={isFocused ? '#f5b041' : copperStroke}
              strokeWidth={isFocused ? 3 : 2}
            />

            {/* Liquid fill */}
            <rect
              x="3"
              y={liquidY - 180}
              width="142"
              height={Math.max(8, liquidH - 3)}
              rx="5"
              fill="url(#sh-liquid)"
              opacity={0.88}
            />

            {/* Copper rim */}
            <rect x="-4" y="-4" width="156" height="8" rx="4" fill={copperStroke} />

            {/* Value & label */}
            <text x="74" y="-14" textAnchor="middle" fontSize="13" fontWeight="600" fill={textMain}>
              {pan.name}
            </text>
            <text x="74" y={panH + 34} textAnchor="middle" fontSize="13" fontWeight="700" fontFamily="monospace" fill={textMain}>
              ${Math.round(total).toLocaleString()}/mo
            </text>
            <text x="74" y={panH + 49} textAnchor="middle" fontSize="10.5" fill={textMuted}>
              {pan.sub} · {lensNote}
            </text>
          </g>
        );
      })}

      {/* Draw-off shelf with amber syrup bottles (Cash banked in FY) */}
      <g transform="translate(64, 386)">
        <text x="0" y="-10" fontSize="12" fontWeight="600" fill={textMain}>
          Draw-off shelf · Cash banked in FY{String(target.fy).slice(-2)}:{' '}
          <tspan fontFamily="monospace">${Math.round(summary.cashInFyUsd).toLocaleString()}</tspan>
        </text>
        <rect x="0" y="54" width="688" height="10" rx="3" fill={shelfWood} />
        {Array.from({ length: bottleCount }).map((_, idx) => {
          const bx = 18 + idx * 64;
          return (
            <g key={idx} transform={`translate(${bx}, 6)`}>
              <rect x="10" y="0" width="10" height="8" rx="2" fill={copperStroke} />
              <path
                d="M8 8 L22 8 L26 20 L26 46 C26 48 24 48 22 48 L8 48 C6 48 4 48 4 46 L4 20 Z"
                fill="url(#sh-liquid)"
                stroke={copperStroke}
                strokeWidth="1.2"
              />
              <rect x="9" y="24" width="12" height="12" rx="1.5" fill={isDark ? '#f5eadb' : '#fffaf2'} opacity={0.82} />
            </g>
          );
        })}
      </g>

      {/* Sight glass (Right column): Run-rate vs Annual Target */}
      <g transform="translate(804, 110)">
        <text x="48" y="-16" textAnchor="middle" fontSize="13" fontWeight="600" fill={textMain}>
          Sight glass
        </text>
        <text x="48" y="-2" textAnchor="middle" fontSize="10.5" fill={textMuted}>
          Run-rate vs target
        </text>

        {/* Glass tube */}
        <rect
          x="26"
          y="16"
          width="44"
          height="280"
          rx="22"
          fill={isDark ? '#1e1915' : '#fbf6ef'}
          stroke={copperStroke}
          strokeWidth="2.5"
        />

        {/* Projected (run-rate + weighted pipeline) ghost bar */}
        <rect
          x="32"
          y={16 + 274 * (1 - Math.min(1, projectedRatio))}
          width="32"
          height={Math.max(4, 274 * Math.min(1, projectedRatio))}
          rx="14"
          fill={liquidTop}
          opacity={0.28}
        />

        {/* Verified run-rate solid bar */}
        <rect
          x="32"
          y={16 + 274 * (1 - Math.min(1, runRateRatio))}
          width="32"
          height={Math.max(6, 274 * Math.min(1, runRateRatio))}
          rx="14"
          fill="url(#sh-liquid)"
        />

        {/* Target line at 100% */}
        <line x1="12" y1="36" x2="88" y2="36" stroke="#e2a03f" strokeWidth="2" strokeDasharray="5 3" />
        <text x="48" y="316" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="monospace" fill={textMain}>
          ${Math.round(summary.runRateUsd / 1000)}k / ${Math.round(target.annualTargetUsd / 1000)}k
        </text>
        <text x="48" y="332" textAnchor="middle" fontSize="10.5" fill={textMuted}>
          {summary.coveragePct}% covered
        </text>
      </g>

      {/* Focused opportunity callout */}
      {focusedOpp && (
        <g transform="translate(64, 72)">
          <rect
            x="0"
            y="0"
            width="310"
            height="58"
            rx="10"
            fill={isDark ? 'rgba(32,24,18,0.92)' : 'rgba(255,250,242,0.94)'}
            stroke={copperStroke}
            strokeWidth="1.5"
          />
          <text x="14" y="22" fontSize="12.5" fontWeight="600" fill={textMain}>
            {focusedOpp.title.slice(0, 38)}
          </text>
          <text x="14" y="42" fontSize="11" fill={textMuted} fontFamily="monospace">
            {STAGE_SHORT[focusedOpp.stage]} · ${riskWeightedMonthly(focusedOpp).toLocaleString()}/mo · {focusedOpp.service}
          </text>
        </g>
      )}
    </svg>
  );
}
