/**
 * Shared Guild Emblem definitions and SVG data-URL generator.
 * Zero-DOM pure module so both React components, bot guilds, and unit tests can share it.
 */

export type GuildEmblemIconId =
  | 'bambu'
  | 'puncak'
  | 'bulan'
  | 'petir'
  | 'pusaran'
  | 'fajar'
  | 'pedang'
  | 'shuriken'
  | 'api'
  | 'perisai';

export type GuildEmblemColorId =
  | 'emas'
  | 'merah'
  | 'biru'
  | 'toska'
  | 'hijau'
  | 'ungu'
  | 'oranye'
  | 'sian'
  | 'pink'
  | 'perak';

export interface GuildEmblemIconMeta {
  id: GuildEmblemIconId;
  label: string;
}

export interface GuildEmblemColorMeta {
  id: GuildEmblemColorId;
  label: string;
  accent: string;
  bgDark: string;
  bgMid: string;
}

export const DEFAULT_GUILD_EMBLEM_ICON: GuildEmblemIconId = 'bambu';
export const DEFAULT_GUILD_EMBLEM_COLOR: GuildEmblemColorId = 'emas';

export const GUILD_EMBLEM_ICONS: GuildEmblemIconMeta[] = [
  { id: 'bambu', label: 'Bambu' },
  { id: 'puncak', label: 'Puncak' },
  { id: 'bulan', label: 'Bulan' },
  { id: 'petir', label: 'Petir' },
  { id: 'pusaran', label: 'Pusaran' },
  { id: 'fajar', label: 'Fajar' },
  { id: 'pedang', label: 'Pedang' },
  { id: 'shuriken', label: 'Shuriken' },
  { id: 'api', label: 'Api' },
  { id: 'perisai', label: 'Perisai' },
];

export const GUILD_EMBLEM_COLORS: GuildEmblemColorMeta[] = [
  { id: 'emas', label: 'Emas', accent: '#ffd43b', bgDark: '#171206', bgMid: '#3a2b0d' },
  { id: 'merah', label: 'Merah', accent: '#ff6b6b', bgDark: '#1c0909', bgMid: '#441616' },
  { id: 'biru', label: 'Biru', accent: '#4dabf7', bgDark: '#071324', bgMid: '#133159' },
  { id: 'toska', label: 'Toska', accent: '#63e6be', bgDark: '#061a16', bgMid: '#114037' },
  { id: 'hijau', label: 'Hijau', accent: '#51cf66', bgDark: '#09190d', bgMid: '#194022' },
  { id: 'ungu', label: 'Ungu', accent: '#9775fa', bgDark: '#140c24', bgMid: '#311d57' },
  { id: 'oranye', label: 'Oranye', accent: '#ff922b', bgDark: '#1f1005', bgMid: '#4d270b' },
  { id: 'sian', label: 'Sian', accent: '#66d9e8', bgDark: '#071a20', bgMid: '#13414e' },
  { id: 'pink', label: 'Pink', accent: '#f06595', bgDark: '#1e0a13', bgMid: '#4a182d' },
  { id: 'perak', label: 'Perak', accent: '#dee2e6', bgDark: '#121519', bgMid: '#2f363f' },
];

function getEmblemColorMeta(colorId: GuildEmblemColorId): GuildEmblemColorMeta {
  return GUILD_EMBLEM_COLORS.find((c) => c.id === colorId) || GUILD_EMBLEM_COLORS[0];
}

