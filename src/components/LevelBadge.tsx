import React, { useId } from 'react';
import { getAccountLevelTier } from '../game/levels';

interface LevelBadgeProps {
  level: number;
  size?: 'xs' | 'sm' | 'md';
  /** Disables heavy animated drop-shadow/shimmer layers for smooth 60fps scrolling in lists. */
  lite?: boolean;
}

/**
 * Engraved SVG level crest supporting unlimited levels (Lv.1..Lv.100+++):
 * Every tier has its own animated polish & ornamentation escalating toward Lv.50, Lv.75, and Lv.100+.
 */
export const LevelBadge: React.FC<LevelBadgeProps> = ({ level, size = 'sm', lite = false }) => {
  const safeLv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const tier = getAccountLevelTier(safeLv);
  const uid = useId().replace(/:/g, '');
  const bgId = `lv-bg-${uid}`;
  const rimId = `lv-rim-${uid}`;

  const sizeCfg =
    size === 'xs'
      ? { pad: 'px-2 py-1', text: 'text-[7.5px]', icon: 'h-3 w-3', wing: 'h-3 w-3' }
      : size === 'md'
        ? { pad: 'px-3.5 py-2', text: 'text-[9.5px]', icon: 'h-4 w-4', wing: 'h-4.5 w-4' }
        : { pad: 'px-3 py-1.5', text: 'text-[8.5px]', icon: 'h-3.5 w-3.5', wing: 'h-4 w-3.5' };

  const outerAnimClass = lite
    ? ''
    : tier.id === 'grandmaster'
      ? 'level-grand-pulse'
      : tier.id === 'amethyst'
        ? 'level-amethyst-pulse'
        : tier.id === 'bronze'
          ? 'level-bronze-gleam'
          : '';

  const innerSweepClass = lite
    ? ''
    : tier.shimmer
      ? 'level-shimmer'
      : tier.id === 'amethyst'
        ? 'level-amethyst-sweep'
        : tier.id === 'sapphire'
          ? 'level-sapphire-flow'
          : tier.id === 'jade'
            ? 'level-jade-sweep'
            : '';

  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 select-none align-middle ${outerAnimClass}`}
      title={`Level ${safeLv}`}
      style={
        lite
          ? undefined
          : {
              filter: `drop-shadow(0 1px 0 rgba(10,6,18,0.92)) drop-shadow(0 0 ${
                tier.id === 'grandmaster'
                  ? '9px'
                  : tier.hasWings
                    ? '6px'
                    : tier.engraved
                      ? '4.5px'
                      : '2.5px'
              } ${tier.glow})`,
            }
      }
    >
      {tier.hasWings && size !== 'xs' && (
        <svg viewBox="0 0 14 16" className={`${sizeCfg.wing} shrink-0`} aria-hidden="true">
          <path
            d="M13 1.5 C8.5 2 4 4.2 0.8 7.2 C4.2 6.9 7.2 6.9 9.5 7.7 C6.5 8.6 4.2 10 2.2 12 C6.2 11.4 9.5 10.9 13 10.2 Z"
            fill={tier.accent}
            stroke="#1b0d14"
            strokeWidth="0.7"
          />
          {tier.id === 'grandmaster' && (
            <path
              d="M12.2 4.2 C9.2 4.7 6.8 5.6 5.2 6.8 C7.8 6.8 10 6.9 12.2 7.5 Z"
              fill="#fff9db"
              opacity="0.85"
            />
          )}
        </svg>
      )}

      <span
        className={`relative inline-flex items-center gap-1 overflow-hidden ${sizeCfg.pad} ${innerSweepClass}`}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 32"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={tier.bgStart} />
              <stop offset="100%" stopColor={tier.bgEnd} />
            </linearGradient>
            <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={tier.borderStart} />
              <stop offset="50%" stopColor={tier.borderMid} />
              <stop offset="100%" stopColor={tier.borderEnd} />
            </linearGradient>
          </defs>

          {/* Chamfered shield plaque */}
          <polygon
            points={
              tier.engraved
                ? '7,1.5 93,1.5 98.5,8 98.5,24 93,30.5 7,30.5 1.5,24 1.5,8'
                : '6,2 94,2 98,8 98,24 94,30 6,30 2,24 2,8'
            }
            fill={`url(#${bgId})`}
            stroke={`url(#${rimId})`}
            strokeWidth={tier.engraved ? '2.3' : '1.7'}
          />

          {/* Subtle engraved top highlight line on every tier */}
          <line
            x1="12"
            y1="4"
            x2="88"
            y2="4"
            stroke={tier.borderMid}
            strokeOpacity={safeLv >= 10 ? '0.4' : '0.26'}
            strokeWidth="0.9"
          />

          {/* Inner engraved corner dots for bronze/jade/sapphire so <30 looks detailed too */}
          {safeLv < 30 && (
            <>
              <circle cx="9.5" cy="6.5" r="0.95" fill={tier.borderMid} opacity="0.58" />
              <circle cx="90.5" cy="6.5" r="0.95" fill={tier.borderMid} opacity="0.58" />
              <circle cx="9.5" cy="25.5" r="0.95" fill={tier.borderMid} opacity="0.58" />
              <circle cx="90.5" cy="25.5" r="0.95" fill={tier.borderMid} opacity="0.58" />
            </>
          )}

          {/* Inner engraved filigree frame (Lv.30+) */}
          {tier.engraved && (
            <polygon
              points="9.5,4.5 90.5,4.5 95,9.5 95,22.5 90.5,27.5 9.5,27.5 5,22.5 5,9.5"
              fill="none"
              stroke={tier.accent}
              strokeOpacity={tier.id === 'grandmaster' ? '0.92' : '0.68'}
              strokeWidth="0.95"
            />
          )}

          {/* Corner double-notch filigree for Lv.30-49 */}
          {tier.engraved && !tier.hasCrown && (
            <>
              <circle cx="11" cy="6.5" r="1.2" fill={tier.borderMid} opacity="0.88" />
              <circle cx="89" cy="6.5" r="1.2" fill={tier.borderMid} opacity="0.88" />
              <circle cx="11" cy="25.5" r="1.2" fill={tier.borderMid} opacity="0.88" />
              <circle cx="89" cy="25.5" r="1.2" fill={tier.borderMid} opacity="0.88" />
            </>
          )}

          {/* Elite corner scroll triangles, side blades & crown notch (Lv.50+) */}
          {tier.hasCrown && (
            <>
              <path d="M11 1.5 L18 1.5 L14.5 5.8 Z" fill={tier.accent} />
              <path d="M82 1.5 L89 1.5 L85.5 5.8 Z" fill={tier.accent} />
              <path d="M11 30.5 L18 30.5 L14.5 26.2 Z" fill={tier.accent} />
              <path d="M82 30.5 L89 30.5 L85.5 26.2 Z" fill={tier.accent} />
              <polygon points="4,16 7.8,11.8 7.8,20.2" fill={tier.borderMid} />
              <polygon points="96,16 92.2,11.8 92.2,20.2" fill={tier.borderMid} />
              <polygon
                points="43,1.5 50,5.6 57,1.5"
                fill={tier.id === 'grandmaster' ? '#ff4d6d' : tier.borderMid}
              />
              <polygon
                points="45,30.5 50,27 55,30.5"
                fill={tier.accent}
                opacity="0.85"
              />
            </>
          )}

          {/* Grandmaster double inner gold ring (Lv.100+) */}
          {tier.id === 'grandmaster' && (
            <polygon
              points="12,6.5 88,6.5 92,10.8 92,21.2 88,25.5 12,25.5 8,21.2 8,10.8"
              fill="none"
              stroke="#fff9db"
              strokeOpacity="0.55"
              strokeWidth="0.7"
              strokeDasharray="3 2"
            />
          )}

          {/* Subtle side rivets for Lv.20-49 */}
          {!tier.hasCrown && safeLv >= 20 && (
            <>
              <rect
                x="4.5"
                y="14"
                width="3"
                height="4"
                transform="rotate(45 6 16)"
                fill={tier.accent}
              />
              <rect
                x="92.5"
                y="14"
                width="3"
                height="4"
                transform="rotate(45 94 16)"
                fill={tier.accent}
              />
            </>
          )}
        </svg>

        {/* Subtle sparkle accent on Lv.30+ (richer dual sparkles on Lv.75+/100+) */}
        {!lite && safeLv >= 30 && size !== 'xs' && (
          <>
            <span
              className="level-sparkle pointer-events-none absolute left-1 top-0.5 z-20 h-1 w-1 rotate-45"
              style={{ backgroundColor: tier.borderMid }}
              aria-hidden="true"
            />
            {tier.hasWings && (
              <span
                className="level-sparkle-delay pointer-events-none absolute bottom-0.5 right-1 z-20 h-1 w-1 rotate-45"
                style={{ backgroundColor: tier.id === 'grandmaster' ? '#ff8787' : tier.accent }}
                aria-hidden="true"
              />
            )}
          </>
        )}

        {/* Left tier emblem icon */}
        <svg viewBox="0 0 16 16" className={`relative z-10 shrink-0 ${sizeCfg.icon}`} aria-hidden="true">
          {tier.hasCrown ? (
            <>
              <path
                d="M2 11.5 L3.2 5.2 L6.2 8.2 L8 2.8 L9.8 8.2 L12.8 5.2 L14 11.5 Z"
                fill={tier.borderMid}
                stroke="#180a16"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <rect x="2.5" y="11.5" width="11" height="2.2" fill={tier.accent} />
              <circle
                cx="8"
                cy="9.2"
                r="1.15"
                fill={tier.id === 'grandmaster' ? '#ff4d6d' : tier.bgStart}
              />
            </>
          ) : safeLv >= 30 ? (
            <>
              <polygon
                points="8,1.5 14,8 8,14.5 2,8"
                fill={tier.accent}
                stroke="#120920"
                strokeWidth="1"
              />
              <polygon points="8,4.2 11.2,8 8,11.8 4.8,8" fill={tier.borderMid} opacity="0.7" />
            </>
          ) : safeLv >= 20 ? (
            <polygon
              points="8,2 13,5.5 11.5,12.5 4.5,12.5 3,5.5"
              fill={tier.accent}
              stroke="#091224"
              strokeWidth="1"
            />
          ) : safeLv >= 10 ? (
            <polygon
              points="8,2.2 13.2,8 8,13.8 2.8,8"
              fill={tier.accent}
              stroke="#091716"
              strokeWidth="1"
            />
          ) : (
            <path
              d="M8 2 L13 4.5 V8.5 C13 11.3 10.7 13.3 8 14.3 C5.3 13.3 3 11.3 3 8.5 V4.5 Z"
              fill={tier.accent}
              stroke="#171014"
              strokeWidth="1"
            />
          )}
        </svg>

        <span
          className={`relative z-10 font-pixel whitespace-nowrap leading-none tracking-wide ${sizeCfg.text}`}
          style={{
            color: tier.textColor,
            textShadow:
              !lite && tier.engraved
                ? `0 1px 0 #0d0814, 0 0 6px ${tier.glow}`
                : '0 1px 0 #0d0814',
          }}
        >
          LV.{safeLv}
        </span>
      </span>

      {tier.hasWings && size !== 'xs' && (
        <svg
          viewBox="0 0 14 16"
          className={`${sizeCfg.wing} shrink-0 -scale-x-100`}
          aria-hidden="true"
        >
          <path
            d="M13 1.5 C8.5 2 4 4.2 0.8 7.2 C4.2 6.9 7.2 6.9 9.5 7.7 C6.5 8.6 4.2 10 2.2 12 C6.2 11.4 9.5 10.9 13 10.2 Z"
            fill={tier.accent}
            stroke="#1b0d14"
            strokeWidth="0.7"
          />
          {tier.id === 'grandmaster' && (
            <path
              d="M12.2 4.2 C9.2 4.7 6.8 5.6 5.2 6.8 C7.8 6.8 10 6.9 12.2 7.5 Z"
              fill="#fff9db"
              opacity="0.85"
            />
          )}
        </svg>
      )}
    </span>
  );
};
