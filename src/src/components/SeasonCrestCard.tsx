import React from 'react';
import { formatRaceTime } from '../game/types';

interface SeasonCrestCardProps {
  mode: 'classic' | 'rush';
  rank: number | null;
  value: number | null; // score for classic, timeMs for rush
  height?: number | null;
  bestCombo?: number | null;
  dateLabel: string | null;
  titleOverride?: string;
}

interface TierStyle {
  border: string;
  bg: string;
  filigree: string;
  rankText: string;
  valueText: string;
  glow: string;
  labelColor: string;
}

function getTierStyle(rank: number | null, mode: 'classic' | 'rush'): TierStyle {
  if (rank === 1) {
    return {
      border: 'rgba(255, 212, 59, 0.75)',
      bg: 'linear-gradient(155deg, #3c260a 0%, #231434 55%, #160c24 100%)',
      filigree: '#ffd43b',
      rankText: '#ffe066',
      valueText: '#fff9db',
      glow: '0 0 14px rgba(255, 212, 59, 0.24), inset 0 1px 0 rgba(255, 243, 191, 0.25)',
      labelColor: mode === 'classic' ? '#ffa8a8' : '#74c0fc',
    };
  }
  if (rank === 2) {
    return {
      border: 'rgba(165, 216, 255, 0.62)',
      bg: 'linear-gradient(155deg, #1b2e47 0%, #1c1330 58%, #130b22 100%)',
      filigree: '#a5d8ff',
      rankText: '#d0ebff',
      valueText: '#f1f8ff',
      glow: '0 0 12px rgba(116, 192, 252, 0.18), inset 0 1px 0 rgba(227, 250, 252, 0.2)',
      labelColor: mode === 'classic' ? '#ffa8a8' : '#74c0fc',
    };
  }
  if (rank === 3) {
    return {
      border: 'rgba(232, 165, 112, 0.62)',
      bg: 'linear-gradient(155deg, #381e12 0%, #1f1232 58%, #140b23 100%)',
      filigree: '#e8a570',
      rankText: '#ffd8a8',
      valueText: '#fff4e6',
      glow: '0 0 12px rgba(232, 165, 112, 0.16), inset 0 1px 0 rgba(255, 216, 168, 0.18)',
      labelColor: mode === 'classic' ? '#ffa8a8' : '#74c0fc',
    };
  }
  if (rank !== null && rank <= 10) {
    return {
      border: 'rgba(177, 151, 252, 0.45)',
      bg: 'linear-gradient(155deg, #2b184a 0%, #19102c 65%, #120920 100%)',
      filigree: '#b197fc',
      rankText: '#d0bfff',
      valueText: '#f3f0ff',
      glow: 'inset 0 1px 0 rgba(208, 191, 255, 0.14)',
      labelColor: mode === 'classic' ? '#ffa8a8' : '#74c0fc',
    };
  }
  return {
    border: 'rgba(184, 165, 204, 0.2)',
    bg: 'linear-gradient(155deg, #1d1130 0%, #150d24 100%)',
    filigree: '#5d4975',
    rankText: '#9c8ab0',
    valueText: '#8c7aa1',
    glow: 'none',
    labelColor: mode === 'classic' ? '#a67b87' : '#6f8ea8',
  };
}

