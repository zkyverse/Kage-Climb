import React from 'react';
import {
  ProfileWallpaperDef,
  ProfileWallpaperMotif,
  ProfileWallpaperParticle,
} from '../game/wallpapers';

interface ProfileWallpaperBackdropProps {
  wallpaper: ProfileWallpaperDef;
  className?: string;
}

const PARTICLE_POINTS: ReadonlyArray<{ x: number; y: number; s: number; o: number }> = [
  { x: 14, y: 18, s: 2, o: 0.75 },
  { x: 32, y: 12, s: 1.5, o: 0.5 },
  { x: 48, y: 26, s: 2, o: 0.6 },
  { x: 63, y: 15, s: 2.5, o: 0.85 },
  { x: 78, y: 28, s: 1.8, o: 0.7 },
  { x: 90, y: 16, s: 2, o: 0.65 },
  { x: 22, y: 66, s: 1.8, o: 0.45 },
  { x: 56, y: 74, s: 2.2, o: 0.55 },
  { x: 71, y: 62, s: 1.6, o: 0.65 },
  { x: 86, y: 72, s: 2.2, o: 0.75 },
  { x: 42, y: 48, s: 1.4, o: 0.4 },
];

function renderMotif(motif: ProfileWallpaperMotif, accent: string, skyBottom: string) {
  switch (motif) {
    case 'soul_mist':
      return (
        <>
          <ellipse cx="80" cy="78" rx="34" ry="18" fill={accent} fillOpacity="0.18" />
          <ellipse cx="52" cy="86" rx="40" ry="14" fill={accent} fillOpacity="0.13" />
          <circle cx="82" cy="30" r="14" fill={accent} fillOpacity="0.18" />
          <circle cx="82" cy="30" r="7" fill="#e6fcf5" fillOpacity="0.65" />
          <path d="M0 84 Q28 66 56 80 T100 72 L100 100 L0 100 Z" fill="#04151b" fillOpacity="0.58" />
        </>
      );
    case 'spirit_torii':
      return (
        <>
          <circle cx="78" cy="32" r="18" fill={accent} fillOpacity="0.22" />
          {/* Crisp Torii silhouette on right side */}
          <g fill="#120722" fillOpacity="0.88">
            <rect x="64" y="34" width="32" height="5" />
            <rect x="61" y="30" width="38" height="3.5" rx="1" />
            <rect x="67" y="45" width="26" height="3.5" />
            <rect x="69" y="38" width="4.5" height="62" />
            <rect x="86.5" y="38" width="4.5" height="62" />
          </g>
          {/* Floating spirit lanterns */}
          <rect x="63" y="54" width="4" height="5.5" rx="1" fill="#a5f3fc" fillOpacity="0.88" />
          <rect x="92" y="58" width="3.5" height="5" rx="1" fill={accent} fillOpacity="0.9" />
          <path d="M0 84 L100 78 L100 100 L0 100 Z" fill="#0b0416" fillOpacity="0.7" />
        </>
      );
    case 'sakura_moon':
      return (
        <>
          <circle cx="80" cy="32" r="17" fill="#ffe3ec" fillOpacity="0.88" />
          <circle cx="80" cy="32" r="24" fill={accent} fillOpacity="0.2" />
          <path
            d="M100 0 L78 24 L84 30 L100 12 Z"
            fill="#2b122b"
            fillOpacity="0.78"
          />
          <circle cx="75" cy="24" r="6" fill="#ff8fab" fillOpacity="0.58" />
          <circle cx="88" cy="18" r="7" fill="#ffb3c6" fillOpacity="0.55" />
          <circle cx="94" cy="30" r="6" fill="#ffc2d4" fillOpacity="0.52" />
          <path d="M0 82 Q30 70 60 80 T100 74 L100 100 L0 100 Z" fill="#1b0d24" fillOpacity="0.72" />
        </>
      );
    case 'golden_pagoda':
      return (
        <>
          <circle cx="78" cy="34" r="16" fill={accent} fillOpacity="0.3" />
          {/* Layered pagoda silhouette */}
          <g fill="#160a14" fillOpacity="0.9">
            <rect x="78.5" y="16" width="3" height="10" />
            <polygon points="80,22 68,31 92,31" />
            <rect x="72" y="31" width="16" height="8" />
            <polygon points="80,36 63,46 97,46" />
            <rect x="69" y="46" width="22" height="11" />
            <polygon points="80,53 58,64 100,64" />
            <rect x="66" y="64" width="28" height="36" />
          </g>
          {/* Warm glowing pagoda windows */}
          <rect x="78" y="34" width="4" height="3" fill={accent} fillOpacity="0.9" />
          <rect x="77" y="50" width="6" height="4" fill={accent} fillOpacity="0.92" />
          <rect x="75" y="70" width="10" height="6" fill={accent} fillOpacity="0.82" />
          <path d="M0 84 Q34 74 64 82 L100 78 L100 100 L0 100 Z" fill="#120710" fillOpacity="0.78" />
        </>
      );
    case 'crimson_eclipse':
      return (
        <>
          <circle cx="79" cy="34" r="22" fill={accent} fillOpacity="0.3" />
          <circle cx="79" cy="34" r="15" fill="#ff4d6d" fillOpacity="0.92" />
          <circle cx="79" cy="34" r="12.2" fill="#12040a" fillOpacity="0.96" />
          {/* Bamboo silhouettes */}
          <rect x="92" y="10" width="2.4" height="90" fill="#16040b" fillOpacity="0.85" />
          <rect x="60" y="38" width="1.8" height="62" fill="#16040b" fillOpacity="0.6" />
          <path d="M0 82 L26 70 L52 80 L76 66 L100 78 L100 100 L0 100 Z" fill="#0d0308" fillOpacity="0.85" />
        </>
      );
    case 'lotus_pond':
      return (
        <>
          <circle cx="79" cy="30" r="15" fill={accent} fillOpacity="0.28" />
          <rect x="0" y="72" width="100" height="28" fill={skyBottom} fillOpacity="0.45" />
          <ellipse cx="78" cy="84" rx="14" ry="4" fill="#0b2e2e" fillOpacity="0.7" />
          <polygon points="78,70 72,82 84,82" fill="#ffb3c6" fillOpacity="0.82" />
          <polygon points="70,75 66,83 75,83" fill="#ff8fab" fillOpacity="0.72" />
          <polygon points="86,75 81,83 90,83" fill="#ff8fab" fillOpacity="0.72" />
        </>
      );
    case 'cyber_grid':
      return (
        <>
          <circle cx="79" cy="36" r="15" fill={accent} fillOpacity="0.24" />
          <g stroke={accent} strokeOpacity="0.26" strokeWidth="0.6">
            <line x1="0" y1="74" x2="100" y2="74" />
            <line x1="0" y1="84" x2="100" y2="84" />
            <line x1="0" y1="94" x2="100" y2="94" />
            <line x1="50" y1="68" x2="12" y2="100" />
            <line x1="50" y1="68" x2="50" y2="100" />
            <line x1="50" y1="68" x2="88" y2="100" />
          </g>
        </>
      );
    case 'starfall':
      return (
        <>
          <line x1="68" y1="12" x2="90" y2="34" stroke="#fff3bf" strokeWidth="1" strokeOpacity="0.7" />
          <circle cx="90" cy="34" r="2.2" fill="#fff9db" />
          <line x1="48" y1="8" x2="62" y2="22" stroke={accent} strokeWidth="0.8" strokeOpacity="0.55" />
          <path d="M0 84 L28 66 L54 78 L80 62 L100 76 L100 100 L0 100 Z" fill="#0d0820" fillOpacity="0.7" />
        </>
      );
    case 'snow_peaks':
      return (
        <>
          <path d="M0 86 L24 58 L46 78 L72 44 L92 70 L100 62 L100 100 L0 100 Z" fill="#182b47" fillOpacity="0.85" />
          <polygon points="72,44 63,56 72,53 81,56" fill="#e7f5ff" fillOpacity="0.9" />
          <polygon points="24,58 17,68 24,65 31,68" fill="#d0ebff" fillOpacity="0.75" />
        </>
      );
    case 'heart_glow':
      return (
        <>
          <circle cx="80" cy="38" r="20" fill={accent} fillOpacity="0.22" />
          <path
            d="M80 54 C70 46 66 38 71 32 C74 28 78 30 80 34 C82 30 86 28 89 32 C94 38 90 46 80 54 Z"
            fill={accent}
            fillOpacity="0.72"
          />
          <path d="M0 84 Q30 72 60 80 T100 74 L100 100 L0 100 Z" fill="#210b22" fillOpacity="0.62" />
        </>
      );
    case 'gm_sovereign':
      return (
        <>
          {/* Radiant royal aura on right side away from text */}
          <g className="wp-crown-halo">
            <circle cx="79" cy="38" r="24" fill={accent} fillOpacity="0.2" />
            <circle cx="79" cy="38" r="16" fill="#fff3bf" fillOpacity="0.16" />
          </g>
          {/* Subtle sunburst rays */}
          <g stroke={accent} strokeOpacity="0.24" strokeWidth="0.8">
            <line x1="79" y1="6" x2="79" y2="20" />
            <line x1="56" y1="15" x2="66" y2="26" />
            <line x1="99" y1="16" x2="90" y2="26" />
            <line x1="50" y1="38" x2="61" y2="38" />
            <line x1="96" y1="38" x2="100" y2="38" />
          </g>
          {/* Royal obsidian crest diamond */}
          <polygon
            points="79,19 95,38 79,57 63,38"
            fill="#160a24"
            fillOpacity="0.82"
            stroke={accent}
            strokeOpacity="0.82"
            strokeWidth="1.2"
          />
          {/* Gilded pixel crown inside crest */}
          <g fill={accent} fillOpacity="0.96">
            <polygon points="70,43 68,31 74,36 79,27 84,36 90,31 88,43" />
            <rect x="70" y="44" width="18" height="3.2" rx="0.5" fill="#fff3bf" />
          </g>
          {/* Tiny ruby & emerald crown jewels */}
          <rect x="77.5" y="39" width="3" height="3" fill="#ff4d6d" />
          <rect x="72" y="39.6" width="2.2" height="2.2" fill="#63e6be" />
          <rect x="83.8" y="39.6" width="2.2" height="2.2" fill="#63e6be" />
          {/* Royal diagonal trim & silhouette ground */}
          <path d="M0 84 L30 74 L60 82 L82 70 L100 78 L100 100 L0 100 Z" fill="#0c0414" fillOpacity="0.86" />
          <path d="M0 84 L30 74 L60 82 L82 70 L100 78" fill="none" stroke={accent} strokeOpacity="0.38" strokeWidth="0.8" />
        </>
      );
    default:
      return null;
  }
}