function getEmblemIconSvgShapes(iconId: GuildEmblemIconId, accent: string): string {
  switch (iconId) {
    case 'bambu':
      return `<rect x="27" y="13" width="10" height="38" rx="1.5" fill="${accent}"/><rect x="24" y="24" width="16" height="3" rx="1" fill="#0d0d10"/><rect x="24" y="38" width="16" height="3" rx="1" fill="#0d0d10"/><path d="M37 22c6-5 12-5 14-1-4 4-9 5-14 3z" fill="${accent}" opacity="0.92"/><path d="M27 36c-6-5-12-5-14-1 4 4 9 5 14 3z" fill="${accent}" opacity="0.82"/>`;
    case 'puncak':
      return `<path d="M10 47L26 20l10 15 6-8 12 20H10z" fill="${accent}" opacity="0.95"/><path d="M26 20l5 8-5 2-4-3 4-7z" fill="#ffffff" opacity="0.85"/><path d="M42 27l4 6-4 1-3-2 3-5z" fill="#ffffff" opacity="0.7"/>`;
    case 'bulan':
      return `<path d="M38 14a18 18 0 1 0 10 31 15 15 0 1 1-10-31z" fill="${accent}"/><circle cx="44" cy="21" r="2.2" fill="#ffffff" opacity="0.9"/><circle cx="49" cy="29" r="1.4" fill="#ffffff" opacity="0.7"/>`;
    case 'petir':
      return `<path d="M35 10L17 35h13l-3 19 20-26H34l1-18z" fill="${accent}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.2" stroke-linejoin="round"/>`;
    case 'pusaran':
      return `<path d="M32 14c10 0 18 8 18 18s-8 18-18 18-15-6-15-14c0-7 6-12 13-12 5 0 9 4 9 8s-3 7-7 7c-3 0-5-2-5-4" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="32" r="3.2" fill="#ffffff" opacity="0.9"/>`;
    case 'fajar':
      return `<path d="M14 42h36" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/><path d="M18 42a14 14 0 0 1 28 0z" fill="${accent}"/><path d="M32 14v8M18 20l5 5M46 20l-5 5M12 31h7M45 31h7" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>`;
    case 'pedang':
      return `<path d="M16 48l30-30 5 1-1 5-30 30-4-6z" fill="${accent}"/><path d="M16 48l28-28" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.8"/><rect x="19" y="34" width="14" height="4" rx="1" transform="rotate(45 26 36)" fill="#ffffff" opacity="0.9"/><path d="M13 51l6-6" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>`;
    case 'shuriken':
      return `<path d="M32 10l6 16 16 6-16 6-6 16-6-16-16-6 16-6 6-16z" fill="${accent}"/><circle cx="32" cy="32" r="5" fill="#0d0d10"/><circle cx="32" cy="32" r="2.2" fill="#ffffff" opacity="0.75"/>`;
    case 'api':
      return `<path d="M33 11c2 8 13 13 13 26a14 14 0 1 1-28 0c0-6 3-11 7-15 0 4 2 6 4 6 0-7 2-12 4-17z" fill="${accent}"/><path d="M32 30c3 3 6 7 6 11a6 6 0 1 1-12 0c0-4 3-7 6-11z" fill="#ffffff" opacity="0.82"/>`;
    case 'perisai':
      return `<path d="M32 11l18 6v14c0 12-7.5 19.5-18 23-10.5-3.5-18-11-18-23V17l18-6z" fill="${accent}" opacity="0.95"/><path d="M32 16l12 4v10.5c0 8.5-4.8 14-12 16.8V16z" fill="#ffffff" opacity="0.22"/><path d="M24 32l6 6 11-12" fill="none" stroke="#0d0d10" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    default:
      return `<circle cx="32" cy="32" r="14" fill="${accent}"/>`;
  }
}

export function buildGuildEmblemDataUrl(
  iconId: GuildEmblemIconId,
  colorId: GuildEmblemColorId,
): string {
  const color = getEmblemColorMeta(colorId);
  const shapes = getEmblemIconSvgShapes(iconId, color.accent);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<defs><radialGradient id="g" cx="50%" cy="32%" r="72%">` +
    `<stop offset="0%" stop-color="${color.bgMid}"/>` +
    `<stop offset="100%" stop-color="${color.bgDark}"/>` +
    `</radialGradient></defs>` +
    `<rect width="64" height="64" rx="10" fill="url(#g)"/>` +
    `<rect x="2.5" y="2.5" width="59" height="59" rx="8" fill="none" stroke="${color.accent}" stroke-width="2.5" stroke-opacity="0.72"/>` +
    `<rect x="6.5" y="6.5" width="51" height="51" rx="5" fill="none" stroke="${color.accent}" stroke-width="1" stroke-opacity="0.28"/>` +
    shapes +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