const CornerFiligree: React.FC<{ color: string; className: string }> = ({ color, className }) => (
  <svg
    viewBox="0 0 18 18"
    className={`pointer-events-none absolute h-3.5 w-3.5 ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M1 12V3.5L3.5 1H12"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeOpacity="0.9"
    />
    <path
      d="M4 9.5V5L5 4H9.5"
      stroke={color}
      strokeWidth="1"
      strokeOpacity="0.55"
    />
    <rect x="2.2" y="2.2" width="1.8" height="1.8" fill={color} fillOpacity="0.9" />
  </svg>
);

const RankEmblem: React.FC<{ rank: number | null; color: string }> = ({ rank, color }) => {
  if (rank === 1) {
    return (
      <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0" aria-hidden="true">
        <path
          d="M2 13L3.8 5.2L8.4 9L12 2L15.6 9L20.2 5.2L22 13H2Z"
          fill={color}
          stroke="#1a0d12"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <rect x="3" y="13" width="18" height="2" rx="0.6" fill={color} />
        <circle cx="12" cy="8.8" r="1.2" fill="#fff9db" />
      </svg>
    );
  }
  if (rank === 2 || rank === 3) {
    return (
      <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <path
          d="M9 1.5L15 4V9.2C15 12.6 12.5 15.1 9 16.5C5.5 15.1 3 12.6 3 9.2V4L9 1.5Z"
          fill={color}
          fillOpacity="0.24"
          stroke={color}
          strokeWidth="1.4"
        />
        <path
          d="M9 5.3L10.3 7.9L13.1 8.3L11.1 10.2L11.6 13L9 11.6L6.4 13L6.9 10.2L4.9 8.3L7.7 7.9L9 5.3Z"
          fill={color}
        />
      </svg>
    );
  }
  if (rank !== null && rank <= 10) {
    return (
      <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
        <polygon
          points="8,1.5 10.1,5.6 14.6,6.2 11.3,9.3 12.1,13.8 8,11.6 3.9,13.8 4.7,9.3 1.4,6.2 5.9,5.6"
          fill={color}
          fillOpacity="0.85"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
      <polygon
        points="8,2 13,8 8,14 3,8"
        fill="none"
        stroke={color}
        strokeWidth="1.3"
      />
    </svg>
  );
};

export const SeasonCrestCard: React.FC<SeasonCrestCardProps> = ({
  mode,
  rank,
  value,
  height = null,
  bestCombo = null,
  dateLabel,
  titleOverride,
}) => {
  const hasRecord = rank !== null && rank >= 1;
  const st = getTierStyle(hasRecord ? rank : null, mode);
  const modeTitle = titleOverride || (mode === 'classic' ? 'BAYANGAN' : 'KILAT');
  const formattedValue =
    value !== null && value > 0
      ? mode === 'classic'
        ? value.toLocaleString('id-ID')
        : formatRaceTime(value)
      : '—';

  return (
    <div
      className="relative flex min-w-0 flex-col items-center justify-between overflow-hidden rounded-lg border px-2 py-2.5 text-center"
      style={{
        borderColor: st.border,
        background: st.bg,
        boxShadow: st.glow,
      }}
    >
      {/* Engraved ninja corner flourishes */}
      <CornerFiligree color={st.filigree} className="left-0.5 top-0.5" />
      <CornerFiligree color={st.filigree} className="right-0.5 top-0.5 -scale-x-100" />
      <CornerFiligree color={st.filigree} className="bottom-0.5 left-0.5 -scale-y-100" />
      <CornerFiligree color={st.filigree} className="bottom-0.5 right-0.5 -scale-x-100 -scale-y-100" />

      {/* Top engraved hairline accent */}
      <div
        className="mb-1 flex items-center justify-center gap-1"
        style={{ color: st.labelColor }}
      >
        <span className="font-pixel text-[7.5px] tracking-widest">{modeTitle}</span>
      </div>

      {/* Rank badge with emblem */}
      <div className="flex items-center justify-center gap-1">
        <RankEmblem rank={hasRecord ? rank : null} color={st.filigree} />
        <span
          className="font-pixel text-[10px] leading-none tracking-wide"
          style={{ color: st.rankText }}
        >
          {hasRecord ? `RANK #${rank}` : 'BELUM ADA'}
        </span>
      </div>

      {/* Engraved horizontal divider with center diamond */}
      <div className="my-1.5 flex w-4/5 items-center gap-1">
        <div className="h-px flex-1" style={{ backgroundColor: st.filigree, opacity: 0.35 }} />
        <div
          className="h-1.5 w-1.5 rotate-45"
          style={{ backgroundColor: st.filigree, opacity: hasRecord ? 0.85 : 0.3 }}
        />
        <div className="h-px flex-1" style={{ backgroundColor: st.filigree, opacity: 0.35 }} />
      </div>

      {/* Recorded best score / time */}
      <div
        className="font-pixel text-[10px] leading-tight"
        style={{ color: st.valueText }}
      >
        {hasRecord ? formattedValue : '—'}
      </div>

      {/* Mode detail sub-line: height + combo for Bayangan, combo only for Kilat */}
      {hasRecord && (() => {
        const detailParts =
          mode === 'classic'
            ? [
                height !== null && height > 0 ? `${height}m` : null,
                bestCombo !== null && bestCombo >= 0 ? `Kombo ${bestCombo}` : null,
              ].filter(Boolean)
            : [bestCombo !== null && bestCombo >= 0 ? `Kombo ${bestCombo}` : null].filter(Boolean);
        if (detailParts.length === 0) return null;
        return (
          <div className="mt-0.5 truncate text-[8px] font-semibold text-[#e5dbff]/90">
            {detailParts.join(' · ')}
          </div>
        );
      })()}

      {/* Sub-label (date of achievement) */}
      <div className="mt-0.5 truncate text-[8.5px] text-[#cbb6e2]/75">
        {hasRecord ? dateLabel || 'Musim lalu' : 'Top 10 mingguan'}
      </div>
    </div>
  );
};