function renderParticles(particle: ProfileWallpaperParticle, accent: string) {
  if (particle === 'none') return null;
  const color =
    particle === 'snow'
      ? '#e7f5ff'
      : particle === 'stars'
        ? '#fff3bf'
        : particle === 'hearts'
          ? '#ff8fab'
          : particle === 'petals'
            ? '#ffc2d4'
            : particle === 'embers'
              ? '#ff922b'
              : particle === 'bubbles'
                ? '#99e9f2'
                : accent;

  return PARTICLE_POINTS.map((p, idx) => {
    if (particle === 'hearts') {
      return (
        <text
          key={idx}
          x={p.x}
          y={p.y}
          fontSize={p.s * 2.4}
          fill={color}
          fillOpacity={p.o * 0.8}
        >
          ♥
        </text>
      );
    }
    if (particle === 'petals') {
      return (
        <ellipse
          key={idx}
          cx={p.x}
          cy={p.y}
          rx={p.s * 0.9}
          ry={p.s * 0.5}
          transform={`rotate(${idx * 27} ${p.x} ${p.y})`}
          fill={color}
          fillOpacity={p.o * 0.82}
        />
      );
    }
    if (particle === 'bubbles') {
      return (
        <circle
          key={idx}
          cx={p.x}
          cy={p.y}
          r={p.s * 0.85}
          fill="none"
          stroke={color}
          strokeWidth="0.6"
          strokeOpacity={p.o * 0.78}
        />
      );
    }
    return (
      <rect
        key={idx}
        x={p.x}
        y={p.y}
        width={p.s}
        height={p.s}
        fill={color}
        fillOpacity={p.o * 0.85}
      />
    );
  });
}

