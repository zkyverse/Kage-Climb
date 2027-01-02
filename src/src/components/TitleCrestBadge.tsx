import React from 'react';
import { SpecialTitleId, getTitleRank } from '../game/ranks';

interface TitleCrestBadgeProps {
  trophies: number;
  isGameMaster?: boolean;
  specialTitle?: SpecialTitleId | null;
  compact?: boolean;
  showTrophies?: boolean;
  /** Disables heavy animated drop-shadow/shimmer layers for smooth 60fps scrolling in lists. */
  lite?: boolean;
}

/**
 * Bespoke sculpted SVG rank & prestige crests.
 * Outer protruding wings (Game Master & Executive) and swallow-tail ribbons
 * (Chairman) live outside the inner shimmer `overflow-hidden` layer so they
 * flare out crisply and never clip.
 * - Game Master: Grand multi-layered gold & crimson feathered wings + imperial jeweled crown
 * - Executive (Wakil GM): Sleeker silver-cyan & sapphire feathered wings + diamond star crest
 * - Chairman: Royal indigo & gold swallow-tail flowing ribbon banner + crest seal medallion
 * - V.I.P: Faceted emerald-jade & champagne-gold gem cartouche with corner stars (no wings/ribbons)
 */
export const TitleCrestBadge: React.FC<TitleCrestBadgeProps> = ({
  trophies,
  isGameMaster = false,
  specialTitle = null,
  compact = false,
  showTrophies = true,
  lite = false,
}) => {
  const rank = getTitleRank(trophies, isGameMaster, specialTitle);
  const gm = rank.isGameMaster;
  const isExec = rank.id === 'executive';
  const isVip = rank.id === 'vip';
  const isChairman = rank.id === 'chairman';
  const isSpecial = Boolean(rank.isSpecialTitle);
  const isHigh = gm || isSpecial || rank.id === 'shogun' || rank.id === 'amethyst' || rank.id === 'crimson';

  const isLegend = rank.id === 'amethyst';
  const isShogun = rank.id === 'shogun';
  const isMaster = rank.id === 'crimson';
  const isKilat = rank.id === 'silver';
  const isJade = rank.id === 'jade';

  const shimmerClass = lite
    ? ''
    : gm
      ? 'level-shimmer'
      : isExec
        ? 'level-sapphire-flow'
        : isVip
          ? 'level-jade-sweep'
          : isChairman
            ? 'level-amethyst-sweep'
            : isLegend
              ? 'title-sweep-legend'
              : isShogun
                ? 'title-sweep-shogun'
                : isKilat
                  ? 'title-sweep-kilat'
                  : isJade
                    ? 'title-sweep-jade'
                    : '';

  const auraClass = lite
    ? ''
    : gm
      ? 'level-grand-pulse'
      : isLegend
        ? 'title-aura-legend'
        : isShogun
          ? 'title-aura-shogun'
          : isMaster
            ? 'title-aura-master'
            : '';

  const sidePad = gm
    ? compact
      ? 'px-3.5 py-1.5 gap-1.5'
      : 'px-4.5 py-2 gap-2'
    : isExec
      ? compact
        ? 'px-3 py-1.5 gap-1.5'
        : 'px-4 py-1.5 gap-2'
      : isVip
        ? compact
          ? 'px-3.5 py-1.5 gap-1.5'
          : 'px-4.5 py-1.5 gap-2'
        : isChairman
          ? compact
            ? 'px-3 py-1.5 gap-1.5'
            : 'px-4 py-1.5 gap-2'
          : compact
            ? 'px-2.5 py-1.5 gap-1.5'
            : 'px-3 py-1.5 gap-2';

  // Horizontal margin keeps outer protruding wings / ribbons nicely separated from neighboring UI.
  const outerMargin = gm
    ? compact
      ? 'mx-4 mt-2.5'
      : 'mx-5 mt-3'
    : isExec
      ? compact
        ? 'mx-3 mt-2'
        : 'mx-4 mt-2.5'
      : isChairman
        ? compact
          ? 'mx-3 mt-1.5'
          : 'mx-4 mt-2'
        : isVip
          ? compact
            ? 'mx-1.5 mt-0.5'
            : 'mx-2 mt-0.5'
          : '';

  return (
    <div
      className={`relative inline-flex items-center select-none ${outerMargin} ${auraClass}`}
      style={
        auraClass || lite
          ? undefined
          : {
              filter: `drop-shadow(0 3px 0 rgba(13, 8, 22, 0.94)) drop-shadow(0 0 ${
                isExec ? '10px' : isSpecial ? '9px' : isHigh ? '7px' : '4px'
              } ${rank.glow})`,
            }
      }
    >
      {/* Subtle rising pixel purple flame aura wisps ONLY for Legenda Rembulan */}
      {!lite && isLegend && (
        <span className="pointer-events-none absolute inset-x-1 -top-1.5 z-0 flex justify-between px-2" aria-hidden="true">
          <span className="title-flame-wisp h-2 w-1.5 rounded-t-full bg-[#c084fc]/85 shadow-[0_0_5px_#a855f7]" />
          <span className="title-flame-wisp-d1 h-2.5 w-1.5 rounded-t-full bg-[#d8b4fe]/90 shadow-[0_0_6px_#9333ea]" />
          <span className="title-flame-wisp-d2 h-1.5 w-1.5 rounded-t-full bg-[#a855f7]/85 shadow-[0_0_5px_#c084fc]" />
        </span>
      )}
      {/* Subtle rising ember sparks for Shogun Puncak */}
      {!lite && isShogun && (
        <span className="pointer-events-none absolute inset-x-2 -top-1 z-0 flex justify-around" aria-hidden="true">
          <span className="title-flame-wisp h-1.5 w-1 rounded-t-full bg-[#ffd43b]/75 shadow-[0_0_4px_#f59f00]" />
          <span className="title-flame-wisp-d2 h-1.5 w-1 rounded-t-full bg-[#ff922b]/75 shadow-[0_0_4px_#fd7e14]" />
        </span>
      )}
      {/* ===================== OUTER PROTRUDING SILHOUETTES (NO CLIPPING) ===================== */}

      {/* GAME MASTER: Grand imperial multi-layered golden-crimson feathered wings */}
      {gm && (
        <>
          <svg
            className={`pointer-events-none absolute top-1/2 z-0 -translate-y-1/2 ${
              compact ? '-left-[19px] h-[34px] w-[26px]' : '-left-[25px] h-[42px] w-[33px]'
            }`}
            viewBox="0 0 34 44"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="gm-wing-gold-l" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff9db" />
                <stop offset="45%" stopColor="#ffd43b" />
                <stop offset="100%" stopColor="#d9480f" />
              </linearGradient>
            </defs>
            {/* Outer crimson flame feather under-layer */}
            <path
              d="M33 17 L18 6 L4 2 L11 12 L2 12 L12 20 L4 22 L15 28 L8 32 L20 34 L15 41 L33 31 Z"
              fill="#7a1632"
              stroke="#1a0918"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Sculpted primary golden feather plumes */}
            <path
              d="M33 15 L17 5 L6 4 L15 14 L5 14 L17 22 L8 24 L20 30 L13 34 L33 27 Z"
              fill="url(#gm-wing-gold-l)"
              stroke="#1a0918"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            {/* Inner bright highlight plume */}
            <path
              d="M32 17 L19 10 L13 10 L21 17 L14 19 L23 24 L19 26 L32 23 Z"
              fill="#fff9db"
              opacity="0.88"
            />
            <circle cx="29" cy="21.5" r="2.1" fill="#ff3b5c" stroke="#fff9db" strokeWidth="0.9" />
          </svg>
          <svg
            className={`pointer-events-none absolute top-1/2 z-0 -translate-y-1/2 -scale-x-100 ${
              compact ? '-right-[19px] h-[34px] w-[26px]' : '-right-[25px] h-[42px] w-[33px]'
            }`}
            viewBox="0 0 34 44"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="gm-wing-gold-r" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff9db" />
                <stop offset="45%" stopColor="#ffd43b" />
                <stop offset="100%" stopColor="#d9480f" />
              </linearGradient>
            </defs>
            <path
              d="M33 17 L18 6 L4 2 L11 12 L2 12 L12 20 L4 22 L15 28 L8 32 L20 34 L15 41 L33 31 Z"
              fill="#7a1632"
              stroke="#1a0918"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M33 15 L17 5 L6 4 L15 14 L5 14 L17 22 L8 24 L20 30 L13 34 L33 27 Z"
              fill="url(#gm-wing-gold-r)"
              stroke="#1a0918"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M32 17 L19 10 L13 10 L21 17 L14 19 L23 24 L19 26 L32 23 Z"
              fill="#fff9db"
              opacity="0.88"
            />
            <circle cx="29" cy="21.5" r="2.1" fill="#ff3b5c" stroke="#fff9db" strokeWidth="0.9" />
          </svg>
          {/* Imperial Jeweled Crown soaring above center */}
          <svg
            className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
              compact ? '-top-[11px] h-[14px] w-[42px]' : '-top-[13px] h-[17px] w-[50px]'
            }`}
            viewBox="0 0 50 17"
            aria-hidden="true"
          >
            <path
              d="M3 16 L8 5 L17 11 L25 1.5 L33 11 L42 5 L47 16 Z"
              fill="#ffd43b"
              stroke="#1a0918"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M9 14 L12 8.5 L18 12.5 L25 5 L32 12.5 L38 8.5 L41 14 Z" fill="#fff9db" opacity="0.5" />
            <circle cx="25" cy="2.6" r="2.1" fill="#ff3b5c" stroke="#fff9db" strokeWidth="0.8" />
            <circle cx="8" cy="5" r="1.4" fill="#fff9db" />
            <circle cx="42" cy="5" r="1.4" fill="#fff9db" />
            <rect x="6" y="13.5" width="38" height="2.4" rx="1" fill="#f59f00" stroke="#1a0918" strokeWidth="0.9" />
          </svg>
        </>
      )}

      {/* EXECUTIVE (Wakil GM): Sleek outer silver-cyan/sapphire feathered wings (distinct & narrower than GM) */}
      {isExec && (
        <>
          <svg
            className={`pointer-events-none absolute top-1/2 z-0 -translate-y-1/2 ${
              compact ? '-left-[14px] h-[28px] w-[20px]' : '-left-[19px] h-[34px] w-[25px]'
            }`}
            viewBox="0 0 26 36"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="exec-wing-l" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#e3fafc" />
                <stop offset="50%" stopColor="#66d9e8" />
                <stop offset="100%" stopColor="#1971c2" />
              </linearGradient>
            </defs>
            {/* Outer sapphire shadow feather */}
            <path
              d="M25 13 L12 5 L2 3 L9 12 L2 14 L12 20 L6 23 L16 27 L13 33 L25 25 Z"
              fill="#0b3a63"
              stroke="#07192c"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Crisp silver-cyan feathers */}
            <path
              d="M25 12 L13 6 L5 6 L12 14 L6 16 L15 21 L10 24 L25 22 Z"
              fill="url(#exec-wing-l)"
              stroke="#07192c"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path d="M24 14 L14 10 L11 11 L17 16 L13 18 L24 19 Z" fill="#e3fafc" opacity="0.82" />
          </svg>
          <svg
            className={`pointer-events-none absolute top-1/2 z-0 -translate-y-1/2 -scale-x-100 ${
              compact ? '-right-[14px] h-[28px] w-[20px]' : '-right-[19px] h-[34px] w-[25px]'
            }`}
            viewBox="0 0 26 36"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="exec-wing-r" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#e3fafc" />
                <stop offset="50%" stopColor="#66d9e8" />
                <stop offset="100%" stopColor="#1971c2" />
              </linearGradient>
            </defs>
            <path
              d="M25 13 L12 5 L2 3 L9 12 L2 14 L12 20 L6 23 L16 27 L13 33 L25 25 Z"
              fill="#0b3a63"
              stroke="#07192c"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M25 12 L13 6 L5 6 L12 14 L6 16 L15 21 L10 24 L25 22 Z"
              fill="url(#exec-wing-r)"
              stroke="#07192c"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path d="M24 14 L14 10 L11 11 L17 16 L13 18 L24 19 Z" fill="#e3fafc" opacity="0.82" />
          </svg>
          {/* Sleek top diamond star crest */}
          <svg
            className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
              compact ? '-top-[8px] h-[11px] w-[30px]' : '-top-[10px] h-[13px] w-[36px]'
            }`}
            viewBox="0 0 36 13"
            aria-hidden="true"
          >
            <path d="M3 10 L12 6.5 L12 10.5 Z" fill="#a5f3fc" stroke="#07192c" strokeWidth="1" />
            <path d="M33 10 L24 6.5 L24 10.5 Z" fill="#a5f3fc" stroke="#07192c" strokeWidth="1" />
            <polygon points="18,1 24.5,6.5 18,12 11.5,6.5" fill="#66d9e8" stroke="#07192c" strokeWidth="1.4" />
            <polygon points="18,3.2 21.4,6.5 18,9.8 14.6,6.5" fill="#e3fafc" />
          </svg>
        </>
      )}

      {/* CHAIRMAN: Royal heraldic swallow-tail flowing ribbon banner (NO wings, NOT a plain box!) */}
      {isChairman && (
        <>
          <svg
            className={`pointer-events-none absolute z-0 ${
              compact ? '-left-[15px] bottom-0 h-[22px] w-[20px]' : '-left-[19px] -bottom-[2px] h-[27px] w-[26px]'
            }`}
            viewBox="0 0 26 28"
            aria-hidden="true"
          >
            {/* Folded dark ribbon shadow */}
            <polygon points="25,2 18,7 25,11" fill="#0d1338" />
            {/* Flowing notched swallow-tail royal-indigo ribbon */}
            <path
              d="M25 5 L2 9 L8 16.5 L1 24 L25 22 Z"
              fill="#2f45b5"
              stroke="#ffd43b"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M24 9 L6 12 L10 16.5 L5 21 L24 19.5 Z" fill="#4c6ef5" opacity="0.55" />
            <line x1="25" y1="8.5" x2="7.5" y2="11.2" stroke="#ffe066" strokeWidth="0.9" strokeDasharray="2 1.5" />
          </svg>
          <svg
            className={`pointer-events-none absolute z-0 -scale-x-100 ${
              compact ? '-right-[15px] bottom-0 h-[22px] w-[20px]' : '-right-[19px] -bottom-[2px] h-[27px] w-[26px]'
            }`}
            viewBox="0 0 26 28"
            aria-hidden="true"
          >
            <polygon points="25,2 18,7 25,11" fill="#0d1338" />
            <path
              d="M25 5 L2 9 L8 16.5 L1 24 L25 22 Z"
              fill="#2f45b5"
              stroke="#ffd43b"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M24 9 L6 12 L10 16.5 L5 21 L24 19.5 Z" fill="#4c6ef5" opacity="0.55" />
            <line x1="25" y1="8.5" x2="7.5" y2="11.2" stroke="#ffe066" strokeWidth="0.9" strokeDasharray="2 1.5" />
          </svg>
          {/* Arched royal crest seal medallion resting on top border */}
          <svg
            className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
              compact ? '-top-[8px] h-[11px] w-[36px]' : '-top-[10px] h-[13px] w-[42px]'
            }`}
            viewBox="0 0 42 13"
            aria-hidden="true"
          >
            {/* Arched gold scroll wings */}
            <path
              d="M4 12 C8 5, 14 4, 21 4 C28 4, 34 5, 38 12 Z"
              fill="#212d6b"
              stroke="#ffd43b"
              strokeWidth="1.4"
            />
            <circle cx="21" cy="6.2" r="4.3" fill="#ffd43b" stroke="#111a44" strokeWidth="1.2" />
            <circle cx="21" cy="6.2" r="2.1" fill="#5c7cfa" />
            <circle cx="21" cy="6.2" r="0.9" fill="#fff9db" />
          </svg>
        </>
      )}

      {/* V.I.P: Delicate sparkling corner diamond stars protruding off the faceted emerald-gold cartouche (NO ribbons, NO wings!) */}
      {isVip && (
        <>
          <svg
            className={`pointer-events-none absolute top-1/2 z-20 -translate-y-1/2 ${lite ? '' : 'level-sparkle'} ${
              compact ? '-left-[7px] h-[14px] w-[14px]' : '-left-[9px] h-[17px] w-[17px]'
            }`}
            viewBox="0 0 18 18"
            aria-hidden="true"
          >
            <path
              d="M9 1 L11.2 6.8 L17 9 L11.2 11.2 L9 17 L6.8 11.2 L1 9 L6.8 6.8 Z"
              fill="#ffe066"
              stroke="#062920"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="9" cy="9" r="2" fill="#fff9db" />
          </svg>
          <svg
            className={`pointer-events-none absolute top-1/2 z-20 -translate-y-1/2 ${lite ? '' : 'level-sparkle-delay'} ${
              compact ? '-right-[7px] h-[14px] w-[14px]' : '-right-[9px] h-[17px] w-[17px]'
            }`}
            viewBox="0 0 18 18"
            aria-hidden="true"
          >
            <path
              d="M9 1 L11.2 6.8 L17 9 L11.2 11.2 L9 17 L6.8 11.2 L1 9 L6.8 6.8 Z"
              fill="#ffe066"
              stroke="#062920"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="9" cy="9" r="2" fill="#fff9db" />
          </svg>
          {/* Tiny floating emerald jewel pip centered atop cartouche */}
          <svg
            className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
              compact ? '-top-[5px] h-[8px] w-[20px]' : '-top-[6px] h-[10px] w-[24px]'
            }`}
            viewBox="0 0 24 10"
            aria-hidden="true"
          >
            <path d="M2 8 Q7 3 12 5 Q17 3 22 8" fill="none" stroke="#ffe066" strokeWidth="1.4" />
            <polygon points="12,1 16,5 12,9 8,5" fill="#63e6be" stroke="#062920" strokeWidth="1.1" />
          </svg>
        </>
      )}

      {/* ===================== MAIN CREST FRAME (z-10) ===================== */}
      <div className={`relative z-10 flex items-center ${sidePad}`}>
        {/* SVG sculpted plaque background */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 240 46"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`crest-bg-${rank.id}`} x1="0" y1="0" x2="1" y2="1">
              {gm ? (
                <>
                  <stop offset="0%" stopColor="#26071b" />
                  <stop offset="45%" stopColor="#581131" />
                  <stop offset="72%" stopColor="#350c27" />
                  <stop offset="100%" stopColor="#1b0715" />
                </>
              ) : isExec ? (
                <>
                  <stop offset="0%" stopColor="#061930" />
                  <stop offset="50%" stopColor="#0e3a66" />
                  <stop offset="100%" stopColor="#06192c" />
                </>
              ) : isVip ? (
                <>
                  <stop offset="0%" stopColor="#052a21" />
                  <stop offset="45%" stopColor="#0d5240" />
                  <stop offset="100%" stopColor="#07221d" />
                </>
              ) : isChairman ? (
                <>
                  <stop offset="0%" stopColor="#111945" />
                  <stop offset="50%" stopColor="#24337b" />
                  <stop offset="100%" stopColor="#101536" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor={rank.secondary} />
                  <stop offset="100%" stopColor="#140e21" />
                </>
              )}
            </linearGradient>
            <linearGradient id={`crest-rim-${rank.id}`} x1="0" y1="0" x2="1" y2="0">
              {gm ? (
                <>
                  <stop offset="0%" stopColor="#f59f00" />
                  <stop offset="22%" stopColor="#fff9db" />
                  <stop offset="50%" stopColor="#ffd43b" />
                  <stop offset="78%" stopColor="#fff3bf" />
                  <stop offset="100%" stopColor="#e8590c" />
                </>
              ) : isExec ? (
                <>
                  <stop offset="0%" stopColor="#15aabf" />
                  <stop offset="30%" stopColor="#e3fafc" />
                  <stop offset="50%" stopColor="#66d9e8" />
                  <stop offset="75%" stopColor="#e3fafc" />
                  <stop offset="100%" stopColor="#339af0" />
                </>
              ) : isVip ? (
                <>
                  <stop offset="0%" stopColor="#ffe066" />
                  <stop offset="28%" stopColor="#63e6be" />
                  <stop offset="50%" stopColor="#fff3bf" />
                  <stop offset="72%" stopColor="#38d9a9" />
                  <stop offset="100%" stopColor="#ffe066" />
                </>
              ) : isChairman ? (
                <>
                  <stop offset="0%" stopColor="#ffd43b" />
                  <stop offset="30%" stopColor="#91a7ff" />
                  <stop offset="50%" stopColor="#ffe066" />
                  <stop offset="70%" stopColor="#91a7ff" />
                  <stop offset="100%" stopColor="#ffd43b" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor={rank.primary} />
                  <stop offset="50%" stopColor={rank.accent} />
                  <stop offset="100%" stopColor={rank.primary} />
                </>
              )}
            </linearGradient>
          </defs>

          {gm ? (
            <>
              <path
                d="M2 23 L14 6 L34 2 L206 2 L226 6 L238 23 L226 40 L206 44 L34 44 L14 40 Z"
                fill={`url(#crest-bg-${rank.id})`}
                stroke={`url(#crest-rim-${rank.id})`}
                strokeWidth="3.2"
              />
              <path
                d="M11 23 L21 11 L38 7 L202 7 L219 11 L229 23 L219 35 L202 39 L38 39 L21 35 Z"
                fill="none"
                stroke="#ffd43b"
                strokeOpacity="0.92"
                strokeWidth="1.3"
              />
              <path
                d="M16 23 L25 14 L41 10 L199 10 L215 14 L224 23 L215 32 L199 36 L41 36 L25 32 Z"
                fill="none"
                stroke="#ff4d6d"
                strokeOpacity="0.58"
                strokeWidth="0.9"
              />
              <path d="M27 2 L41 2 L33 9 Z" fill="#fff9db" />
              <path d="M213 2 L199 2 L207 9 Z" fill="#fff9db" />
              <path d="M27 44 L41 44 L33 37 Z" fill="#ffd43b" />
              <path d="M213 44 L199 44 L207 37 Z" fill="#ffd43b" />
            </>
          ) : isExec ? (
            <>
              <path
                d="M2 23 L15 7 L31 3 L209 3 L225 7 L238 23 L225 39 L209 43 L31 43 L15 39 Z"
                fill={`url(#crest-bg-${rank.id})`}
                stroke={`url(#crest-rim-${rank.id})`}
                strokeWidth="2.8"
              />
              {/* Crisp double chevron accent stripes */}
              <path d="M6 23 L17 11 L22 11 L11 23 L22 35 L17 35 Z" fill="#66d9e8" fillOpacity="0.88" />
              <path d="M234 23 L223 11 L218 11 L229 23 L218 35 L223 35 Z" fill="#66d9e8" fillOpacity="0.88" />
              <path
                d="M25 8 L215 8 L224 23 L215 38 L25 38 L16 23 Z"
                fill="none"
                stroke="#e3fafc"
                strokeOpacity="0.72"
                strokeWidth="1.2"
              />
            </>
          ) : isVip ? (
            <>
              {/* Luxury curved emerald-jade gem cartouche (rounded oval-lozenge silhouette) */}
              <path
                d="M22 3 L218 3 Q238 11 238 23 Q238 35 218 43 L22 43 Q2 35 2 23 Q2 11 22 3 Z"
                fill={`url(#crest-bg-${rank.id})`}
                stroke={`url(#crest-rim-${rank.id})`}
                strokeWidth="2.8"
              />
              {/* Inner champagne-gold double filigree frame */}
              <path
                d="M25 8 L215 8 Q230 14 230 23 Q230 32 215 38 L25 38 Q10 32 10 23 Q10 14 25 8 Z"
                fill="none"
                stroke="#ffe066"
                strokeOpacity="0.86"
                strokeWidth="1.25"
              />
              {/* Top & bottom jewel facet accent bands */}
              <path d="M52 3 L188 3 L178 8 L62 8 Z" fill="#63e6be" fillOpacity="0.28" />
              <path d="M52 43 L188 43 L178 38 L62 38 Z" fill="#ffe066" fillOpacity="0.22" />
              {/* Diagonal satin gem reflection */}
              <polygon points="150,4 176,4 148,42 122,42" fill="#e6fcf5" fillOpacity="0.09" />
            </>
          ) : isChairman ? (
            <>
              {/* Royal heraldic banner plaque with subtle golden scroll endcaps */}
              <path
                d="M6 4 L234 4 L238 11 L238 35 L234 42 L6 42 L2 35 L2 11 Z"
                fill={`url(#crest-bg-${rank.id})`}
                stroke={`url(#crest-rim-${rank.id})`}
                strokeWidth="2.9"
              />
              {/* Inner gold stitched banner border */}
              <path
                d="M11 8.5 L229 8.5 L233 13.5 L233 32.5 L229 37.5 L11 37.5 L7 32.5 L7 13.5 Z"
                fill="none"
                stroke="#ffd43b"
                strokeOpacity="0.82"
                strokeWidth="1.2"
              />
              {/* Brass scroll end-pillars anchoring the swallow-tail ribbons */}
              <rect x="4" y="9" width="3.5" height="28" rx="1" fill="#ffd43b" />
              <rect x="232.5" y="9" width="3.5" height="28" rx="1" fill="#ffd43b" />
            </>
          ) : (
            <>
              {/* Standard engraved trophy tier plaque */}
              <polygon
                points="10,2 230,2 238,12 238,34 230,44 10,44 2,34 2,12"
                fill={`url(#crest-bg-${rank.id})`}
                stroke={`url(#crest-rim-${rank.id})`}
                strokeWidth="2.2"
              />
              <polygon
                points="14,6 226,6 232,14 232,32 226,40 14,40 8,32 8,14"
                fill="none"
                stroke={rank.accent}
                strokeOpacity={isHigh ? '0.6' : '0.35'}
                strokeWidth="1"
              />
              <rect x="6" y="20" width="4" height="6" transform="rotate(45 8 23)" fill={rank.accent} />
              <rect x="230" y="20" width="4" height="6" transform="rotate(45 232 23)" fill={rank.accent} />
              {(rank.id === 'shogun' || rank.id === 'amethyst') && (
                <>
                  <path d="M18 2 L28 2 L23 7 Z" fill={rank.accent} />
                  <path d="M212 2 L222 2 L217 7 Z" fill={rank.accent} />
                  <path d="M18 44 L28 44 L23 39 Z" fill={rank.accent} />
                  <path d="M212 44 L222 44 L217 39 Z" fill={rank.accent} />
                </>
              )}
              {rank.id === 'amethyst' && (
                <>
                  <path d="M110 2 L120 7 L130 2 Z" fill="#ffd43b" />
                  <path d="M110 44 L120 39 L130 44 Z" fill="#c084fc" />
                </>
              )}
            </>
          )}
        </svg>

        {/* Inner shimmer overlay — clips ONLY the light sweep so outer wings & ribbons never clip! */}
        {shimmerClass && (
          <div
            className={`pointer-events-none absolute inset-[2px] overflow-hidden ${
              isVip ? 'rounded-full' : 'rounded-sm'
            } ${shimmerClass}`}
            aria-hidden="true"
          />
        )}

        {/* Left bespoke icon emblem */}
        <svg
          viewBox="0 0 28 28"
          className={`relative z-10 shrink-0 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`}
          aria-hidden="true"
        >
          {gm ? (
            <>
              <path
                d="M2 20 L4.5 8.5 L10 13.5 L14 4 L18 13.5 L23.5 8.5 L26 20 Z"
                fill="#ffd43b"
                stroke="#180a16"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <rect x="4" y="20" width="20" height="4.5" rx="1" fill="#f59f00" stroke="#180a16" strokeWidth="1.5" />
              <polygon points="14,9.5 16.2,14 14,17.5 11.8,14" fill="#ff3b5c" />
              <circle cx="4.5" cy="8" r="1.5" fill="#fff9db" />
              <circle cx="14" cy="3.5" r="1.9" fill="#fff9db" />
              <circle cx="23.5" cy="8" r="1.5" fill="#fff9db" />
            </>
          ) : isExec ? (
            <>
              {/* Vice-GM winged shield + star emblem */}
              <path
                d="M14 2.5 L24 6.5 L22.5 17 C21.5 21 18 24 14 26 C10 24 6.5 21 5.5 17 L4 6.5 Z"
                fill="#0b3656"
                stroke="#66d9e8"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M14 6 L20 9 L19 16 C18 19 16.2 21 14 22.5 C11.8 21 10 19 9 16 L8 9 Z"
                fill="#22b8cf"
                opacity="0.45"
              />
              <polygon
                points="14,7.5 15.8,11.6 20.2,12 16.8,14.9 17.8,19.2 14,16.8 10.2,19.2 11.2,14.9 7.8,12 12.2,11.6"
                fill="#e3fafc"
                stroke="#07192c"
                strokeWidth="0.9"
              />
            </>
          ) : isVip ? (
            <>
              {/* Emerald-gold faceted diamond jewel */}
              <polygon
                points="14,2.5 24.5,10.5 19.5,24.5 8.5,24.5 3.5,10.5"
                fill="#12b886"
                stroke="#ffe066"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <polygon points="14,6.5 19.5,11.5 14,20.5 8.5,11.5" fill="#ffe066" />
              <polygon points="14,8.5 16.8,12 14,17 11.2,12" fill="#fff9db" />
            </>
          ) : isChairman ? (
            <>
              {/* Royal sapphire-gold crest emblem */}
              <polygon
                points="14,2.5 23.5,7.5 23.5,19 14,25.5 4.5,19 4.5,7.5"
                fill="#3b5bdb"
                stroke="#ffd43b"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path d="M8.5 17.5 L10.5 11 L14 14.5 L17.5 11 L19.5 17.5 Z" fill="#ffd43b" />
              <rect x="8.5" y="18" width="11" height="2" rx="0.5" fill="#fff3bf" />
              <circle cx="14" cy="7.8" r="1.7" fill="#fff9db" />
            </>
          ) : rank.id === 'amethyst' ? (
            <>
              <circle cx="14" cy="14" r="10.5" fill="#2b164d" stroke="#ffd43b" strokeWidth="1.8" />
              <path
                d="M17 6.5 A7.5 7.5 0 1 0 17 21.5 A6 6 0 1 1 17 6.5 Z"
                fill="#e5dbff"
                stroke="#9775fa"
                strokeWidth="0.9"
              />
              <polygon points="18,9 19,11.5 21.5,12 19.5,13.8 20,16.5 18,15 16,16.5 16.5,13.8 14.5,12 17,11.5" fill="#ffd43b" />
            </>
          ) : (
            <>
              <path
                d="M7 5 h14 v4 c0 4-3 7-7 7 s-7-3-7-7 V5 z"
                fill={rank.primary}
                stroke="#120b1c"
                strokeWidth="1.8"
              />
              <path d="M7 7 H4 v2 c0 2 1.5 3 3 3" fill="none" stroke={rank.accent} strokeWidth="1.8" />
              <path d="M21 7 h3 v2 c0 2-1.5 3-3 3" fill="none" stroke={rank.accent} strokeWidth="1.8" />
              <rect x="12.5" y="16" width="3" height="4" fill={rank.accent} />
              <rect x="9" y="20" width="10" height="3.5" fill={rank.primary} stroke="#120b1c" strokeWidth="1.5" />
              <rect x="10.5" y="7" width="7" height="2" fill={rank.accent} />
            </>
          )}
        </svg>

        {/* Title & Trophy Counter */}
        <div className="relative z-10 flex flex-col leading-none">
          <span
            className={`font-pixel whitespace-nowrap tracking-wide ${
              compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
            }`}
            style={{
              color: gm ? '#fff9db' : rank.accent,
              textShadow: lite
                ? '0 1px 0 #0d0814'
                : gm
                  ? '0 1px 0 #4a122e, 0 0 9px rgba(255,212,59,0.95)'
                  : isExec
                    ? '0 1px 0 #051629, 0 0 8px rgba(102,217,232,0.85)'
                    : isVip
                      ? '0 1px 0 #052a21, 0 0 7px rgba(99,230,190,0.72)'
                      : isSpecial
                        ? `0 1px 0 #0d0814, 0 0 7px ${rank.glow}`
                        : isLegend
                          ? '0 1px 0 #1e0a3c, 0 0 8px rgba(192,132,252,0.9)'
                          : isShogun
                            ? '0 1px 0 #361306, 0 0 6px rgba(255,192,66,0.75)'
                            : isMaster
                              ? '0 1px 0 #2e0a12, 0 0 5px rgba(255,107,107,0.65)'
                              : '0 1px 0 #0d0814',
            }}
          >
            {rank.label.toUpperCase()}
          </span>
          {showTrophies && (
            <span
              className="mt-1 font-bold tabular-nums text-[10px] tracking-wider"
              style={{ color: gm ? '#ffd43b' : isExec ? '#a5f3fc' : isVip ? '#c3fae8' : '#f8efd4' }}
            >
              {Math.max(0, Math.floor(trophies))} Trofi
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