/**
 * Ultra-lightweight gradient + crisp SVG pixel-art wallpaper backdrop.
 * Legendary & GM-exclusive wallpapers add subtle GPU-only animated corner filigree,
 * delicate diagonal sheen, and gentle particle drift — zero canvas RAF loops.
 */
export const ProfileWallpaperBackdrop: React.FC<ProfileWallpaperBackdropProps> = ({
  wallpaper,
  className = '',
}) => {
  if (wallpaper.id === 'default' && wallpaper.motif === 'none') {
    return null;
  }

  const isGmLuxury = Boolean(wallpaper.gmOnly);
  const isLegendary = wallpaper.rarity === 'legendary' || isGmLuxury;
  const cornerColor = isGmLuxury ? '#ffe066' : wallpaper.accent;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(155deg, ${wallpaper.skyTop} 0%, ${wallpaper.skyMid} 54%, ${wallpaper.skyBottom} 100%)`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        {renderMotif(wallpaper.motif, wallpaper.accent, wallpaper.skyBottom)}
        <g className={isLegendary ? 'wp-particle-drift' : undefined}>
          {renderParticles(wallpaper.particle, wallpaper.accent)}
        </g>
      </svg>

      {/* Subtle diagonal shimmer sweep for Legendary & GM wallpapers */}
      {isLegendary && (
        <div
          className={`absolute inset-y-0 left-0 w-[34%] ${
            isGmLuxury ? 'wp-shimmer-glide-gm' : 'wp-shimmer-glide'
          }`}
          style={{
            background: isGmLuxury
              ? 'linear-gradient(90deg, rgba(255,212,59,0) 0%, rgba(255,243,191,0.22) 50%, rgba(255,212,59,0) 100%)'
              : `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${wallpaper.accent}2e 50%, rgba(255,255,255,0) 100%)`,
          }}
        />
      )}

      {/* Readability scrim biased toward text area so nickname, title & EXP bar stay crisp */}
      {wallpaper.scrimOpacity > 0 && (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(90deg, rgba(14,8,24,${Math.min(0.76, wallpaper.scrimOpacity + 0.14).toFixed(2)}) 0%, rgba(14,8,24,${wallpaper.scrimOpacity.toFixed(2)}) 58%, rgba(14,8,24,${Math.max(0.1, wallpaper.scrimOpacity - 0.2).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Delicate corner filigree & tiny pulsing sparkles (edges only — never covers text) */}
      {isLegendary && (
        <div className="absolute inset-0">
          {/* Top-left */}
          <span
            className="wp-corner-pulse absolute left-1 top-1 h-2.5 w-2.5 border-l-2 border-t-2"
            style={{ borderColor: cornerColor }}
          />
          {/* Top-right */}
          <span
            className="wp-corner-pulse absolute right-1 top-1 h-2.5 w-2.5 border-r-2 border-t-2"
            style={{ borderColor: cornerColor }}
          />
          {/* Bottom-left */}
          <span
            className="wp-corner-pulse absolute bottom-1 left-1 h-2.5 w-2.5 border-b-2 border-l-2"
            style={{ borderColor: cornerColor }}
          />
          {/* Bottom-right */}
          <span
            className="wp-corner-pulse absolute bottom-1 right-1 h-2.5 w-2.5 border-b-2 border-r-2"
            style={{ borderColor: cornerColor }}
          />

          {/* Tiny diamond corner glints (far right corners, away from nickname/bio) */}
          <span
            className="wp-sparkle-a absolute right-2 top-2 h-1.5 w-1.5"
            style={{
              backgroundColor: isGmLuxury ? '#fff3bf' : wallpaper.accent,
              boxShadow: `0 0 6px ${cornerColor}`,
            }}
          />
          <span
            className="wp-sparkle-b absolute bottom-2 right-2.5 h-1.5 w-1.5"
            style={{
              backgroundColor: isGmLuxury ? '#ffd43b' : '#fff3bf',
              boxShadow: `0 0 5px ${cornerColor}`,
            }}
          />

          {/* Extra gilded inner border hairline & top-left royal glint exclusively for GM */}
          {isGmLuxury && (
            <>
              <div
                className="absolute inset-[2px] rounded-[10px] border"
                style={{ borderColor: 'rgba(255,212,59,0.28)' }}
              />
              <span
                className="wp-sparkle-b absolute left-2 top-2 h-1 w-1"
                style={{
                  backgroundColor: '#fff3bf',
                  boxShadow: '0 0 5px #ffd43b',
                }}
              />
              <span
                className="wp-corner-pulse absolute inset-x-4 top-0 h-[1px]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,212,59,0) 0%, rgba(255,236,153,0.9) 50%, rgba(255,212,59,0) 100%)',
                }}
              />
              <span
                className="wp-corner-pulse absolute inset-x-4 bottom-0 h-[1px]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,212,59,0) 0%, rgba(255,212,59,0.75) 50%, rgba(255,212,59,0) 100%)',
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
