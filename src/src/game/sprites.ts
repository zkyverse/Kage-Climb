import { BiomeId, BranchStyle, Side } from './types';
import { NinjaSkinId, SkinAuraId, SkinFaceId, SkinHeadgearId, SkinParts, SkinScarfId, getNinjaSkin } from './skins';
import type { SeasonalThemeId } from './events';
import type { CustomThemeBlueprint } from './themeBlueprint';
import { EmoteId, getEmoteDef } from './emotes';
import type { PixelRect, SurfacePatternId } from './skinBlueprint';

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunCore: string;
  sunRim: string;
  cloud: string;
  mountainFar: string;
  mountainNear: string;
  bambooFar: string;
  bambooNear: string;
  barkBase: string;
  barkMid: string;
  barkDark: string;
  barkHighlight: string;
  barkMoss: string;
  leafDark: string;
  leafMid: string;
  leafLight: string;
  earthDark: string;
  earthMid: string;
  petal: string;
  star: string;
  fog: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  dusk: {
    skyTop: '#231633',
    skyMid: '#682b46',
    skyBottom: '#d97745',
    sunCore: '#ffe8a8',
    sunRim: '#f4a259',
    cloud: '#9e4756',
    mountainFar: '#3d1e3b',
    mountainNear: '#27172e',
    bambooFar: '#331d36',
    bambooNear: '#191021',
    barkBase: '#633c2a',
    barkMid: '#4a2b1e',
    barkDark: '#26140f',
    barkHighlight: '#915b3f',
    barkMoss: '#4a7542',
    leafDark: '#1c3d2a',
    leafMid: '#367042',
    leafLight: '#72b058',
    earthDark: '#1c121e',
    earthMid: '#2e1e26',
    petal: '#f8b4c4',
    star: '#ffe9b8',
    fog: 'rgba(217, 119, 69, 0.14)',
  },
  moonlit: {
    skyTop: '#0d152a',
    skyMid: '#182b4d',
    skyBottom: '#2d4f6e',
    sunCore: '#e8f5e9',
    sunRim: '#84c7ae',
    cloud: '#213a5e',
    mountainFar: '#162440',
    mountainNear: '#101a30',
    bambooFar: '#13273d',
    bambooNear: '#0b1726',
    barkBase: '#4c383d',
    barkMid: '#36272d',
    barkDark: '#1a1318',
    barkHighlight: '#755a5e',
    barkMoss: '#3a7865',
    leafDark: '#123836',
    leafMid: '#246b5f',
    leafLight: '#5ec29f',
    earthDark: '#0f1624',
    earthMid: '#192638',
    petal: '#b8f0dc',
    star: '#e2f4ff',
    fog: 'rgba(72, 138, 150, 0.12)',
  },
  crimson: {
    skyTop: '#160812',
    skyMid: '#3d0f22',
    skyBottom: '#8c1d32',
    sunCore: '#ff7070',
    sunRim: '#cc2941',
    cloud: '#5e1428',
    mountainFar: '#2b0b18',
    mountainNear: '#1a0710',
    bambooFar: '#260a16',
    bambooNear: '#14050c',
    barkBase: '#422426',
    barkMid: '#30191b',
    barkDark: '#170a0c',
    barkHighlight: '#703f41',
    barkMoss: '#752531',
    leafDark: '#47101f',
    leafMid: '#8f2138',
    leafLight: '#e05261',
    earthDark: '#14070d',
    earthMid: '#260d18',
    petal: '#ff9482',
    star: '#ffc9c9',
    fog: 'rgba(186, 38, 62, 0.16)',
  },
};

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draws a crisp pixel-art ketupat ornament hanging by a thin cord.
 */
function drawHangingKetupat(ctx: CanvasRenderingContext2D, cx: number, topY: number, cordH: number, sway: number): void {
  const x = Math.round(cx);
  const y = Math.round(topY);
  // Thin hanging cord
  px(ctx, x, y, 1, cordH, '#1f2933');
  const ky = y + cordH;
  const kx = x + sway;
  // Dark outline diamond
  px(ctx, kx - 2, ky, 5, 1, '#0b2e1e');
  px(ctx, kx - 3, ky + 1, 7, 5, '#0b2e1e');
  px(ctx, kx - 2, ky + 6, 5, 1, '#0b2e1e');
  px(ctx, kx, ky - 1, 1, 9, '#0b2e1e');
  // Woven emerald & golden-yellow janur pattern
  px(ctx, kx - 2, ky + 1, 5, 5, '#20c997');
  px(ctx, kx - 1, ky + 2, 3, 3, '#ffd43b');
  px(ctx, kx, ky + 2, 1, 3, '#63e6be');
  px(ctx, kx - 1, ky + 3, 3, 1, '#63e6be');
  // Twin hanging ribbon tails
  px(ctx, kx - 1, ky + 7, 1, 3, '#20c997');
  px(ctx, kx + 1, ky + 7, 1, 2, '#ffd43b');
}

/**
 * Draws a compact pixel-art crimson/gold Chinese lantern (lampion).
 */
function drawPixelLantern(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  variant: 'red' | 'gold',
  flicker: boolean
): void {
  const x = Math.round(cx);
  const y = Math.round(topY);
  const glowColor =
    variant === 'red'
      ? flicker
        ? 'rgba(255, 110, 70, 0.22)'
        : 'rgba(255, 80, 60, 0.14)'
      : flicker
        ? 'rgba(255, 220, 100, 0.24)'
        : 'rgba(255, 190, 70, 0.15)';
  ctx.fillStyle = glowColor;
  ctx.fillRect(x - 10, y - 2, 20, 20);

  // Top cap
  px(ctx, x - 3, y, 6, 2, '#3d1c0c');
  px(ctx, x - 2, y + 1, 4, 1, '#ffd43b');
  // Body
  if (variant === 'red') {
    px(ctx, x - 6, y + 2, 12, 10, '#8f1d1d');
    px(ctx, x - 5, y + 3, 10, 8, '#e03131');
    px(ctx, x - 3, y + 4, 6, 6, flicker ? '#ff8787' : '#ff6b6b');
    px(ctx, x - 6, y + 6, 12, 1, '#ffd43b');
    px(ctx, x - 6, y + 8, 12, 1, '#ffd43b');
  } else {
    px(ctx, x - 5, y + 2, 10, 10, '#8f5900');
    px(ctx, x - 4, y + 3, 8, 8, '#f59f00');
    px(ctx, x - 2, y + 4, 4, 6, flicker ? '#fff9db' : '#ffe066');
    px(ctx, x - 5, y + 7, 10, 1, '#d9480f');
  }
  // Bottom cap & golden tassel
  px(ctx, x - 3, y + 12, 6, 2, '#3d1c0c');
  px(ctx, x - 1, y + 14, 2, 4, '#ffd43b');
}

/**
 * Draws a cute pixel-art Christmas tree with twinkling lights & gift boxes underneath.
 */
function drawChristmasTreeAndGifts(ctx: CanvasRenderingContext2D, baseX: number, baseY: number, time: number): void {
  const cx = Math.round(baseX);
  const by = Math.round(baseY);
  const phase = Math.floor(time * 2) % 2;

  // Trunk
  px(ctx, cx - 3, by - 8, 6, 10, '#4a2511');
  px(ctx, cx - 1, by - 8, 2, 10, '#6e3a1e');

  // Bottom pine tier
  px(ctx, cx - 16, by - 14, 32, 7, '#0b4728');
  px(ctx, cx - 14, by - 18, 28, 5, '#126338');
  px(ctx, cx - 15, by - 10, 6, 2, '#e7f5ff');
  px(ctx, cx + 9, by - 10, 6, 2, '#e7f5ff');

  // Mid pine tier
  px(ctx, cx - 13, by - 25, 26, 7, '#0b4728');
  px(ctx, cx - 11, by - 29, 22, 5, '#126338');
  px(ctx, cx - 12, by - 21, 5, 2, '#e7f5ff');
  px(ctx, cx + 7, by - 21, 5, 2, '#d0ebff');

  // Upper pine tier
  px(ctx, cx - 9, by - 35, 18, 6, '#126338');
  px(ctx, cx - 6, by - 40, 12, 6, '#19874c');
  px(ctx, cx - 3, by - 44, 6, 5, '#20a05b');
  px(ctx, cx - 6, by - 32, 4, 2, '#ffffff');
  px(ctx, cx + 3, by - 36, 3, 2, '#e7f5ff');

  // Golden star topper
  px(ctx, cx - 1, by - 51, 2, 7, '#ffd43b');
  px(ctx, cx - 3, by - 49, 6, 2, '#ffd43b');
  px(ctx, cx - 1, by - 49, 2, 2, '#fff9db');

  // Simple twinkling pixel ornaments (integer phase flip, super fast on mobile!)
  px(ctx, cx - 9, by - 15, 2, 2, phase === 0 ? '#ff6b6b' : '#ffd43b');
  px(ctx, cx + 6, by - 16, 2, 2, phase === 0 ? '#74c0fc' : '#ff6b6b');
  px(ctx, cx - 2, by - 20, 2, 2, phase === 0 ? '#ffd43b' : '#63e6be');
  px(ctx, cx - 6, by - 26, 2, 2, phase === 0 ? '#63e6be' : '#ff6b6b');
  px(ctx, cx + 4, by - 27, 2, 2, phase === 0 ? '#ff6b6b' : '#74c0fc');
  px(ctx, cx - 1, by - 34, 2, 2, phase === 0 ? '#74c0fc' : '#ffd43b');

  // Gift boxes (kado-kado) nestled beneath the tree
  // Box 1: Red with gold ribbon (left)
  px(ctx, cx - 18, by - 6, 9, 8, '#1a0a10');
  px(ctx, cx - 17, by - 5, 7, 6, '#e03131');
  px(ctx, cx - 14, by - 5, 1, 6, '#ffd43b');
  px(ctx, cx - 17, by - 3, 7, 1, '#ffd43b');
  px(ctx, cx - 15, by - 7, 3, 2, '#ffd43b');

  // Box 2: Cyan with white ribbon (center-right)
  px(ctx, cx + 6, by - 7, 10, 9, '#0a1f33');
  px(ctx, cx + 7, by - 6, 8, 7, '#339af0');
  px(ctx, cx + 10, by - 6, 2, 7, '#fff9db');
  px(ctx, cx + 7, by - 3, 8, 1, '#fff9db');
  px(ctx, cx + 9, by - 8, 4, 2, '#ff6b6b');

  // Box 3: Small emerald gift (front)
  px(ctx, cx - 6, by - 4, 7, 6, '#0a291a');
  px(ctx, cx - 5, by - 3, 5, 4, '#20c997');
  px(ctx, cx - 3, by - 3, 1, 4, '#ffd43b');
  px(ctx, cx - 5, by - 2, 5, 1, '#ffd43b');
}

/**
 * Draws a pixel-art date palm tree (pohon kurma) for Lebaran theme.
 */
function drawDatePalm(ctx: CanvasRenderingContext2D, baseX: number, baseY: number): void {
  const cx = Math.round(baseX);
  const by = Math.round(baseY);
  // Curved stepped trunk
  const segs = [
    { dx: 0, dy: -6 },
    { dx: 1, dy: -12 },
    { dx: 2, dy: -18 },
    { dx: 3, dy: -24 },
    { dx: 4, dy: -30 },
    { dx: 4, dy: -36 },
  ];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    px(ctx, cx + s.dx - 3, by + s.dy, 6, 7, '#6b4226');
    px(ctx, cx + s.dx - 2, by + s.dy, 2, 6, '#8d5b34');
    px(ctx, cx + s.dx - 3, by + s.dy + 5, 6, 1, '#4a2b16');
  }
  const topX = cx + 4;
  const topY = by - 36;
  // Golden-brown hanging date clusters (kurma)
  px(ctx, topX - 5, topY + 1, 4, 5, '#b45309');
  px(ctx, topX - 4, topY + 2, 2, 3, '#f59f00');
  px(ctx, topX + 3, topY + 1, 4, 5, '#b45309');
  px(ctx, topX + 4, topY + 2, 2, 3, '#f59f00');
  // Arching emerald fronds
  // Left fronds
  px(ctx, topX - 18, topY - 4, 16, 4, '#2b9348');
  px(ctx, topX - 22, topY - 1, 8, 4, '#1b6b32');
  px(ctx, topX - 14, topY - 8, 12, 4, '#40c057');
  // Right fronds
  px(ctx, topX + 2, topY - 4, 16, 4, '#2b9348');
  px(ctx, topX + 14, topY - 1, 8, 4, '#1b6b32');
  px(ctx, topX + 2, topY - 8, 12, 4, '#40c057');
  // Top crown sprig
  px(ctx, topX - 5, topY - 11, 10, 4, '#51cf66');
}

/**
 * Draws a cute pixel-art camel (unta) standing beside the date palm for Lebaran theme.
 */
function drawPixelCamel(ctx: CanvasRenderingContext2D, baseX: number, baseY: number, time: number): void {
  const cx = Math.round(baseX);
  const by = Math.round(baseY);
  const nod = Math.floor(time * 1.5) % 2;

  // Four legs
  px(ctx, cx - 9, by - 9, 3, 11, '#8c5a2b');
  px(ctx, cx - 5, by - 9, 2, 11, '#6f451d');
  px(ctx, cx + 4, by - 9, 3, 11, '#8c5a2b');
  px(ctx, cx + 8, by - 9, 2, 11, '#6f451d');
  // Dark hooves
  px(ctx, cx - 9, by + 1, 3, 2, '#3d240e');
  px(ctx, cx + 4, by + 1, 3, 2, '#3d240e');
  // Body & hump
  px(ctx, cx - 11, by - 16, 22, 8, '#c68b47');
  px(ctx, cx - 10, by - 17, 20, 2, '#e0a960');
  px(ctx, cx - 6, by - 23, 11, 7, '#c68b47');
  px(ctx, cx - 4, by - 25, 7, 3, '#e0a960');
  // Festive emerald & gold saddle cloth
  px(ctx, cx - 7, by - 19, 13, 5, '#099268');
  px(ctx, cx - 7, by - 15, 13, 1, '#ffd43b');
  // Tail
  px(ctx, cx - 13, by - 14, 2, 5, '#8c5a2b');
  // Curved neck & head facing right
  px(ctx, cx + 9, by - 24, 4, 10, '#c68b47');
  px(ctx, cx + 11, by - 28 + nod, 8, 5, '#e0a960');
  px(ctx, cx + 11, by - 30 + nod, 2, 2, '#8c5a2b'); // ear
  px(ctx, cx + 16, by - 27 + nod, 1, 1, '#1a0e05'); // eye
  px(ctx, cx + 18, by - 26 + nod, 2, 2, '#8c5a2b'); // muzzle
}

/**
 * Draws the grounded full-width forest floor, mossy tree roots, and seasonal ground landmarks.
 */
function drawMiniHeartPixel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  primary: string,
  highlight: string
): void {
  px(ctx, cx - 3, cy - 2, 2, 2, primary);
  px(ctx, cx + 1, cy - 2, 2, 2, primary);
  px(ctx, cx - 3, cy - 1, 6, 2, primary);
  px(ctx, cx - 2, cy + 1, 4, 1, primary);
  px(ctx, cx - 1, cy + 2, 2, 1, primary);
  px(ctx, cx - 2, cy - 1, 1, 1, highlight);
}

function drawCustomGroundProps(
  ctx: CanvasRenderingContext2D,
  w: number,
  centerX: number,
  baseY: number,
  halfT: number,
  time: number,
  ct: CustomThemeBlueprint
): void {
  const rightX = centerX + halfT + 48;
  const leftX = centerX - halfT - 54;
  const pulse = Math.floor(time * 2.4) % 2;

  switch (ct.prop) {
    case 'heart_arch': {
      if (rightX < w - 18) {
        px(ctx, rightX - 16, baseY - 26, 3, 28, '#5e1a3a');
        px(ctx, rightX + 13, baseY - 26, 3, 28, '#5e1a3a');
        px(ctx, rightX - 15, baseY - 30, 30, 5, ct.accentPrimary);
        px(ctx, rightX - 11, baseY - 33, 22, 4, ct.accentSecondary);
        drawMiniHeartPixel(ctx, rightX, baseY - 37, ct.accentPrimary, '#fff0f6');
      }
      if (leftX > 18) {
        px(ctx, leftX - 10, baseY - 12, 20, 14, '#5e1a3a');
        px(ctx, leftX - 8, baseY - 15, 16, 10, ct.accentPrimary);
        drawMiniHeartPixel(ctx, leftX - 2, baseY - 18 - pulse, ct.accentSecondary, '#ffffff');
      }
      break;
    }
    case 'coral_castle': {
      if (rightX < w - 20) {
        // Underwater miniature royal castle spire
        px(ctx, rightX - 14, baseY - 22, 28, 24, '#1b4f72');
        px(ctx, rightX - 12, baseY - 22, 24, 20, '#2e86ab');
        px(ctx, rightX - 14, baseY - 32, 8, 12, '#2e86ab');
        px(ctx, rightX + 6, baseY - 32, 8, 12, '#2e86ab');
        px(ctx, rightX - 5, baseY - 40, 10, 20, '#48cae4');
        px(ctx, rightX - 15, baseY - 35, 10, 4, ct.accentPrimary);
        px(ctx, rightX + 5, baseY - 35, 10, 4, ct.accentPrimary);
        px(ctx, rightX - 6, baseY - 44, 12, 5, ct.accentSecondary);
        px(ctx, rightX - 4, baseY - 10, 8, 12, '#0b2545');
        px(ctx, rightX - 2, baseY - 28, 4, 4, pulse === 0 ? '#fff9db' : '#90e0ef');
      }
      if (leftX > 18) {
        // Swaying pixel corals & kelp
        const sway = pulse === 0 ? 0 : 1;
        px(ctx, leftX - 10, baseY - 18, 4, 20, ct.accentPrimary);
        px(ctx, leftX - 14 + sway, baseY - 14, 5, 6, ct.accentPrimary);
        px(ctx, leftX - 6, baseY - 12, 4, 14, ct.accentSecondary);
        px(ctx, leftX + 4 + sway, baseY - 24, 3, 26, '#20c997');
        px(ctx, leftX + 9, baseY - 17, 3, 19, '#12b886');
      }
      break;
    }
    case 'sakura_tree': {
      if (rightX < w - 22) {
        px(ctx, rightX - 3, baseY - 28, 6, 30, '#4a2c2a');
        px(ctx, rightX - 1, baseY - 28, 2, 30, '#6e423e');
        px(ctx, rightX - 18, baseY - 36, 36, 14, '#c2255c');
        px(ctx, rightX - 15, baseY - 42, 30, 14, ct.accentPrimary);
        px(ctx, rightX - 10, baseY - 45, 20, 8, '#ffd6e7');
        px(ctx, rightX - 12, baseY - 24, 4, 4, '#ffd6e7');
        px(ctx, rightX + 8, baseY - 22, 4, 4, ct.accentPrimary);
      }
      if (leftX > 18) {
        // Little stone garden lantern
        px(ctx, leftX - 4, baseY - 16, 8, 18, '#495057');
        px(ctx, leftX - 6, baseY - 20, 12, 4, '#868e96');
        px(ctx, leftX - 3, baseY - 15, 6, 5, pulse === 0 ? '#ffe066' : '#ffd43b');
      }
      break;
    }
    case 'crystal_pillars': {
      const drawCluster = (cx: number) => {
        px(ctx, cx - 3, baseY - 34, 6, 36, ct.accentPrimary);
        px(ctx, cx - 2, baseY - 36, 3, 30, '#ffffff');
        px(ctx, cx - 10, baseY - 20, 6, 22, ct.accentSecondary);
        px(ctx, cx + 4, baseY - 24, 6, 26, ct.accentPrimary);
      };
      if (rightX < w - 18) drawCluster(rightX);
      if (leftX > 18) drawCluster(leftX);
      break;
    }
    case 'pumpkin_patch': {
      const drawPumpkin = (cx: number) => {
        px(ctx, cx - 9, baseY - 13, 18, 15, '#1a0c14');
        px(ctx, cx - 8, baseY - 12, 16, 13, ct.accentPrimary);
        px(ctx, cx - 2, baseY - 16, 4, 4, '#2b8a3e');
        px(ctx, cx - 5, baseY - 8, 3, 3, pulse === 0 ? '#fff9db' : '#ffd43b');
        px(ctx, cx + 2, baseY - 8, 3, 3, pulse === 0 ? '#fff9db' : '#ffd43b');
        px(ctx, cx - 4, baseY - 3, 8, 2, '#ffd43b');
      };
      if (rightX < w - 18) drawPumpkin(rightX);
      if (leftX > 18) drawPumpkin(leftX);
      break;
    }
    case 'waves': {
      const shift = Math.round(Math.sin(time * 2.5) * 3);
      for (let gx = 0; gx < w; gx += 22) {
        px(ctx, gx + shift, baseY - 3, 14, 4, ct.accentPrimary);
        px(ctx, gx + shift + 2, baseY - 4, 8, 2, ct.accentSecondary);
      }
      break;
    }
    case 'lanterns': {
      const drawPostLantern = (cx: number, armDir: 1 | -1) => {
        px(ctx, cx, baseY - 30, 3, 32, '#2d1c2e');
        px(ctx, armDir === 1 ? cx : cx - 10, baseY - 30, 12, 3, '#2d1c2e');
        const lx = armDir === 1 ? cx + 9 : cx - 7;
        ctx.fillStyle = pulse === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,224,130,0.14)';
        ctx.fillRect(lx - 7, baseY - 26, 14, 16);
        px(ctx, lx - 4, baseY - 25, 8, 10, ct.accentPrimary);
        px(ctx, lx - 2, baseY - 23, 4, 6, ct.accentSecondary);
        px(ctx, lx - 1, baseY - 15, 2, 4, ct.accentSecondary);
      };
      if (rightX < w - 18) drawPostLantern(rightX, -1);
      if (leftX > 18) drawPostLantern(leftX, 1);
      break;
    }
    case 'none':
    default:
      break;
  }
}

export function drawForestGround(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  baseY: number,
  trunkW: number,
  palette: BiomePalette,
  time: number,
  seasonalTheme: SeasonalThemeId = 'none',
  customTheme?: CustomThemeBlueprint | null
): void {
  if (baseY > h + 40) return;

  const isSnow = seasonalTheme === 'snow';
  const isLebaran = seasonalTheme === 'ketupat';
  const isImlek = seasonalTheme === 'angpao';
  const isLentera = seasonalTheme === 'lentera';
  const isMerdeka = seasonalTheme === 'merdeka';
  const isCustom = seasonalTheme === 'ai_custom' && Boolean(customTheme);

  // Full-width earth foundation
  px(
    ctx,
    0,
    baseY + 6,
    w,
    h - baseY + 20,
    isCustom
      ? customTheme!.groundDark
      : isSnow
        ? '#1e354d'
        : isLebaran
          ? '#4a3520'
          : palette.earthDark
  );
  px(
    ctx,
    0,
    baseY + 12,
    w,
    12,
    isCustom
      ? customTheme!.groundMid
      : isSnow
        ? '#2d4e6e'
        : isLebaran
          ? '#694b2d'
          : palette.earthMid
  );

  if (isCustom && customTheme) {
    px(ctx, 0, baseY + 1, w, 9, customTheme.groundMid);
    px(ctx, 0, baseY + 1, w, 5, customTheme.groundTop);
    px(ctx, 0, baseY + 1, w, 2, customTheme.accentSecondary);
    for (let gx = 6; gx < w; gx += 20) {
      px(
        ctx,
        gx,
        baseY - 1,
        10,
        3,
        gx % 40 === 0 ? customTheme.accentPrimary : customTheme.groundTop
      );
    }
  } else if (isSnow) {
    // Crisp snow-blanketed ground!
    px(ctx, 0, baseY + 1, w, 10, '#a5d8ff');
    px(ctx, 0, baseY + 1, w, 6, '#e7f5ff');
    px(ctx, 0, baseY + 1, w, 2, '#ffffff');
    // Subtle pixel snowdrifts along the floor
    for (let gx = 8; gx < w; gx += 26) {
      px(ctx, gx, baseY - 1, 12, 3, gx % 52 === 0 ? '#ffffff' : '#e7f5ff');
    }
  } else if (isLebaran) {
    // Warm sandy meadow with emerald festive turf strip
    px(ctx, 0, baseY + 2, w, 8, '#9c6e3b');
    px(ctx, 0, baseY + 2, w, 4, '#2b9348');
    px(ctx, 0, baseY + 2, w, 2, '#51cf66');
  } else {
    // Full-width layered retro grass turf strip
    px(ctx, 0, baseY + 2, w, 8, palette.leafDark);
    px(ctx, 0, baseY + 2, w, 4, palette.leafMid);
    // Stepped pixel grass blade tufts across the ground
    for (let gx = 4; gx < w; gx += 14) {
      const tuftH = ((gx * 7) % 3) + 2;
      px(ctx, gx, baseY + 2 - tuftH, 4, tuftH, gx % 28 === 0 ? palette.leafLight : palette.leafMid);
      px(ctx, gx + 4, baseY + 2 - Math.max(1, tuftH - 1), 2, tuftH, palette.leafDark);
    }
  }

  // Spread organic stepped tree roots left and right
  const halfT = Math.round(trunkW / 2);
  // Left root slope
  px(ctx, centerX - halfT - 8, baseY - 12, 9, 16, palette.barkDark);
  px(ctx, centerX - halfT - 6, baseY - 10, 8, 13, palette.barkBase);
  px(ctx, centerX - halfT - 16, baseY - 3, 12, 9, palette.barkDark);
  px(ctx, centerX - halfT - 14, baseY - 1, 10, 6, palette.barkBase);
  px(ctx, centerX - halfT - 22, baseY + 1, 10, 6, palette.barkDark);
  px(ctx, centerX - halfT - 20, baseY + 2, 8, 4, palette.barkHighlight);

  // Right root slope
  px(ctx, centerX + halfT - 1, baseY - 12, 9, 16, palette.barkDark);
  px(ctx, centerX + halfT - 2, baseY - 10, 7, 13, palette.barkMid);
  px(ctx, centerX + halfT + 4, baseY - 3, 12, 9, palette.barkDark);
  px(ctx, centerX + halfT + 4, baseY - 1, 9, 6, palette.barkBase);
  px(ctx, centerX + halfT + 12, baseY + 1, 10, 6, palette.barkDark);
  px(ctx, centerX + halfT + 12, baseY + 2, 7, 4, palette.barkMid);

  if (isSnow) {
    // Crisp snow caps resting on the tree roots
    px(ctx, centerX - halfT - 16, baseY - 4, 10, 2, '#f8fafc');
    px(ctx, centerX - halfT - 22, baseY, 9, 2, '#e7f5ff');
    px(ctx, centerX + halfT + 4, baseY - 4, 10, 2, '#f8fafc');
    px(ctx, centerX + halfT + 12, baseY, 9, 2, '#e7f5ff');
  } else {
    px(ctx, centerX - halfT - 12, baseY - 2, 6, 2, palette.barkMoss);
    px(ctx, centerX + halfT + 7, baseY - 2, 5, 2, palette.barkMoss);
  }

  const flicker = Math.sin(time * 7) > -0.2;

  if (isCustom && customTheme) {
    drawCustomGroundProps(ctx, w, centerX, baseY, halfT, time, customTheme);
  } else if (isSnow) {
    // 1 pixel-art Christmas tree + gifts on the right side
    const treeX = centerX + halfT + 50;
    if (treeX < w - 20) {
      drawChristmasTreeAndGifts(ctx, treeX, baseY, time);
    }
    // Keep a frosty mini torii silhouette on the left
    const tx = centerX - halfT - 64;
    if (tx > 18) {
      px(ctx, tx - 14, baseY - 28, 4, 30, '#6e1d26');
      px(ctx, tx + 10, baseY - 28, 4, 30, '#6e1d26');
      px(ctx, tx - 18, baseY - 24, 36, 3, '#8f2530');
      px(ctx, tx - 21, baseY - 30, 42, 4, '#24141d');
      px(ctx, tx - 19, baseY - 28, 38, 3, '#b82e3b');
      px(ctx, tx - 21, baseY - 32, 42, 2, '#ffffff');
    }
  } else if (isLebaran) {
    // Date palm tree on the right & cute camel on the left!
    const palmX = centerX + halfT + 48;
    if (palmX < w - 22) {
      drawDatePalm(ctx, palmX, baseY);
    }
    const camelX = centerX - halfT - 54;
    if (camelX > 20) {
      drawPixelCamel(ctx, camelX, baseY, time);
    }
    // Festive hanging ketupat beside the trunk base roots
    drawHangingKetupat(ctx, centerX - halfT - 20, baseY - 24, 6, Math.round(Math.sin(time * 2.5)));
    drawHangingKetupat(ctx, centerX + halfT + 20, baseY - 24, 6, Math.round(Math.sin(time * 2.5 + 1.4)));
  } else if (isImlek || isLentera) {
    const variant = isImlek ? 'red' : 'gold';
    const postColor = isImlek ? '#5c1818' : '#4a351c';
    const rightX = centerX + halfT + 46;
    if (rightX < w - 18) {
      px(ctx, rightX, baseY - 30, 3, 32, postColor);
      px(ctx, rightX - 10, baseY - 30, 12, 3, postColor);
      drawPixelLantern(ctx, rightX - 8, baseY - 27, variant, flicker);
    }
    const leftX = centerX - halfT - 50;
    if (leftX > 18) {
      px(ctx, leftX, baseY - 30, 3, 32, postColor);
      px(ctx, leftX + 1, baseY - 30, 12, 3, postColor);
      drawPixelLantern(ctx, leftX + 11, baseY - 27, variant, flicker);
    }
  } else if (isMerdeka) {
    // Standing red-white umbul-umbul poles flanking the ground
    const drawUmbul = (pxBase: number, dir: 1 | -1) => {
      px(ctx, pxBase, baseY - 40, 2, 42, '#495057');
      px(ctx, pxBase - 1, baseY - 42, 4, 2, '#ffd43b');
      const wave = Math.floor(time * 3) % 2;
      px(ctx, pxBase + (dir === 1 ? 2 : -14 - wave), baseY - 39, 14, 5, '#e03131');
      px(ctx, pxBase + (dir === 1 ? 2 : -12 - wave), baseY - 34, 12, 5, '#f8f9fa');
      px(ctx, pxBase + (dir === 1 ? 2 : -9), baseY - 29, 9, 4, '#e03131');
      px(ctx, pxBase + (dir === 1 ? 2 : -6), baseY - 25, 6, 4, '#f8f9fa');
    };
    if (centerX + halfT + 50 < w - 18) drawUmbul(centerX + halfT + 46, 1);
    if (centerX - halfT - 50 > 18) drawUmbul(centerX - halfT - 48, -1);
  } else {
    // Retro stone garden lantern (toro) to the right of the tree base
    const lx = centerX + halfT + 44;
    if (lx < w - 24) {
      ctx.fillStyle = flicker ? 'rgba(255, 210, 110, 0.2)' : 'rgba(255, 180, 90, 0.14)';
      ctx.fillRect(lx - 6, baseY - 26, 24, 18);
      px(ctx, lx, baseY - 2, 12, 5, '#464152');
      px(ctx, lx + 3, baseY - 12, 6, 10, '#5c566b');
      px(ctx, lx + 4, baseY - 12, 2, 10, '#787187');
      px(ctx, lx + 1, baseY - 20, 10, 8, '#3d3847');
      px(ctx, lx + 3, baseY - 18, 6, 4, flicker ? '#ffe066' : '#ff922b');
      px(ctx, lx - 3, baseY - 23, 18, 3, '#5c566b');
      px(ctx, lx, baseY - 26, 12, 3, '#787187');
      px(ctx, lx + 4, baseY - 28, 4, 2, '#918aa1');
    }

    // Mini crimson wooden torii gate silhouette on the far left meadow
    const tx = centerX - halfT - 64;
    if (tx > 18) {
      px(ctx, tx - 14, baseY - 28, 4, 30, '#6e1d26');
      px(ctx, tx + 10, baseY - 28, 4, 30, '#6e1d26');
      px(ctx, tx - 18, baseY - 24, 36, 3, '#8f2530');
      px(ctx, tx - 21, baseY - 30, 42, 4, '#24141d');
      px(ctx, tx - 19, baseY - 28, 38, 3, '#b82e3b');
    }
  }
}

/**
 * Draws a crisp retro pixel-art trunk segment centered at centerX.
 */
export function drawTrunkSegment(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  trunkW: number,
  segH: number,
  variant: number,
  palette: BiomePalette,
  segIndex: number
): void {
  const left = Math.round(centerX - trunkW / 2);
  px(ctx, left, topY, trunkW, segH + 1, palette.barkBase);
  // Warm rim highlight on left edge
  px(ctx, left + 2, topY, 3, segH + 1, palette.barkHighlight);
  px(ctx, left + 5, topY, 2, segH + 1, palette.barkMid);
  // Subtle ridge shading
  px(ctx, left + Math.floor(trunkW * 0.46), topY, 3, segH + 1, palette.barkMid);
  px(ctx, left + trunkW - 6, topY, 4, segH + 1, palette.barkMid);
  // Crisp outer ink borders
  px(ctx, left, topY, 2, segH + 1, palette.barkDark);
  px(ctx, left + trunkW - 2, topY, 2, segH + 1, palette.barkDark);

  // Horizontal knot ring every 3 segments
  if (segIndex % 3 === 0 && segIndex > 0) {
    px(ctx, left - 1, topY + segH - 4, trunkW + 2, 2, palette.barkDark);
    px(ctx, left + 2, topY + segH - 2, trunkW - 4, 1, palette.barkHighlight);
  }

  // Bark texture details
  const v = variant % 4;
  if (v === 0) {
    px(ctx, left + 9, topY + 6, 2, 10, palette.barkDark);
    px(ctx, left + 19, topY + 18, 2, 8, palette.barkDark);
    px(ctx, left + 11, topY + 24, 3, 2, palette.barkHighlight);
  } else if (v === 1) {
    px(ctx, left + 13, topY + 4, 2, 12, palette.barkDark);
    px(ctx, left + 7, topY + 20, 2, 9, palette.barkDark);
    px(ctx, left + 2, topY + 12, 4, 3, palette.barkMoss);
  } else if (v === 2) {
    px(ctx, left + 21, topY + 7, 2, 11, palette.barkDark);
    px(ctx, left + 10, topY + 14, 2, 11, palette.barkDark);
    px(ctx, left + 15, topY + 6, 3, 2, palette.barkHighlight);
  } else {
    px(ctx, left + 8, topY + 8, 2, 7, palette.barkDark);
    px(ctx, left + 17, topY + 22, 2, 9, palette.barkDark);
    px(ctx, left + trunkW - 6, topY + 10, 4, 3, palette.barkMoss);
  }
}

/**
 * Draws a highly readable retro wooden branch extending left or right from the trunk.
 */
export function drawBranch(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  trunkW: number,
  segH: number,
  side: Side,
  style: BranchStyle,
  palette: BiomePalette,
  time: number,
  dangerProximity: number,
  seasonalTheme: SeasonalThemeId = 'none',
  customTheme?: CustomThemeBlueprint | null
): void {
  const dir = side === 'left' ? -1 : 1;
  const attachX = Math.round(centerX + dir * (trunkW / 2 - 1));
  const branchLen = 48;
  const branchY = Math.round(topY + segH * 0.44);
  const sway = Math.round(Math.sin(time * (2.6 + dangerProximity * 5) + topY * 0.05) * (dangerProximity > 0.6 ? 1.2 : 0.4));

  const drawRect = (offsetX: number, offsetY: number, w: number, h: number, color: string) => {
    const x = dir === 1 ? attachX + offsetX : attachX - offsetX - w;
    px(ctx, x, branchY + offsetY + (offsetX > 16 ? sway : 0), w, h, color);
  };

  // Danger telegraph pulse glow when directly above the player
  if (dangerProximity > 0.8) {
    const pulse = 0.28 + 0.28 * Math.sin(time * 16);
    drawRect(-1, -4, branchLen + 4, 15, `rgba(255, 84, 84, ${pulse.toFixed(2)})`);
  }

  // Thick gnarled wooden root connecting to trunk
  drawRect(-2, -3, 12, 13, '#170d0c');
  drawRect(-2, -1, 10, 9, palette.barkBase);
  drawRect(-2, -1, 10, 2, palette.barkHighlight);

  // Main horizontal branch limb
  drawRect(8, -2, branchLen - 8, 10, '#170d0c');
  drawRect(8, 0, branchLen - 9, 6, style === 'thorn' ? '#421a26' : palette.barkBase);
  drawRect(8, 0, branchLen - 11, 2, style === 'thorn' ? '#853348' : palette.barkHighlight);
  drawRect(8, 4, branchLen - 9, 2, palette.barkDark);

  // Tapered end crook
  drawRect(branchLen - 4, -5, 7, 7, '#170d0c');
  drawRect(branchLen - 3, -3, 5, 4, style === 'thorn' ? '#632232' : palette.barkBase);

  if (style === 'thorn') {
    for (let sx = 12; sx <= 38; sx += 10) {
      drawRect(sx, -5, 3, 4, '#170d0c');
      drawRect(sx + 1, -4, 1, 3, '#ff6b7a');
      drawRect(sx + 4, 7, 3, 4, '#170d0c');
      drawRect(sx + 5, 7, 1, 3, '#d94c5b');
    }
  } else {
    // Lush layered retro leaf canopy
    drawRect(14, -9, 18, 9, palette.leafDark);
    drawRect(16, -11, 14, 7, palette.leafMid);
    drawRect(19, -11, 8, 3, palette.leafLight);

    drawRect(31, -13, 20, 11, palette.leafDark);
    drawRect(33, -15, 16, 8, palette.leafMid);
    drawRect(36, -15, 9, 3, palette.leafLight);

    drawRect(22, 6, 3, 4, palette.barkDark);
    drawRect(24, 9, 6, 3, palette.leafDark);
  }

  // Hanging glowing paper lantern on 'lantern' branches
  if (style === 'lantern') {
    const lx = 34;
    const swing = Math.round(Math.sin(time * 3.2 + topY * 0.1) * 1.2);
    const actualX = dir === 1 ? attachX + lx + swing : attachX - lx - 8 + swing;
    const ly = branchY + 8 + sway;

    ctx.fillStyle = 'rgba(255, 198, 92, 0.24)';
    ctx.fillRect(Math.round(actualX - 4), Math.round(ly + 1), 16, 16);

    px(ctx, actualX + 3, branchY + 6 + sway, 2, 3, '#1a1010');
    px(ctx, actualX + 1, ly, 6, 2, '#1f1112');
    px(ctx, actualX + 1, ly + 11, 6, 2, '#1f1112');
    px(ctx, actualX, ly + 2, 8, 9, '#d93829');
    px(ctx, actualX + 1, ly + 3, 6, 7, '#ff7b3b');
    px(ctx, actualX + 2, ly + 4, 4, 4, '#ffe58f');
    px(ctx, actualX, ly + 6, 8, 1, '#9e1f1f');
  } else if (seasonalTheme === 'ketupat' && style !== 'thorn') {
    // Festive hanging ketupat on safe leafy branches during Lebaran!
    const swing = Math.round(Math.sin(time * 2.6 + topY * 0.08));
    const kx = dir === 1 ? attachX + 34 : attachX - 34;
    drawHangingKetupat(ctx, kx, branchY + 6 + sway, 5, swing);
  } else if (seasonalTheme === 'snow' && style !== 'thorn') {
    // Light crisp snow dusting along branch top
    drawRect(15, -12, 14, 2, '#f8fafc');
    drawRect(33, -16, 13, 2, '#e7f5ff');
  } else if (seasonalTheme === 'ai_custom' && customTheme?.branchTintEnabled && style !== 'thorn') {
    drawRect(15, -12, 14, 2, customTheme.branchTint);
    drawRect(33, -16, 13, 2, customTheme.accentSecondary);
  }
}

/**
 * Draws a crisp pixel-art directional chevron arrow indicating safe side on opening climbs.
 */
export function drawPixelArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  side: Side
): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const dir = side === 'left' ? -1 : 1;

  // Dark outline
  px(ctx, x - 3, y - 5, 6, 10, '#120b1c');
  if (dir === -1) {
    px(ctx, x + 1, y - 4, 2, 8, '#ffe066');
    px(ctx, x - 1, y - 3, 2, 6, '#ffe066');
    px(ctx, x - 3, y - 2, 2, 4, '#ffd43b');
    px(ctx, x - 5, y - 1, 2, 2, '#fff9db');
  } else {
    px(ctx, x - 3, y - 4, 2, 8, '#ffe066');
    px(ctx, x - 1, y - 3, 2, 6, '#ffe066');
    px(ctx, x + 1, y - 2, 2, 4, '#ffd43b');
    px(ctx, x + 3, y - 1, 2, 2, '#fff9db');
  }
}

/**
 * Draws spinning retro pixel stars above a stunned ninja's head (Duel Kembar 1s stun).
 */
export function drawDizzyStars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number
): void {
  const starCount = 3;
  for (let i = 0; i < starCount; i++) {
    const angle = time * 8 + (i * Math.PI * 2) / starCount;
    const sx = Math.round(cx + Math.cos(angle) * 14);
    const sy = Math.round(cy + Math.sin(angle) * 4.5);
    const bright = Math.sin(angle) > -0.2;

    // 4-point pixel star
    px(ctx, sx - 1, sy - 3, 2, 6, '#120b1c');
    px(ctx, sx - 3, sy - 1, 6, 2, '#120b1c');
    px(ctx, sx, sy - 2, 1, 5, bright ? '#fff9db' : '#ffd43b');
    px(ctx, sx - 2, sy, 5, 1, bright ? '#fff9db' : '#ffd43b');
    px(ctx, sx - 1, sy - 1, 2, 2, bright ? '#ffe066' : '#f59f00');
  }
}

/**
 * Draws the crimson summit finish torii gate banner at targetHeight (Kilat Puncak / Duel Kembar).
 */
export function drawSummitBanner(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number
): void {
  const cx = Math.round(centerX);
  const topY = Math.round(y);
  // Wide finish torii beam
  px(ctx, cx - 54, topY - 4, 108, 6, '#170a0d');
  px(ctx, cx - 52, topY - 2, 104, 4, '#d93829');
  px(ctx, cx - 58, topY - 8, 116, 5, '#170a0d');
  px(ctx, cx - 56, topY - 6, 112, 3, '#ffd43b');
  // Checkered retro finish ribbon
  for (let i = -40; i < 40; i += 8) {
    px(ctx, cx + i, topY + 2, 4, 4, '#fff9e6');
    px(ctx, cx + i + 4, topY + 2, 4, 4, '#181024');
    px(ctx, cx + i, topY + 6, 4, 4, '#181024');
    px(ctx, cx + i + 4, topY + 6, 4, 4, '#fff9e6');
  }
}

/**
 * Draws a gleaming pixel-art gold shuriken/coin pickup on a safe lane.
 */
export function drawGoldCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);
  const spin = Math.floor(time * 7) % 4;

  ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
  ctx.fillRect(cx - 8, cy - 8, 16, 16);

  if (spin === 0 || spin === 2) {
    px(ctx, cx - 2, cy - 7, 4, 14, '#703d0c');
    px(ctx, cx - 7, cy - 2, 14, 4, '#703d0c');
    px(ctx, cx - 1, cy - 6, 2, 12, '#ffd43b');
    px(ctx, cx - 6, cy - 1, 12, 2, '#ffd43b');
    px(ctx, cx - 3, cy - 3, 6, 6, '#f59f00');
    px(ctx, cx - 1, cy - 1, 2, 2, '#fff9db');
  } else {
    px(ctx, cx - 5, cy - 5, 10, 10, '#703d0c');
    px(ctx, cx - 4, cy - 4, 8, 8, '#f59f00');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
    px(ctx, cx - 1, cy - 1, 2, 2, '#fff9db');
  }
}

/**
 * Draws a gleaming retro pixel-art cyan/emerald hourglass (+2.5s time bonus in Kilat Puncak).
 */
export function drawTimeBonusPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 6 + y * 0.04) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  // Soft mint glow
  ctx.fillStyle = 'rgba(94, 234, 212, 0.28)';
  ctx.fillRect(cx - 8, cy - 9, 16, 18);

  // Top & bottom wooden frame caps
  px(ctx, cx - 6, cy - 8, 12, 3, '#120b1c');
  px(ctx, cx - 5, cy - 7, 10, 2, '#ffd43b');
  px(ctx, cx - 6, cy + 5, 12, 3, '#120b1c');
  px(ctx, cx - 5, cy + 5, 10, 2, '#ffd43b');

  // Hourglass glass body
  px(ctx, cx - 5, cy - 5, 10, 4, '#120b1c');
  px(ctx, cx - 4, cy - 5, 8, 3, '#5eead4');
  px(ctx, cx - 3, cy - 2, 6, 4, '#120b1c');
  px(ctx, cx - 2, cy - 2, 4, 4, '#99f6e4');
  px(ctx, cx - 5, cy + 1, 10, 4, '#120b1c');
  px(ctx, cx - 4, cy + 2, 8, 3, '#2dd4bf');

  // Falling sparkle grain
  px(ctx, cx, cy - 1, 1, 3, '#ffffff');
}

/**
 * Draws a crisp retro pixel-art snowflake pickup (Snow Event currency).
 */
export function drawSnowflakePickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 4.5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  // Soft icy glow
  ctx.fillStyle = 'rgba(165, 243, 252, 0.25)';
  ctx.fillRect(cx - 8, cy - 8, 16, 16);

  // Dark contrast outline cross
  px(ctx, cx - 2, cy - 7, 4, 14, '#0c2238');
  px(ctx, cx - 7, cy - 2, 14, 4, '#0c2238');
  px(ctx, cx - 5, cy - 5, 10, 10, '#0c2238');

  // Crystal arms
  px(ctx, cx - 1, cy - 6, 2, 12, '#74c0fc');
  px(ctx, cx - 6, cy - 1, 12, 2, '#74c0fc');
  px(ctx, cx - 4, cy - 4, 2, 2, '#d0ebff');
  px(ctx, cx + 2, cy - 4, 2, 2, '#d0ebff');
  px(ctx, cx - 4, cy + 2, 2, 2, '#d0ebff');
  px(ctx, cx + 2, cy + 2, 2, 2, '#d0ebff');
  px(ctx, cx - 2, cy - 2, 4, 4, '#ffffff');
}

/**
 * Lightweight pixel snowfall overlay capped at 28 simple rects for silky mobile FPS.
 */
export function drawSnowfall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  // Subtle crisp winter frost wash
  ctx.fillStyle = 'rgba(208, 235, 255, 0.06)';
  ctx.fillRect(0, 0, w, h);

  const count = 28;
  for (let i = 0; i < count; i++) {
    const speedY = 18 + (i % 5) * 6;
    const speedX = -6 + (i % 3) * 4;
    const sz = i % 4 === 0 ? 3 : 2;
    const baseX = (i * 53 + 17) % w;
    const baseY = (i * 37 + 11) % h;
    const sway = Math.sin(time * 1.8 + i * 0.9) * 8;
    const fx = ((baseX + time * speedX + sway) % w + w) % w;
    const fy = ((baseY + time * speedY) % h + h) % h;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#d0ebff';
    ctx.fillRect(Math.round(fx), Math.round(fy), sz, sz);
  }
}

/**
 * Lightweight seasonal atmosphere overlay (garlands/bunting + capped particle specks for silky mobile FPS).
 */
export function drawSeasonalAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  theme: SeasonalThemeId,
  customTheme?: CustomThemeBlueprint | null
): void {
  if (theme === 'none') return;
  if (theme === 'snow') {
    drawSnowfall(ctx, w, h, time);
    return;
  }

  if (theme === 'ai_custom' && customTheme) {
    // Top garland / corner accents
    const sway = Math.round(Math.sin(time * 2.2));
    if (customTheme.garland === 'bunting') {
      const step = 18;
      for (let gx = 0; gx < w + step; gx += step) {
        const t = gx / Math.max(1, w);
        const sag = Math.round(Math.sin(t * Math.PI) * 10);
        const cy = 6 + sag;
        px(ctx, gx, cy, step, 1, '#1a1423');
        px(
          ctx,
          gx + 3,
          cy + 1,
          10,
          5,
          gx % (step * 2) === 0 ? customTheme.accentPrimary : customTheme.accentSecondary
        );
        px(ctx, gx + 5, cy + 6, 6, 3, customTheme.sunCore);
      }
    } else if (customTheme.garland === 'hearts') {
      drawMiniHeartPixel(ctx, 18, 12 + sway, customTheme.accentPrimary, '#fff0f6');
      drawMiniHeartPixel(ctx, w - 18, 12 - sway, customTheme.accentPrimary, '#fff0f6');
      drawMiniHeartPixel(ctx, 36, 18 - sway, customTheme.accentSecondary, '#ffffff');
      drawMiniHeartPixel(ctx, w - 36, 18 + sway, customTheme.accentSecondary, '#ffffff');
    } else if (customTheme.garland === 'lanterns') {
      px(ctx, 14, 4, 8, 10, customTheme.accentPrimary);
      px(ctx, 16, 6, 4, 6, customTheme.accentSecondary);
      px(ctx, w - 22, 4, 8, 10, customTheme.accentPrimary);
      px(ctx, w - 20, 6, 4, 6, customTheme.accentSecondary);
    } else if (customTheme.garland === 'petals') {
      px(ctx, 4, 6, 20, 4, '#5e2c3a');
      px(ctx, w - 24, 6, 20, 4, '#5e2c3a');
      px(ctx, 8, 10, 6, 4, customTheme.accentPrimary);
      px(ctx, 18, 8, 5, 4, customTheme.accentSecondary);
      px(ctx, w - 14, 10, 6, 4, customTheme.accentPrimary);
      px(ctx, w - 23, 8, 5, 4, customTheme.accentSecondary);
    } else if (customTheme.garland === 'bubbles') {
      px(ctx, 14, 12 + sway, 6, 6, 'rgba(255,255,255,0.28)');
      px(ctx, 15, 13 + sway, 2, 2, '#e3fafc');
      px(ctx, w - 20, 14 - sway, 7, 7, 'rgba(255,255,255,0.28)');
      px(ctx, w - 19, 15 - sway, 2, 2, '#e3fafc');
    } else if (customTheme.garland === 'stars') {
      px(ctx, 18, 0, 1, 10 + sway, '#ffffff');
      px(ctx, 16, 10 + sway, 5, 5, customTheme.accentSecondary);
      px(ctx, w - 19, 0, 1, 12 - sway, '#ffffff');
      px(ctx, w - 21, 12 - sway, 5, 5, customTheme.accentSecondary);
    }

    // Falling or rising particles
    const pt = customTheme.particle;
    if (pt !== 'none') {
      const count = pt === 'rain' ? 20 : 14;
      for (let i = 0; i < count; i++) {
        const baseX = (i * 67 + 23) % w;
        const baseY = (i * 47 + 17) % h;
        const rising = pt === 'bubbles' || pt === 'embers';
        const speedY = rising ? -(16 + (i % 4) * 5) : pt === 'rain' ? 68 + (i % 3) * 14 : 15 + (i % 4) * 5;
        const speedX = pt === 'rain' ? -12 : -5 + (i % 3) * 4;
        const drift = Math.sin(time * 1.8 + i * 1.1) * (pt === 'rain' ? 0 : 7);
        const fx = Math.round(((baseX + time * speedX + drift) % w + w) % w);
        const fy = Math.round(((baseY + time * speedY) % h + h) % h);

        if (pt === 'hearts') {
          drawMiniHeartPixel(
            ctx,
            fx,
            fy,
            i % 2 === 0 ? customTheme.accentPrimary : customTheme.pickupPrimary,
            '#fff0f6'
          );
        } else if (pt === 'bubbles') {
          const sz = i % 3 === 0 ? 5 : 4;
          ctx.fillStyle = 'rgba(200, 248, 255, 0.25)';
          ctx.fillRect(fx, fy, sz, sz);
          px(ctx, fx, fy, 1, 1, '#ffffff');
        } else if (pt === 'petals') {
          px(ctx, fx, fy, 4, 2, i % 2 === 0 ? customTheme.accentPrimary : '#ffd6e7');
        } else if (pt === 'sparkles') {
          if (Math.sin(time * 5 + i) > -0.2) {
            px(ctx, fx, fy - 1, 1, 3, customTheme.accentSecondary);
            px(ctx, fx - 1, fy, 3, 1, '#ffffff');
          }
        } else if (pt === 'embers') {
          px(ctx, fx, fy, 2, 3, i % 2 === 0 ? customTheme.accentPrimary : customTheme.accentSecondary);
        } else if (pt === 'leaves') {
          px(ctx, fx, fy, 4, 3, i % 2 === 0 ? customTheme.accentPrimary : customTheme.accentSecondary);
        } else if (pt === 'stars') {
          px(ctx, fx, fy, 2, 2, i % 2 === 0 ? '#ffffff' : customTheme.accentSecondary);
        } else if (pt === 'snow') {
          px(ctx, fx, fy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, '#f1f5f9');
        } else if (pt === 'rain') {
          px(ctx, fx, fy, 1, 6, customTheme.accentSecondary);
        }
      }
    }
    return;
  }

  // Top festive decorations (pure pixel rects, zero shadowBlur, ultra light on mobile!)
  if (theme === 'merdeka') {
    // Overhead strung red-and-white bunting flags (umbul-umbul gantung)
    const step = 18;
    const sagBase = 6;
    for (let gx = 0; gx < w + step; gx += step) {
      const t = gx / Math.max(1, w);
      const sag = Math.round(Math.sin(t * Math.PI) * 10);
      const cy = sagBase + sag;
      // Thin dark string
      px(ctx, gx, cy, step, 1, '#1a1423');
      // Red & white fluttering triangle pennant
      const sway = Math.floor(time * 2.5 + gx * 0.05) % 2;
      px(ctx, gx + 3, cy + 1, 10, 4, '#e03131');
      px(ctx, gx + 4, cy + 5, 8, 4, '#f8f9fa');
      px(ctx, gx + 6 + sway, cy + 9, 4, 3, '#e03131');
    }
  } else if (theme === 'angpao') {
    // Corner red Chinese lanterns up high framing the sky
    const flicker = Math.sin(time * 6) > -0.2;
    drawPixelLantern(ctx, 18, 4, 'red', flicker);
    drawPixelLantern(ctx, w - 18, 4, 'red', flicker);
  } else if (theme === 'ketupat') {
    // Top corner ketupat string for festive Lebaran framing
    const sway = Math.round(Math.sin(time * 2.2));
    drawHangingKetupat(ctx, 18, 0, 8, sway);
    drawHangingKetupat(ctx, w - 18, 0, 8, -sway);
  }

  const count = 12;
  for (let i = 0; i < count; i++) {
    const speedY = 14 + (i % 4) * 5;
    const speedX = -5 + (i % 3) * 4;
    const baseX = (i * 67 + 23) % w;
    const baseY = (i * 47 + 17) % h;
    const sway = Math.sin(time * 1.6 + i * 1.1) * 7;
    const fx = Math.round(((baseX + time * speedX + sway) % w + w) % w);
    const fy = Math.round(((baseY + time * speedY) % h + h) % h);

    if (theme === 'ketupat') {
      px(ctx, fx - 1, fy - 2, 3, 5, '#123828');
      px(ctx, fx - 2, fy - 1, 5, 3, '#20c997');
      px(ctx, fx, fy - 1, 1, 3, '#ffd43b');
    } else if (theme === 'angpao') {
      px(ctx, fx - 2, fy - 3, 4, 6, '#e03131');
      px(ctx, fx - 2, fy - 1, 4, 1, '#ffd43b');
    } else if (theme === 'lentera') {
      ctx.fillStyle = 'rgba(255, 212, 59, 0.22)';
      ctx.fillRect(fx - 3, fy - 3, 6, 6);
      px(ctx, fx - 1, fy - 2, 3, 4, '#ff922b');
      px(ctx, fx, fy - 1, 1, 2, '#fff9db');
    } else if (theme === 'merdeka') {
      px(ctx, fx, fy, 3, 2, i % 2 === 0 ? '#e03131' : '#f8f9fa');
    }
  }
}

/**
 * Draws the pickup matching the active seasonal event (Snowflake / Ketupat / Angpao / Lentera / Merdeka / AI Custom).
 */
export function drawSeasonalPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  theme: SeasonalThemeId,
  customTheme?: CustomThemeBlueprint | null
): void {
  if (theme === 'snow' || theme === 'none') {
    drawSnowflakePickup(ctx, x, y, time);
    return;
  }
  const bob = Math.round(Math.sin(time * 4.5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  if (theme === 'ai_custom' && customTheme) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = customTheme.pickupGlow;
    ctx.fillRect(cx - 9, cy - 9, 18, 18);
    ctx.globalAlpha = 1;

    switch (customTheme.pickupShape) {
      case 'heart':
        px(ctx, cx - 6, cy - 5, 5, 5, '#1c0b14');
        px(ctx, cx + 1, cy - 5, 5, 5, '#1c0b14');
        px(ctx, cx - 5, cy - 1, 10, 4, '#1c0b14');
        px(ctx, cx - 3, cy + 3, 6, 3, '#1c0b14');
        px(ctx, cx - 5, cy - 4, 4, 4, customTheme.pickupPrimary);
        px(ctx, cx + 1, cy - 4, 4, 4, customTheme.pickupPrimary);
        px(ctx, cx - 4, cy - 2, 8, 4, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy + 2, 4, 3, customTheme.pickupPrimary);
        px(ctx, cx - 4, cy - 3, 2, 2, customTheme.pickupSecondary);
        return;
      case 'pearl':
        px(ctx, cx - 6, cy - 6, 12, 12, '#0b1e33');
        px(ctx, cx - 5, cy - 5, 10, 10, customTheme.pickupPrimary);
        px(ctx, cx - 3, cy - 4, 6, 6, customTheme.pickupSecondary);
        px(ctx, cx - 2, cy - 3, 2, 2, '#ffffff');
        return;
      case 'shell':
        px(ctx, cx - 7, cy - 4, 14, 9, '#0b1e33');
        px(ctx, cx - 6, cy - 3, 12, 7, customTheme.pickupPrimary);
        px(ctx, cx - 3, cy - 5, 6, 4, customTheme.pickupPrimary);
        px(ctx, cx - 4, cy - 1, 2, 4, customTheme.pickupSecondary);
        px(ctx, cx, cy - 2, 2, 5, customTheme.pickupSecondary);
        px(ctx, cx + 3, cy - 1, 2, 4, customTheme.pickupSecondary);
        return;
      case 'sakura':
        px(ctx, cx - 2, cy - 6, 4, 12, customTheme.pickupPrimary);
        px(ctx, cx - 6, cy - 2, 12, 4, customTheme.pickupPrimary);
        px(ctx, cx - 4, cy - 4, 8, 8, customTheme.pickupSecondary);
        px(ctx, cx - 1, cy - 1, 2, 2, '#ffd43b');
        return;
      case 'crystal':
        px(ctx, cx - 2, cy - 7, 4, 14, '#120b1c');
        px(ctx, cx - 5, cy - 4, 10, 8, '#120b1c');
        px(ctx, cx - 1, cy - 6, 2, 12, customTheme.pickupPrimary);
        px(ctx, cx - 4, cy - 3, 8, 6, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy - 3, 3, 4, customTheme.pickupSecondary);
        px(ctx, cx - 1, cy - 4, 1, 2, '#ffffff');
        return;
      case 'candy':
        px(ctx, cx - 8, cy - 3, 4, 6, customTheme.pickupSecondary);
        px(ctx, cx + 4, cy - 3, 4, 6, customTheme.pickupSecondary);
        px(ctx, cx - 5, cy - 5, 10, 10, '#1c0b10');
        px(ctx, cx - 4, cy - 4, 8, 8, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy - 2, 4, 4, customTheme.pickupSecondary);
        return;
      case 'lantern':
        px(ctx, cx - 3, cy - 7, 6, 2, '#1c0b10');
        px(ctx, cx - 5, cy - 5, 10, 10, '#1c0b10');
        px(ctx, cx - 4, cy - 4, 8, 8, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy - 2, 4, 4, customTheme.pickupSecondary);
        px(ctx, cx - 3, cy + 5, 6, 2, customTheme.accentSecondary);
        return;
      case 'leaf':
        px(ctx, cx - 5, cy - 5, 10, 10, '#120b1c');
        px(ctx, cx - 4, cy - 3, 8, 6, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy - 4, 5, 4, customTheme.pickupSecondary);
        px(ctx, cx, cy - 1, 1, 6, '#3d240e');
        return;
      case 'star':
      case 'orb':
      default:
        px(ctx, cx - 2, cy - 7, 4, 14, '#120b1c');
        px(ctx, cx - 7, cy - 2, 14, 4, '#120b1c');
        px(ctx, cx - 1, cy - 6, 2, 12, customTheme.pickupPrimary);
        px(ctx, cx - 6, cy - 1, 12, 2, customTheme.pickupPrimary);
        px(ctx, cx - 2, cy - 2, 4, 4, customTheme.pickupSecondary);
        return;
    }
  }

  if (theme === 'ketupat') {
    ctx.fillStyle = 'rgba(99, 230, 190, 0.24)';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
    px(ctx, cx - 2, cy - 7, 4, 14, '#0b2e1e');
    px(ctx, cx - 6, cy - 3, 12, 6, '#0b2e1e');
    px(ctx, cx - 1, cy - 6, 2, 12, '#63e6be');
    px(ctx, cx - 5, cy - 2, 10, 4, '#20c997');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
    px(ctx, cx, cy - 1, 1, 2, '#fff9db');
  } else if (theme === 'angpao') {
    ctx.fillStyle = 'rgba(255, 107, 107, 0.24)';
    ctx.fillRect(cx - 8, cy - 9, 16, 18);
    px(ctx, cx - 5, cy - 7, 10, 14, '#1c0b10');
    px(ctx, cx - 4, cy - 6, 8, 12, '#e03131');
    px(ctx, cx - 4, cy - 2, 8, 2, '#ffd43b');
    px(ctx, cx - 1, cy - 3, 2, 4, '#fff9db');
  } else if (theme === 'lentera') {
    ctx.fillStyle = 'rgba(255, 212, 59, 0.26)';
    ctx.fillRect(cx - 8, cy - 9, 16, 18);
    px(ctx, cx - 3, cy - 7, 6, 2, '#1c0b10');
    px(ctx, cx - 5, cy - 5, 10, 10, '#d9480f');
    px(ctx, cx - 4, cy - 4, 8, 8, '#ff922b');
    px(ctx, cx - 2, cy - 2, 4, 4, '#fff9db');
    px(ctx, cx - 3, cy + 5, 6, 2, '#ffd43b');
  } else {
    // Merdeka red/white/gold star
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
    px(ctx, cx - 2, cy - 7, 4, 14, '#1c0b10');
    px(ctx, cx - 7, cy - 2, 14, 4, '#1c0b10');
    px(ctx, cx - 1, cy - 6, 2, 12, '#e03131');
    px(ctx, cx - 6, cy - 1, 12, 2, '#f8f9fa');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
  }
}

/**
 * Draws a crisp glowing cyan-violet Soul Orb pickup used during GM Soul Events.
 */
export function drawSoulPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 5.2 + y * 0.05) * 2.5);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);
  const pulse = 0.2 + 0.08 * Math.sin(time * 7);

  ctx.fillStyle = `rgba(102, 217, 232, ${pulse.toFixed(2)})`;
  ctx.fillRect(cx - 9, cy - 9, 18, 18);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
  ctx.fillRect(cx - 7, cy - 11, 14, 22);

  // Flame tip & dark outline
  px(ctx, cx - 2, cy - 9, 4, 3, '#120b1c');
  px(ctx, cx - 1, cy - 8, 2, 2, '#c084fc');
  px(ctx, cx - 5, cy - 6, 10, 11, '#120b1c');
  px(ctx, cx - 6, cy - 4, 12, 7, '#120b1c');
  // Core spectral body
  px(ctx, cx - 4, cy - 5, 8, 9, '#22b8cf');
  px(ctx, cx - 5, cy - 3, 10, 5, '#66d9e8');
  px(ctx, cx - 3, cy - 4, 6, 5, '#e3fafc');
  // Cute tiny spirit eyes
  px(ctx, cx - 3, cy - 1, 2, 2, '#102a43');
  px(ctx, cx + 1, cy - 1, 2, 2, '#102a43');
  // Floating tail wisps
  const wag = Math.sin(time * 9) > 0 ? 1 : -1;
  px(ctx, cx - 4 + wag, cy + 4, 2, 2, '#c084fc');
  px(ctx, cx + 2 - wag, cy + 4, 2, 2, '#66d9e8');
}

/**
 * Lightweight drifting spirit wisps rendered during active GM Soul Events.
 */
export function drawSoulAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  const count = 14;
  for (let i = 0; i < count; i++) {
    const speedY = 12 + (i % 3) * 5;
    const baseX = (i * 67 + 19) % w;
    const baseY = (i * 53 + 11) % h;
    const sway = Math.sin(time * 1.9 + i * 1.4) * 8;
    const fx = Math.round(((baseX + sway) % w + w) % w);
    const fy = Math.round(((baseY - time * speedY) % h + h) % h);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(102, 217, 232, 0.24)' : 'rgba(192, 132, 252, 0.24)';
    ctx.fillRect(fx - 2, fy - 2, 5, 5);
    px(ctx, fx, fy - 1, 2, 2, i % 2 === 0 ? '#e3fafc' : '#f3d9fa');
  }
}

/**
 * Draws a playful pixel-art callout bubble above a ninja performing an emote.
 */
export function drawEmoteOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  emoteId: EmoteId,
  progress: number,
  time: number
): void {
  const def = getEmoteDef(emoteId);
  const floatY = Math.round(cy - 6 - Math.sin(progress * Math.PI) * 5);
  const x = Math.round(cx);
  const text = def.calloutText;

  ctx.save();
  if (emoteId === 'sweat') {
    // Shocked starburst lines & exclamation mark (no water droplets!)
    const flash = Math.sin(time * 24) > 0;
    const burstColor = flash ? '#ffd43b' : '#ff922b';
    px(ctx, x - 14, floatY + 1, 4, 2, burstColor);
    px(ctx, x - 12, floatY - 3, 3, 2, '#fff9db');
    px(ctx, x + 10, floatY + 1, 4, 2, burstColor);
    px(ctx, x + 9, floatY - 3, 3, 2, '#fff9db');
  } else if (emoteId === 'joget') {
    // Floating musical pixel notes
    const n1y = Math.round(floatY - Math.sin(time * 8) * 3);
    px(ctx, x - 14, n1y, 2, 6, '#ffd43b');
    px(ctx, x - 16, n1y + 4, 3, 2, '#ffd43b');
    px(ctx, x + 12, n1y - 2, 2, 6, '#63e6be');
    px(ctx, x + 10, n1y + 2, 3, 2, '#63e6be');
  } else if (emoteId === 'clap') {
    const burst = Math.sin(time * 22) > 0;
    if (burst) {
      px(ctx, x - 14, floatY + 2, 4, 2, '#ffe066');
      px(ctx, x + 10, floatY + 2, 4, 2, '#ffe066');
    }
  }

  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textWidth = getCachedLabelWidth(ctx, text);
  const bw = Math.ceil(textWidth) + 8;
  const bh = 11;
  const bx = Math.round(x - bw / 2);
  const by = Math.round(floatY - bh / 2);

  ctx.fillStyle = 'rgba(13, 8, 22, 0.92)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = def.accentColor;
  ctx.fillRect(bx, by, bw, 1);
  ctx.fillRect(bx, by + bh - 1, bw, 1);
  ctx.fillRect(bx, by, 1, bh);
  ctx.fillRect(bx + bw - 1, by, 1, bh);
  // Little tail
  ctx.fillRect(x - 1, by + bh, 2, 2);

  ctx.fillStyle = def.accentColor;
  ctx.fillText(text, x, floatY + 0.5);
  ctx.restore();
}

function resolveSkinParts(skinDef: ReturnType<typeof getNinjaSkin>): SkinParts {
  if (skinDef.parts) return skinDef.parts;
  if (skinDef.specialFeature === 'antlers') {
    return { headgear: 'antlers', face: 'santa_beard', scarf: 'cape', aura: 'snow' };
  }
  if (skinDef.specialFeature === 'dragon') {
    return { headgear: 'crown', face: 'glow_eyes', scarf: 'wings', aura: 'fire' };
  }
  if (skinDef.specialFeature === 'celestial') {
    return { headgear: 'crown', face: 'gold_mask', scarf: 'wings', aura: 'moon_purple' };
  }
  return { headgear: 'none', face: 'classic', scarf: 'long', aura: 'none' };
}

function drawSkinAura(
  ctx: CanvasRenderingContext2D,
  aura: SkinAuraId,
  offsetY: number,
  time: number
): void {
  if (aura === 'none') return;
  const pulse = 0.14 + 0.08 * Math.sin(time * 5.2);
  if (aura === 'fire') {
    ctx.fillStyle = `rgba(255, 107, 43, ${pulse.toFixed(2)})`;
    ctx.fillRect(-11, -15 + offsetY, 22, 32);
    const sparkY = -12 + offsetY - Math.round((time * 18) % 8);
    px(ctx, -9, sparkY, 2, 2, '#ffd43b');
    px(ctx, 7, sparkY + 3, 2, 2, '#ff6b6b');
  } else if (aura === 'snow') {
    ctx.fillStyle = `rgba(165, 243, 252, ${pulse.toFixed(2)})`;
    ctx.fillRect(-10, -14 + offsetY, 20, 30);
    const dy = Math.round((time * 12) % 10);
    px(ctx, -10, -12 + dy + offsetY, 2, 2, '#e7f5ff');
    px(ctx, 8, -4 + ((dy + 5) % 10) + offsetY, 2, 2, '#a5d8ff');
  } else if (aura === 'lantern_gold') {
    ctx.fillStyle = `rgba(255, 212, 59, ${pulse.toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    px(ctx, -10, -12 + offsetY + Math.round(Math.sin(time * 4) * 2), 2, 2, '#fff9db');
    px(ctx, 9, -8 + offsetY + Math.round(Math.cos(time * 4) * 2), 2, 2, '#ffd43b');
  } else if (aura === 'moon_purple') {
    ctx.fillStyle = `rgba(177, 151, 252, ${(pulse + 0.04).toFixed(2)})`;
    ctx.fillRect(-12, -17 + offsetY, 24, 35);
    px(ctx, -10, -14 + offsetY, 2, 2, '#ffd43b');
    px(ctx, 8, -11 + offsetY, 2, 2, '#e5dbff');
  } else if (aura === 'merdeka') {
    ctx.fillStyle = `rgba(224, 49, 49, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, -14 + offsetY, 22, 16);
    ctx.fillStyle = `rgba(248, 249, 250, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, 2 + offsetY, 22, 14);
  } else if (aura === 'soul_wisp') {
    ctx.fillStyle = `rgba(102, 217, 232, ${(pulse * 0.9).toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    const wy1 = -10 + offsetY + Math.round(Math.sin(time * 4.5) * 3);
    const wy2 = -4 + offsetY + Math.round(Math.cos(time * 4.2) * 3);
    px(ctx, -12, wy1, 3, 3, '#c084fc');
    px(ctx, -11, wy1 + 1, 1, 1, '#fff');
    px(ctx, 9, wy2, 3, 3, '#66d9e8');
    px(ctx, 10, wy2 + 1, 1, 1, '#e3fafc');
  } else if (aura === 'angel_light') {
    ctx.fillStyle = `rgba(255, 243, 191, ${(pulse + 0.05).toFixed(2)})`;
    ctx.fillRect(-14, -18 + offsetY, 28, 38);
    px(ctx, -11, -14 + offsetY + Math.round(Math.sin(time * 3) * 2), 2, 2, '#ffffff');
    px(ctx, 10, -10 + offsetY + Math.round(Math.cos(time * 3) * 2), 2, 2, '#ffd43b');
  } else if (aura === 'hellfire') {
    ctx.fillStyle = `rgba(224, 49, 49, ${(pulse + 0.05).toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    const fy = -12 + offsetY - Math.round((time * 20) % 9);
    px(ctx, -10, fy, 2, 3, '#ff6b6b');
    px(ctx, 8, fy + 4, 2, 3, '#da77f2');
  } else if (aura === 'midnight_stars') {
    ctx.fillStyle = `rgba(116, 143, 252, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, -15 + offsetY, 22, 32);
    if (Math.sin(time * 6) > 0) px(ctx, -10, -13 + offsetY, 2, 2, '#e5dbff');
    if (Math.cos(time * 5) > 0) px(ctx, 8, -9 + offsetY, 2, 2, '#a5d8ff');
  } else if (aura === 'champagne_glint') {
    // Understated luxury champagne shimmer — quiet, refined, never gaudy
    const soft = 0.06 + 0.04 * Math.sin(time * 3.0);
    ctx.fillStyle = `rgba(230, 201, 142, ${soft.toFixed(2)})`;
    ctx.fillRect(-11, -14 + offsetY, 22, 30);
    const glintPhase = (time * 1.4) % 2;
    if (glintPhase < 0.6) {
      px(ctx, -9, -11 + offsetY, 1, 3, '#f7ebd2');
      px(ctx, -10, -10 + offsetY, 3, 1, '#c9a86a');
    } else if (glintPhase > 1.2 && glintPhase < 1.8) {
      px(ctx, 8, -5 + offsetY, 1, 3, '#f7ebd2');
      px(ctx, 7, -4 + offsetY, 3, 1, '#c9a86a');
    }
  } else if (aura === 'frost_shards') {
    ctx.fillStyle = `rgba(116, 192, 252, ${(pulse + 0.03).toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    const dy = Math.round((time * 16) % 12);
    px(ctx, -11, -13 + dy + offsetY, 2, 3, '#e7f5ff');
    px(ctx, -10, -12 + dy + offsetY, 1, 1, '#74c0fc');
    px(ctx, 9, -6 + ((dy + 6) % 12) + offsetY, 2, 3, '#d0ebff');
    px(ctx, 10, -5 + ((dy + 6) % 12) + offsetY, 1, 1, '#ffffff');
    if (Math.sin(time * 5) > 0) px(ctx, -12, 2 + offsetY, 2, 2, '#a5f3fc');
  } else if (aura === 'sakura') {
    ctx.fillStyle = `rgba(255, 184, 210, ${(pulse * 0.75).toFixed(2)})`;
    ctx.fillRect(-12, -15 + offsetY, 24, 32);
    const py = Math.round((time * 11) % 14);
    const pxOff = Math.round(Math.sin(time * 4) * 2);
    px(ctx, -11 + pxOff, -14 + py + offsetY, 2, 2, '#fcc2d7');
    px(ctx, 8 - pxOff, -8 + ((py + 7) % 14) + offsetY, 2, 2, '#ffdeeb');
  } else if (aura === 'venom_mist') {
    ctx.fillStyle = `rgba(81, 207, 102, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-12, -14 + offsetY, 24, 32);
    const vy = -6 + offsetY - Math.round((time * 15) % 10);
    px(ctx, -11, vy, 2, 2, '#69db7c');
    px(ctx, -10, vy - 2, 1, 1, '#b2f2bb');
    px(ctx, 9, vy + 5, 2, 2, '#40c057');
    px(ctx, 10, vy + 3, 1, 1, '#d3f9d8');
  } else if (aura === 'blood_moon') {
    ctx.fillStyle = `rgba(201, 42, 42, ${(pulse + 0.04).toFixed(2)})`;
    ctx.fillRect(-13, -17 + offsetY, 26, 36);
    // Subtle floating crimson moon disc behind shoulders
    ctx.fillStyle = `rgba(224, 49, 49, ${(0.22 + 0.06 * Math.sin(time * 3)).toFixed(2)})`;
    ctx.fillRect(-9, -15 + offsetY, 18, 12);
    const by = -10 + offsetY - Math.round((time * 14) % 9);
    px(ctx, -11, by, 2, 2, '#ff6b6b');
    px(ctx, 9, by + 4, 2, 2, '#ffa8a8');
  } else if (aura === 'imperial_gold') {
    ctx.fillStyle = `rgba(255, 212, 59, ${(pulse + 0.05).toFixed(2)})`;
    ctx.fillRect(-14, -18 + offsetY, 28, 38);
    ctx.fillStyle = `rgba(255, 243, 191, ${(pulse * 0.7).toFixed(2)})`;
    ctx.fillRect(-10, -14 + offsetY, 20, 30);
    const sy1 = -14 + offsetY + Math.round(Math.sin(time * 4) * 2);
    const sy2 = -6 + offsetY + Math.round(Math.cos(time * 4.5) * 2);
    px(ctx, -12, sy1, 2, 2, '#fff9db');
    px(ctx, -11, sy1 - 1, 1, 4, '#ffd43b');
    px(ctx, 10, sy2, 2, 2, '#ffffff');
    px(ctx, 11, sy2 - 1, 1, 4, '#ffe066');
  } else if (aura === 'love_hearts') {
    const softPink = 0.14 + 0.06 * Math.sin(time * 3.8);
    ctx.fillStyle = `rgba(255, 107, 157, ${softPink.toFixed(2)})`;
    ctx.fillRect(-13, -15 + offsetY, 26, 30);
    ctx.fillRect(-15, -11 + offsetY, 30, 22);
    ctx.fillStyle = `rgba(255, 194, 215, ${(softPink * 0.7).toFixed(2)})`;
    ctx.fillRect(-10, -13 + offsetY, 20, 26);

    const bob1 = Math.round(Math.sin(time * 3.2) * 2);
    const bob2 = Math.round(Math.cos(time * 3.6 + 1) * 2);
    const bob3 = Math.round(Math.sin(time * 2.9 + 2) * 1.5);
    const bob4 = Math.round(Math.cos(time * 3.4 + 2.5) * 1.5);
    const rise1 = Math.round((time * 7) % 6);
    const rise2 = Math.round((time * 6 + 3) % 6);

    drawPixelHeart(ctx, -14, -10 + bob1 - Math.floor(rise1 / 2) + offsetY, '#ff4d6d', '#ffc2d7');
    drawPixelHeart(ctx, 10, -12 + bob2 - Math.floor(rise2 / 2) + offsetY, '#ff6b9d', '#fff0f6');
    drawPixelHeart(ctx, -13, 3 + bob3 + offsetY, '#ff87b2', '#ffe3ec');
    drawPixelHeart(ctx, 11, 2 + bob4 + offsetY, '#ff4d6d', '#ffd4e5');
    // Tiny floating heart specks near crown
    px(ctx, -3, -16 - Math.floor(rise1 / 2) + offsetY, 2, 2, '#ff87b2');
    px(ctx, 3, -15 - Math.floor(rise2 / 2) + offsetY, 2, 2, '#ffc2d7');
  }
}

function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  highlight?: string
): void {
  px(ctx, x, y, 2, 1, color);
  px(ctx, x + 3, y, 2, 1, color);
  px(ctx, x, y + 1, 5, 1, color);
  px(ctx, x, y + 2, 5, 1, color);
  px(ctx, x + 1, y + 3, 3, 1, color);
  px(ctx, x + 2, y + 4, 1, 1, color);
  if (highlight) {
    px(ctx, x + 1, y + 1, 1, 1, highlight);
  }
}

function drawSkinBackStyle(
  ctx: CanvasRenderingContext2D,
  scarfStyle: SkinScarfId,
  scarfA: string,
  scarfB: string,
  offsetY: number,
  outline: string,
  time: number
): void {
  const flutter = Math.sin(time * 7) > 0 ? 1 : 0;
  if (scarfStyle === 'cape') {
    px(ctx, -10, 0 + offsetY, 10, 14, outline);
    px(ctx, -9, 1 + offsetY, 8, 12, scarfA);
    px(ctx, -9, 11 + offsetY, 8, 2, scarfB);
  } else if (scarfStyle === 'wings') {
    const flap = Math.round(Math.sin(time * 8) * 1.5);
    px(ctx, -15, -4 + offsetY + flap, 9, 6, outline);
    px(ctx, -14, -3 + offsetY + flap, 7, 4, scarfA);
    px(ctx, -16, -6 + offsetY + flap, 5, 3, scarfB);
    px(ctx, -12, 2 + offsetY + flap, 6, 4, scarfB);
  } else if (scarfStyle === 'angel_wings') {
    // Wide radiant feathered angel wings on both sides
    const flap = Math.round(Math.sin(time * 5.5) * 1.6);
    // Left wing (main visible side)
    px(ctx, -17, -6 + offsetY + flap, 11, 5, outline);
    px(ctx, -16, -5 + offsetY + flap, 9, 3, '#ffffff');
    px(ctx, -15, -1 + offsetY + flap, 9, 4, outline);
    px(ctx, -14, 0 + offsetY + flap, 7, 2, scarfA);
    px(ctx, -12, 3 + offsetY + flap, 6, 3, scarfB);
    px(ctx, -18, -8 + offsetY + flap, 5, 3, scarfB);
    // Subtle right wing peek for heroic silhouette
    px(ctx, 6, -5 + offsetY + flap, 9, 4, outline);
    px(ctx, 7, -4 + offsetY + flap, 7, 2, '#f8f9fa');
    px(ctx, 8, -1 + offsetY + flap, 6, 3, scarfB);
  } else if (scarfStyle === 'demon_wings') {
    // Jagged bat-like devil wings with glowing rim
    const flap = Math.round(Math.sin(time * 6.5) * 1.5);
    // Left wing
    px(ctx, -18, -8 + offsetY + flap, 11, 3, outline);
    px(ctx, -17, -7 + offsetY + flap, 9, 2, scarfB);
    px(ctx, -16, -5 + offsetY + flap, 10, 6, outline);
    px(ctx, -15, -4 + offsetY + flap, 8, 4, scarfA);
    px(ctx, -18, 0 + offsetY + flap, 4, 3, scarfB);
    px(ctx, -13, 1 + offsetY + flap, 4, 3, scarfA);
    // Right wing peek
    px(ctx, 7, -7 + offsetY + flap, 8, 3, outline);
    px(ctx, 8, -6 + offsetY + flap, 6, 2, scarfB);
    px(ctx, 8, -3 + offsetY + flap, 6, 4, scarfA);
  } else if (scarfStyle === 'soul_cloak') {
    // Tattered flowing spectral cloak
    px(ctx, -11, -1 + offsetY, 11, 15, outline);
    px(ctx, -10, 0 + offsetY, 9, 12, scarfA);
    px(ctx, -10, 11 + offsetY, 3, 3 + flutter, scarfB);
    px(ctx, -6, 12 + offsetY, 3, 2 + (1 - flutter), scarfB);
    px(ctx, -2, 11 + offsetY, 2, 3, scarfB);
  } else if (scarfStyle === 'wide_sash') {
    px(ctx, -10, 1 + offsetY, 4, 12 + flutter, outline);
    px(ctx, -9, 2 + offsetY, 2, 10 + flutter, scarfA);
    px(ctx, -9, 10 + offsetY, 2, 2, scarfB);
  } else if (scarfStyle === 'silk_drape') {
    // Sleek tailored ivory silk scarf with refined champagne-gold hem & twin swallowtails
    px(ctx, -12, 0 + offsetY, 8, 4, outline);
    px(ctx, -11, 1 + offsetY, 6, 2, scarfA);
    px(ctx, -14, 3 + offsetY + flutter, 5, 9, outline);
    px(ctx, -13, 4 + offsetY + flutter, 3, 7, scarfA);
    px(ctx, -13, 10 + offsetY + flutter, 3, 1, scarfB);
    px(ctx, -10, 4 + offsetY + (1 - flutter), 4, 10, outline);
    px(ctx, -9, 5 + offsetY + (1 - flutter), 2, 8, scarfA);
    px(ctx, -9, 12 + offsetY + (1 - flutter), 2, 1, scarfB);
  } else if (scarfStyle === 'fallen_wings') {
    // Contrasting obsidian-black & ivory-white feathered wings (fallen angel silhouette)
    const flap = Math.round(Math.sin(time * 5.8) * 1.6);
    // Left wing: dark obsidian outer, crisp ivory inner tips
    px(ctx, -18, -7 + offsetY + flap, 12, 5, '#09070d');
    px(ctx, -17, -6 + offsetY + flap, 9, 3, scarfA);
    px(ctx, -19, -9 + offsetY + flap, 5, 3, '#d0bfff');
    px(ctx, -16, -2 + offsetY + flap, 10, 4, '#09070d');
    px(ctx, -15, -1 + offsetY + flap, 8, 2, '#2b1942');
    px(ctx, -14, 2 + offsetY + flap, 7, 3, scarfB);
    px(ctx, -12, 4 + offsetY + flap, 5, 2, '#ffd43b');
    // Right wing peek: luminous ivory feather counterpoint
    px(ctx, 6, -6 + offsetY + flap, 10, 4, '#09070d');
    px(ctx, 7, -5 + offsetY + flap, 8, 2, scarfB);
    px(ctx, 8, -2 + offsetY + flap, 6, 3, '#c084fc');
    px(ctx, 10, -8 + offsetY + flap, 4, 2, '#ffd43b');
  } else if (scarfStyle === 'phoenix_wings') {
    // Blazing layered phoenix wings in amber-gold, crimson & white-hot tips
    const flap = Math.round(Math.sin(time * 7.2) * 1.8);
    // Left wing
    px(ctx, -18, -8 + offsetY + flap, 12, 5, outline);
    px(ctx, -17, -7 + offsetY + flap, 10, 3, '#e8590c');
    px(ctx, -19, -10 + offsetY + flap, 6, 3, '#ffd43b');
    px(ctx, -16, -3 + offsetY + flap, 10, 4, outline);
    px(ctx, -15, -2 + offsetY + flap, 8, 2, '#f76707');
    px(ctx, -14, 1 + offsetY + flap, 7, 3, '#ffd43b');
    px(ctx, -11, 3 + offsetY + flap, 5, 2, '#fff9db');
    // Right wing peek
    px(ctx, 6, -7 + offsetY + flap, 10, 4, outline);
    px(ctx, 7, -6 + offsetY + flap, 8, 2, '#ff922b');
    px(ctx, 8, -3 + offsetY + flap, 6, 3, '#ffd43b');
    px(ctx, 10, -9 + offsetY + flap, 4, 2, '#fff9db');
  } else if (scarfStyle === 'short') {
    px(ctx, -10, -2 + offsetY, 4, 5 + flutter, scarfA);
    px(ctx, -11, 2 + offsetY, 3, 2, scarfB);
  }
}

function drawSkinHeadgear(
  ctx: CanvasRenderingContext2D,
  headgear: SkinHeadgearId,
  offsetY: number,
  outline: string,
  flashWhite: boolean
): void {
  if (headgear === 'none' || flashWhite) return;

  if (headgear === 'antlers') {
    px(ctx, -7, -11 + offsetY, 14, 2, '#f8f9fa');
    px(ctx, -5, -13 + offsetY, 10, 2, '#c92a2a');
    px(ctx, -2, -15 + offsetY, 4, 2, '#f8f9fa');
    px(ctx, -9, -18 + offsetY, 4, 8, outline);
    px(ctx, -8, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, -12, -17 + offsetY, 4, 3, outline);
    px(ctx, -11, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, -10, -21 + offsetY, 3, 4, outline);
    px(ctx, -9, -20 + offsetY, 1, 3, '#e8bc8e');
    px(ctx, 5, -18 + offsetY, 4, 8, outline);
    px(ctx, 6, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, 8, -17 + offsetY, 4, 3, outline);
    px(ctx, 8, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, 7, -21 + offsetY, 3, 4, outline);
    px(ctx, 8, -20 + offsetY, 1, 3, '#e8bc8e');
  } else if (headgear === 'peci') {
    // Velvet black peci songkok with subtle gold trim
    px(ctx, -7, -15 + offsetY, 14, 6, outline);
    px(ctx, -6, -14 + offsetY, 12, 5, '#1b1d24');
    px(ctx, -5, -13 + offsetY, 3, 3, '#3c4252');
    px(ctx, -6, -10 + offsetY, 12, 1, '#ffd43b');
  } else if (headgear === 'sorban') {
    // White wrapped turban with gold brooch
    px(ctx, -9, -14 + offsetY, 18, 6, outline);
    px(ctx, -8, -13 + offsetY, 16, 4, '#f8f9fa');
    px(ctx, -6, -16 + offsetY, 12, 3, '#e9ecef');
    px(ctx, -2, -13 + offsetY, 4, 3, '#20c997');
    px(ctx, -1, -12 + offsetY, 2, 1, '#ffd43b');
  } else if (headgear === 'caping') {
    // Wide conical bamboo straw hat
    px(ctx, -13, -11 + offsetY, 26, 3, outline);
    px(ctx, -12, -10 + offsetY, 24, 2, '#d4a359');
    px(ctx, -8, -13 + offsetY, 16, 3, '#e8bc72');
    px(ctx, -4, -15 + offsetY, 8, 2, '#f5d293');
    px(ctx, -2, -16 + offsetY, 4, 1, '#9c6628');
  } else if (headgear === 'crown') {
    px(ctx, -9, -16 + offsetY, 18, 4, outline);
    px(ctx, -8, -15 + offsetY, 16, 2, '#ffd43b');
    px(ctx, -10, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, 7, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, -2, -20 + offsetY, 4, 6, '#fff9db');
    px(ctx, -1, -18 + offsetY, 2, 3, '#ff6b6b');
  } else if (headgear === 'ribbon_id') {
    // Patriotic Indonesian red-white headband ribbon + gold star pin
    px(ctx, -8, -13 + offsetY, 16, 3, outline);
    px(ctx, -7, -12 + offsetY, 14, 1, '#e03131');
    px(ctx, -7, -11 + offsetY, 14, 1, '#f8f9fa');
    px(ctx, -11, -12 + offsetY, 4, 2, '#e03131');
    px(ctx, -11, -10 + offsetY, 4, 2, '#f8f9fa');
    px(ctx, 1, -13 + offsetY, 3, 3, '#ffd43b');
  } else if (headgear === 'santa_hat') {
    px(ctx, -8, -12 + offsetY, 16, 3, '#f8f9fa');
    px(ctx, -6, -15 + offsetY, 11, 3, '#c92a2a');
    px(ctx, -4, -18 + offsetY, 7, 3, '#e03131');
    px(ctx, -8, -19 + offsetY, 4, 3, '#f8f9fa');
  } else if (headgear === 'gold_band') {
    px(ctx, -8, -13 + offsetY, 16, 3, outline);
    px(ctx, -7, -12 + offsetY, 14, 2, '#ffd43b');
    px(ctx, -2, -13 + offsetY, 4, 3, '#fff9db');
  } else if (headgear === 'demon_horns_red') {
    // Fierce curved crimson oni horns with glowing fiery tips
    px(ctx, -9, -15 + offsetY, 4, 6, outline);
    px(ctx, -8, -14 + offsetY, 2, 5, '#c92a2a');
    px(ctx, -11, -19 + offsetY, 4, 5, outline);
    px(ctx, -10, -18 + offsetY, 2, 4, '#ff4d4f');
    px(ctx, -10, -21 + offsetY, 2, 3, '#ffd43b');

    px(ctx, 5, -15 + offsetY, 4, 6, outline);
    px(ctx, 6, -14 + offsetY, 2, 5, '#c92a2a');
    px(ctx, 7, -19 + offsetY, 4, 5, outline);
    px(ctx, 8, -18 + offsetY, 2, 4, '#ff4d4f');
    px(ctx, 8, -21 + offsetY, 2, 3, '#ffd43b');
  } else if (headgear === 'demon_horns_black') {
    // Sharp obsidian devil horns with crimson/violet glowing tips
    px(ctx, -9, -15 + offsetY, 4, 6, '#3b0764');
    px(ctx, -8, -14 + offsetY, 2, 5, '#120b1c');
    px(ctx, -11, -20 + offsetY, 4, 6, '#3b0764');
    px(ctx, -10, -19 + offsetY, 2, 4, '#09070d');
    px(ctx, -11, -22 + offsetY, 2, 2, '#ff4d4f');

    px(ctx, 5, -15 + offsetY, 4, 6, '#3b0764');
    px(ctx, 6, -14 + offsetY, 2, 5, '#120b1c');
    px(ctx, 7, -20 + offsetY, 4, 6, '#3b0764');
    px(ctx, 8, -19 + offsetY, 2, 4, '#09070d');
    px(ctx, 9, -22 + offsetY, 2, 2, '#ff4d4f');
  } else if (headgear === 'angel_halo') {
    // Floating radiant golden halo ring
    px(ctx, -7, -18 + offsetY, 14, 2, '#ffd43b');
    px(ctx, -8, -17 + offsetY, 2, 2, '#fcc419');
    px(ctx, 6, -17 + offsetY, 2, 2, '#fcc419');
    px(ctx, -7, -16 + offsetY, 14, 1, '#fff9db');
    px(ctx, -2, -18 + offsetY, 4, 1, '#ffffff');
  } else if (headgear === 'moon_crescent') {
    // Sleek midnight crescent crest on brow
    px(ctx, -8, -12 + offsetY, 16, 2, '#1c2c66');
    px(ctx, -2, -19 + offsetY, 5, 2, '#a5d8ff');
    px(ctx, -4, -17 + offsetY, 3, 4, '#dbe4ff');
    px(ctx, -2, -14 + offsetY, 5, 2, '#74c0fc');
    px(ctx, 2, -18 + offsetY, 2, 2, '#ffffff');
  } else if (headgear === 'samurai_crest') {
    // Armored kabuto brow plate + brass V-crest
    px(ctx, -9, -13 + offsetY, 18, 4, outline);
    px(ctx, -8, -12 + offsetY, 16, 2, '#495057');
    px(ctx, -1, -15 + offsetY, 3, 4, '#ffd43b');
    px(ctx, -6, -18 + offsetY, 3, 4, '#ffd43b');
    px(ctx, -4, -16 + offsetY, 3, 2, '#ffe066');
    px(ctx, 4, -18 + offsetY, 3, 4, '#ffd43b');
    px(ctx, 2, -16 + offsetY, 3, 2, '#ffe066');
  } else if (headgear === 'kitsune_ears') {
    // Pointed fox ears with warm cream interior
    px(ctx, -8, -17 + offsetY, 5, 6, outline);
    px(ctx, -7, -16 + offsetY, 3, 5, '#f76707');
    px(ctx, -6, -15 + offsetY, 2, 3, '#fff4e6');
    px(ctx, 3, -17 + offsetY, 5, 6, outline);
    px(ctx, 4, -16 + offsetY, 3, 5, '#f76707');
    px(ctx, 4, -15 + offsetY, 2, 3, '#fff4e6');
  } else if (headgear === 'void_crown') {
    // Jagged dark-violet floating sovereign crown
    px(ctx, -9, -16 + offsetY, 18, 3, '#120b1c');
    px(ctx, -8, -15 + offsetY, 16, 1, '#c084fc');
    px(ctx, -9, -20 + offsetY, 3, 5, '#5f3dc4');
    px(ctx, -1, -22 + offsetY, 3, 7, '#7048e8');
    px(ctx, 6, -20 + offsetY, 3, 5, '#5f3dc4');
    px(ctx, 0, -21 + offsetY, 1, 2, '#66d9e8');
  } else if (headgear === 'dragon_horns_gold') {
    // Imperial curved golden dragon horns with emerald brow gem
    px(ctx, -8, -13 + offsetY, 16, 2, '#0ca678');
    px(ctx, -2, -14 + offsetY, 4, 3, '#ffd43b');
    px(ctx, -1, -13 + offsetY, 2, 1, '#63e6be');
    // Left dragon horn
    px(ctx, -9, -15 + offsetY, 4, 6, outline);
    px(ctx, -8, -14 + offsetY, 2, 5, '#d97706');
    px(ctx, -12, -19 + offsetY, 4, 5, outline);
    px(ctx, -11, -18 + offsetY, 2, 4, '#ffd43b');
    px(ctx, -13, -22 + offsetY, 3, 4, '#fff9db');
    // Right dragon horn
    px(ctx, 5, -15 + offsetY, 4, 6, outline);
    px(ctx, 6, -14 + offsetY, 2, 5, '#d97706');
    px(ctx, 8, -19 + offsetY, 4, 5, outline);
    px(ctx, 9, -18 + offsetY, 2, 4, '#ffd43b');
    px(ctx, 10, -22 + offsetY, 3, 4, '#fff9db');
  } else if (headgear === 'crimson_moon') {
    // Dark samurai band crowned with a glowing blood-red crescent moon
    px(ctx, -9, -13 + offsetY, 18, 3, '#0c070a');
    px(ctx, -8, -12 + offsetY, 16, 1, '#e03131');
    px(ctx, -2, -20 + offsetY, 6, 2, '#ff4d4f');
    px(ctx, -4, -18 + offsetY, 3, 5, '#e03131');
    px(ctx, -2, -14 + offsetY, 6, 2, '#c92a2a');
    px(ctx, 2, -19 + offsetY, 2, 2, '#ffc9c9');
  } else if (headgear === 'ice_crown') {
    // Sharp crystalline frost crown
    px(ctx, -9, -14 + offsetY, 18, 3, '#0b2239');
    px(ctx, -8, -13 + offsetY, 16, 2, '#74c0fc');
    px(ctx, -9, -19 + offsetY, 3, 6, '#a5d8ff');
    px(ctx, -5, -17 + offsetY, 2, 4, '#339af0');
    px(ctx, -1, -22 + offsetY, 3, 9, '#e7f5ff');
    px(ctx, 0, -20 + offsetY, 1, 4, '#ffffff');
    px(ctx, 3, -17 + offsetY, 2, 4, '#339af0');
    px(ctx, 6, -19 + offsetY, 3, 6, '#a5d8ff');
  }
}

function drawSkinFaceOverlay(
  ctx: CanvasRenderingContext2D,
  face: SkinFaceId,
  offsetY: number,
  flashWhite: boolean,
  eyeColor: string
): void {
  if (flashWhite || face === 'classic') return;
  if (face === 'kitsune') {
    // White fox mask covering upper-mid face with red markings
    px(ctx, -4, -5 + offsetY, 10, 5, '#f8f9fa');
    px(ctx, -3, -4 + offsetY, 2, 1, '#e03131');
    px(ctx, 3, -4 + offsetY, 2, 1, '#e03131');
    px(ctx, -1, -3 + offsetY, 2, 2, '#1c0b10');
    px(ctx, 3, -3 + offsetY, 2, 2, '#1c0b10');
    px(ctx, 1, -1 + offsetY, 2, 1, '#e03131');
  } else if (face === 'santa_beard') {
    px(ctx, -3, -1 + offsetY, 9, 4, '#f8f9fa');
    px(ctx, -2, 2 + offsetY, 7, 2, '#e9ecef');
  } else if (face === 'glasses') {
    px(ctx, -3, -4 + offsetY, 9, 3, '#120b1c');
    px(ctx, -2, -3 + offsetY, 3, 2, '#74c0fc');
    px(ctx, 2, -3 + offsetY, 3, 2, '#74c0fc');
    px(ctx, -1, -3 + offsetY, 1, 1, '#ffffff');
    px(ctx, 3, -3 + offsetY, 1, 1, '#ffffff');
  } else if (face === 'glow_eyes') {
    px(ctx, -1, -3 + offsetY, 3, 2, eyeColor);
    px(ctx, 3, -3 + offsetY, 3, 2, '#fff9db');
  } else if (face === 'gold_mask') {
    px(ctx, -4, -2 + offsetY, 9, 4, '#d4a359');
    px(ctx, -3, -1 + offsetY, 7, 2, '#ffd43b');
    px(ctx, -1, -1 + offsetY, 1, 2, '#5c3a21');
    px(ctx, 2, -1 + offsetY, 1, 2, '#5c3a21');
  } else if (face === 'viper_mask') {
    // Dark tactical fang mask with toxic neon green vents & glowing eye slits
    px(ctx, -4, -2 + offsetY, 9, 5, '#0b1710');
    px(ctx, -3, -1 + offsetY, 7, 3, '#183626');
    px(ctx, -2, -1 + offsetY, 2, 1, '#69db7c');
    px(ctx, 2, -1 + offsetY, 2, 1, '#69db7c');
    px(ctx, -1, 1 + offsetY, 1, 2, '#d3f9d8');
    px(ctx, 2, 1 + offsetY, 1, 2, '#d3f9d8');
    px(ctx, -1, -4 + offsetY, 3, 2, '#8ce99a');
    px(ctx, 3, -4 + offsetY, 3, 2, '#8ce99a');
  }
}

/**
 * Bespoke retro pixel-art avatar exclusively for the Game Master:
 * neat side-swept black hair, calm unmasked smiling face, crisp white collared shirt,
 * left chest pocket with gold GM pin, signature crimson necktie, dark trousers,
 * polished black shoes, and a subtle crimson-gold studio halo.
 */
function drawGmAvatarSprite(
  ctx: CanvasRenderingContext2D,
  pose: 'idle' | 'cling' | 'leap' | 'ko',
  flashWhite: boolean,
  breath: number,
  time: number,
  emote?: { id: EmoteId; progress: number } | null
): void {
  const outline = flashWhite ? '#ffffff' : '#0b0812';
  const skin = flashWhite ? '#ffffff' : '#f0be96';
  const skinShade = flashWhite ? '#ffffff' : '#d99d73';
  const hair = flashWhite ? '#ffffff' : '#141418';
  const hairHi = flashWhite ? '#ffffff' : '#2f3340';
  const eye = flashWhite ? '#ffffff' : '#160e0e';
  const shirt = flashWhite ? '#ffffff' : '#f8f9fa';
  const shirtShade = flashWhite ? '#ffffff' : '#dce4ef';
  const collar = flashWhite ? '#ffffff' : '#ffffff';
  const tie = flashWhite ? '#ffffff' : '#c92a2a';
  const tieDark = flashWhite ? '#ffffff' : '#8f1a1a';
  const tieHi = flashWhite ? '#ffffff' : '#ff6b6b';
  const belt = flashWhite ? '#ffffff' : '#1e222b';
  const pants = flashWhite ? '#ffffff' : '#1b1f2a';
  const pantsHi = flashWhite ? '#ffffff' : '#2f3647';
  const shoe = flashWhite ? '#ffffff' : '#0d0f14';
  const shoeHi = flashWhite ? '#ffffff' : '#6c757d';
  const gold = flashWhite ? '#ffffff' : '#ffd43b';

  // Soft stepped crimson-gold halo aura (nod to classic red portrait backdrop — no hard rectangle)
  if (!flashWhite) {
    const pulse = 0.14 + 0.05 * Math.sin(time * 4.2);
    ctx.fillStyle = `rgba(201, 42, 42, ${(pulse * 0.65).toFixed(2)})`;
    ctx.fillRect(-10, -14 + breath, 20, 26);
    ctx.fillRect(-12, -10 + breath, 24, 18);
    ctx.fillStyle = `rgba(255, 107, 107, ${(pulse * 0.5).toFixed(2)})`;
    ctx.fillRect(-8, -12 + breath, 16, 22);
    // Gentle floating golden sparkles
    const sy = -13 + breath + Math.round(Math.sin(time * 3.8) * 1.5);
    px(ctx, -11, sy, 2, 2, '#ffe066');
    px(ctx, 10, sy + 5, 2, 2, '#ff8787');
    if (Math.sin(time * 5.5) > 0.2) {
      px(ctx, -9, 2 + breath, 1, 2, '#fff9db');
      px(ctx, 9, -8 + breath, 1, 2, '#ffd43b');
    }
  }

  if (pose === 'idle') {
    // Ears peeking neatly left & right (distinct warm skin tone)
    px(ctx, -8, -8 + breath, 2, 4, outline);
    px(ctx, -7, -7 + breath, 2, 2, skin);
    px(ctx, 6, -8 + breath, 2, 4, outline);
    px(ctx, 5, -7 + breath, 2, 2, skin);

    // Clean head outline
    px(ctx, -6, -13 + breath, 12, 13, outline);
    px(ctx, -6, -10 + breath, 12, 9, outline);

    // Warm face + soft cheek/jawline shading
    px(ctx, -5, -10 + breath, 10, 9, skin);
    px(ctx, -5, -2 + breath, 10, 1, skinShade);
    px(ctx, -5, -10 + breath, 1, 8, skinShade);
    px(ctx, 4, -10 + breath, 1, 8, skinShade);

    // Neat short black side-swept hair (stops cleanly above ears matching photo)
    px(ctx, -6, -14 + breath, 12, 4, hair);
    px(ctx, -5, -15 + breath, 10, 2, hair);
    px(ctx, -2, -16 + breath, 7, 2, hair);
    px(ctx, 1, -15 + breath, 5, 2, hairHi);
    px(ctx, -4, -14 + breath, 4, 1, hairHi);
    // Clean short sideburns ending neatly at ear top
    px(ctx, -6, -11 + breath, 1, 3, hair);
    px(ctx, 5, -11 + breath, 1, 2, hair);
    // Subtle hairline parting notch
    px(ctx, -3, -11 + breath, 2, 1, skin);

    // Eyebrows
    px(ctx, -4, -8 + breath, 3, 1, hair);
    px(ctx, 1, -8 + breath, 3, 1, hair);

    // Calm eyes (or wide startled white eyes during Kaget emote!)
    if (emote?.id === 'sweat' && !flashWhite) {
      px(ctx, -4, -7 + breath, 3, 3, '#ffffff');
      px(ctx, -3, -6 + breath, 1, 2, eye);
      px(ctx, 1, -7 + breath, 3, 3, '#ffffff');
      px(ctx, 2, -6 + breath, 1, 2, eye);
    } else {
      px(ctx, -3, -6 + breath, 2, 2, eye);
      px(ctx, 1, -6 + breath, 2, 2, eye);
      if (!flashWhite) {
        px(ctx, -3, -6 + breath, 1, 1, '#f8f9fa');
        px(ctx, 1, -6 + breath, 1, 1, '#f8f9fa');
      }
    }

    // Nose hint & calm slight smile
    px(ctx, -1, -4 + breath, 1, 1, skinShade);
    px(ctx, -2, -2 + breath, 4, 1, flashWhite ? '#ffffff' : '#9e5a49');

    // Neck
    px(ctx, -2, -1 + breath, 4, 2, skinShade);

    // Crisp white collared dress shirt torso
    px(ctx, -7, 0 + breath, 14, 11, outline);
    px(ctx, -6, 1 + breath, 12, 8, shirt);
    // Tailored cool-gray side creases
    px(ctx, -6, 1 + breath, 2, 7, shirtShade);
    px(ctx, 4, 1 + breath, 2, 7, shirtShade);

    // Crisp folded collar points
    px(ctx, -4, 0 + breath, 3, 2, collar);
    px(ctx, -4, 2 + breath, 2, 1, shirtShade);
    px(ctx, 1, 0 + breath, 3, 2, collar);
    px(ctx, 2, 2 + breath, 2, 1, shirtShade);

    // Left chest pocket + tiny golden GM pin
    px(ctx, 2, 3 + breath, 3, 3, shirtShade);
    px(ctx, 2, 4 + breath, 2, 2, shirt);
    if (!flashWhite) px(ctx, 3, 2 + breath, 1, 1, gold);

    // Signature crimson red necktie (knot + tapered blade to belt)
    px(ctx, -1, 1 + breath, 2, 2, tieDark);
    px(ctx, -1, 1 + breath, 1, 1, tieHi);
    px(ctx, -1, 3 + breath, 2, 5, tie);
    px(ctx, 0, 3 + breath, 1, 4, tieHi);
    px(ctx, -1, 7 + breath, 2, 1, tieDark);

    // Dark leather belt + gold buckle
    px(ctx, -6, 8 + breath, 12, 2, belt);
    px(ctx, -1, 8 + breath, 2, 2, gold);

    // Arms (white long sleeves, animated for wave / clap / joget!)
    const waving = emote?.id === 'wave';
    const clapping = emote?.id === 'clap' && Math.sin(time * 22) > 0;
    const dancing = emote?.id === 'joget';
    const armLeftY = dancing ? (Math.sin(time * 12) > 0 ? -4 : 1) : 1;
    const armRightY = waving
      ? -5 + Math.round(Math.sin(time * 14) * 2)
      : dancing
        ? Math.sin(time * 12) > 0
          ? 1
          : -4
        : 1;

    px(ctx, -9, armLeftY + breath, 3, 8, outline);
    px(ctx, -8, armLeftY + 1 + breath, 2, 5, shirt);
    px(ctx, -8, armLeftY + 1 + breath, 1, 5, shirtShade);
    px(ctx, -8, armLeftY + 6 + breath, 2, 2, skin);

    if (clapping) {
      px(ctx, 0, 2 + breath, 6, 4, outline);
      px(ctx, 2, 3 + breath, 3, 2, skin);
    } else {
      px(ctx, 6, armRightY + breath, 3, 8, outline);
      px(ctx, 6, armRightY + 1 + breath, 2, 5, shirt);
      px(ctx, 7, armRightY + 1 + breath, 1, 5, shirtShade);
      px(ctx, 6, armRightY + 6 + breath, 2, 2, skin);
    }

    // Dark formal trousers & glossy black shoes
    px(ctx, -6, 10, 5, 7, outline);
    px(ctx, -5, 10, 3, 5, pants);
    px(ctx, -5, 10, 1, 4, pantsHi);
    px(ctx, -5, 15, 4, 2, shoe);
    if (!flashWhite) px(ctx, -4, 15, 2, 1, shoeHi);

    px(ctx, 1, 10, 5, 7, outline);
    px(ctx, 2, 10, 3, 5, pants);
    px(ctx, 2, 10, 1, 4, pantsHi);
    px(ctx, 2, 15, 4, 2, shoe);
    if (!flashWhite) px(ctx, 3, 15, 2, 1, shoeHi);
  } else if (pose === 'ko') {
    px(ctx, -8, -12, 16, 22, outline);
    px(ctx, -6, -10, 12, 9, skin);
    px(ctx, -6, -13, 12, 4, hair);
    px(ctx, -2, -15, 6, 2, hair);
    px(ctx, -3, -14, 4, 1, hairHi);
    px(ctx, -4, -8, 3, 1, hair);
    px(ctx, 1, -8, 3, 1, hair);
    px(ctx, -3, -6, 2, 1, eye);
    px(ctx, 2, -6, 2, 1, eye);
    px(ctx, -2, -3, 4, 1, flashWhite ? '#ffffff' : '#9e5a49');
    px(ctx, -7, 0, 14, 8, shirt);
    px(ctx, -1, 1, 2, 6, tie);
    px(ctx, -6, 7, 12, 2, belt);
    px(ctx, -1, 7, 2, 2, gold);
    px(ctx, -9, 8, 5, 5, pants);
    px(ctx, 4, 8, 5, 5, pants);
  } else if (pose === 'leap') {
    px(ctx, -9, -11, 18, 21, outline);
    // Slight trailing crimson tie while leaping!
    px(ctx, -10, 1, 6, 3, tie);
    px(ctx, -8, -9, 14, 10, skin);
    px(ctx, -8, -13, 14, 5, hair);
    px(ctx, -3, -15, 7, 2, hair);
    px(ctx, -2, -14, 4, 1, hairHi);
    px(ctx, -7, -10, 2, 4, hair);
    px(ctx, 0, -7, 4, 1, hair);
    px(ctx, 1, -5, 2, 2, eye);
    px(ctx, 2, -2, 3, 1, flashWhite ? '#ffffff' : '#9e5a49');
    px(ctx, -7, 1, 13, 7, shirt);
    px(ctx, 0, 1, 3, 6, tie);
    px(ctx, -7, 6, 13, 2, belt);
    px(ctx, 0, 6, 2, 2, gold);
    px(ctx, -8, 7, 7, 5, pants);
    px(ctx, 1, 6, 7, 5, pants);
    px(ctx, -8, 11, 4, 2, shoe);
    px(ctx, 4, 10, 4, 2, shoe);
  } else {
    // Clinging / climbing pose facing the tree trunk
    // Trailing red tie edge fluttering slightly behind collar
    const flutter = Math.sin(time * 9) > 0 ? 1 : 0;
    px(ctx, -9, 1 + breath + flutter, 3, 5, tieDark);
    px(ctx, -8, 2 + breath + flutter, 2, 3, tie);

    // Outer silhouette
    px(ctx, -7, -12 + breath, 14, 13, outline);
    px(ctx, -7, 0 + breath, 14, 10, outline);

    // Face & side-swept black hair in profile facing trunk
    px(ctx, -5, -10 + breath, 11, 9, skin);
    px(ctx, -5, -10 + breath, 2, 8, skinShade);
    px(ctx, -7, -13 + breath, 13, 4, hair);
    px(ctx, -5, -15 + breath, 10, 2, hair);
    px(ctx, 0, -16 + breath, 6, 2, hair);
    px(ctx, -3, -14 + breath, 5, 1, hairHi);
    px(ctx, -7, -11 + breath, 3, 4, hair);

    // Focused eyebrow & eyes facing trunk
    px(ctx, 0, -7 + breath, 5, 1, hair);
    px(ctx, 0, -5 + breath, 2, 2, eye);
    px(ctx, 3, -5 + breath, 2, 2, eye);
    px(ctx, 2, -2 + breath, 3, 1, flashWhite ? '#ffffff' : '#9e5a49');

    // White dress shirt, collar, gold GM pin & crimson tie
    px(ctx, -6, 1 + breath, 12, 8, shirt);
    px(ctx, -6, 1 + breath, 3, 7, shirtShade);
    px(ctx, -2, 0 + breath, 5, 2, collar);
    px(ctx, 1, 1 + breath, 2, 6, tie);
    px(ctx, 2, 1 + breath, 1, 5, tieHi);
    if (!flashWhite) px(ctx, -3, 2 + breath, 1, 1, gold);
    px(ctx, -6, 6 + breath, 12, 2, belt);
    px(ctx, 1, 6 + breath, 2, 2, gold);

    // Gripping white shirt sleeve arm reaching onto trunk
    px(ctx, 5, -1 + breath, 7, 4, outline);
    px(ctx, 5, 0 + breath, 5, 2, shirt);
    px(ctx, 9, 0 + breath, 3, 2, skin);

    // Dark formal trousers & glossy black shoes gripping trunk
    px(ctx, -3, 8, 12, 5, outline);
    px(ctx, -1, 9, 9, 3, pants);
    px(ctx, 6, 9, 3, 3, shoe);

    px(ctx, -8, 9, 7, 7, outline);
    px(ctx, -6, 10, 4, 5, pants);
    px(ctx, -4, 14, 4, 2, shoe);
  }
}

/**
 * Bespoke chubby, round, ultra-cute Panda Gemoy sprite with floating love-heart backdrop
 * for all 4 animation poses (idle, cling, leap, ko) and emote compatibility.
 */
function drawPandaGemoySprite(
  ctx: CanvasRenderingContext2D,
  pose: 'idle' | 'cling' | 'leap' | 'ko',
  flashWhite: boolean,
  breath: number,
  time: number,
  emote?: { id: EmoteId; progress: number } | null
): void {
  const outline = flashWhite ? '#ffffff' : '#121218';
  const furBlack = flashWhite ? '#ffffff' : '#191a22';
  const furBlackHi = flashWhite ? '#ffffff' : '#323544';
  const furWhite = flashWhite ? '#ffffff' : '#fbfcfd';
  const furShade = flashWhite ? '#ffffff' : '#e2e6ef';
  const blush = flashWhite ? '#ffffff' : '#ff87b2';
  const earInner = flashWhite ? '#ffffff' : '#3b3e4f';
  const eyeGlint = '#ffffff';
  const nose = flashWhite ? '#ffffff' : '#181820';

  if (!flashWhite) {
    drawSkinAura(ctx, 'love_hearts', breath, time);
  }

  if (pose === 'idle') {
    // Round chubby black ears with soft inner sheen so they stand out on dark backdrops
    px(ctx, -9, -15 + breath, 5, 5, outline);
    px(ctx, -8, -14 + breath, 3, 3, furBlack);
    px(ctx, -7, -14 + breath, 2, 1, furBlackHi);
    px(ctx, -7, -13 + breath, 1, 1, earInner);

    px(ctx, 4, -15 + breath, 5, 5, outline);
    px(ctx, 5, -14 + breath, 3, 3, furBlack);
    px(ctx, 5, -14 + breath, 2, 1, furBlackHi);
    px(ctx, 6, -13 + breath, 1, 1, earInner);

    // Extra plump rounded head silhouette
    px(ctx, -7, -13 + breath, 14, 1, outline);
    px(ctx, -9, -12 + breath, 18, 2, outline);
    px(ctx, -10, -10 + breath, 20, 7, outline);
    px(ctx, -9, -3 + breath, 18, 2, outline);
    px(ctx, -7, -1 + breath, 14, 1, outline);

    // Snowy white chubby face fill
    px(ctx, -7, -12 + breath, 14, 11, furWhite);
    px(ctx, -8, -11 + breath, 16, 9, furWhite);
    px(ctx, -9, -9 + breath, 18, 5, furWhite);
    // Soft jaw/cheek lower rounding shade
    px(ctx, -7, -2 + breath, 14, 1, furShade);
    px(ctx, -8, -3 + breath, 2, 1, furShade);
    px(ctx, 6, -3 + breath, 2, 1, furShade);

    // Adorable panda eye patches & sparkling eyes (or startled eyes on Kaget emote)
    if (emote?.id === 'sweat' && !flashWhite) {
      px(ctx, -7, -9 + breath, 5, 5, furBlack);
      px(ctx, 2, -9 + breath, 5, 5, furBlack);
      px(ctx, -6, -8 + breath, 3, 3, '#ffffff');
      px(ctx, -5, -7 + breath, 1, 2, nose);
      px(ctx, 3, -8 + breath, 3, 3, '#ffffff');
      px(ctx, 4, -7 + breath, 1, 2, nose);
    } else {
      px(ctx, -7, -9 + breath, 5, 4, furBlack);
      px(ctx, -6, -10 + breath, 3, 1, furBlack);
      px(ctx, -5, -8 + breath, 2, 2, '#0a0a0e');
      if (!flashWhite) {
        px(ctx, -5, -8 + breath, 1, 1, eyeGlint);
        px(ctx, -3, -6 + breath, 1, 1, furBlackHi);
      }

      px(ctx, 2, -9 + breath, 5, 4, furBlack);
      px(ctx, 3, -10 + breath, 3, 1, furBlack);
      px(ctx, 3, -8 + breath, 2, 2, '#0a0a0e');
      if (!flashWhite) {
        px(ctx, 3, -8 + breath, 1, 1, eyeGlint);
        px(ctx, 4, -6 + breath, 1, 1, furBlackHi);
      }
    }

    // Sweet rosy pixel cheeks
    if (!flashWhite) {
      px(ctx, -8, -4 + breath, 2, 2, blush);
      px(ctx, 6, -4 + breath, 2, 2, blush);
    }

    // Cute tiny button nose & happy little mouth
    px(ctx, -1, -5 + breath, 2, 2, nose);
    px(ctx, -2, -3 + breath, 1, 1, nose);
    px(ctx, 0, -3 + breath, 1, 1, nose);
    px(ctx, 1, -3 + breath, 1, 1, nose);
    px(ctx, -1, -2 + breath, 2, 1, furShade);

    // Extra round, fat & squishy panda belly!
    px(ctx, -8, -1 + breath, 16, 2, outline);
    px(ctx, -10, 1 + breath, 20, 9, outline);
    px(ctx, -9, 10 + breath, 18, 2, outline);
    px(ctx, -7, 12 + breath, 14, 1, outline);

    // Black shoulder band wrap (classic panda vest)
    px(ctx, -8, 0 + breath, 16, 4, furBlack);
    px(ctx, -9, 1 + breath, 18, 3, furBlack);
    px(ctx, -7, 0 + breath, 6, 1, furBlackHi);
    px(ctx, 1, 0 + breath, 6, 1, furBlackHi);

    // Plump pure-white round tummy
    px(ctx, -7, 3 + breath, 14, 8, furWhite);
    px(ctx, -8, 4 + breath, 16, 6, furWhite);
    px(ctx, -6, 2 + breath, 12, 1, furWhite);
    px(ctx, -5, 10 + breath, 10, 1, furShade);
    px(ctx, -7, 9 + breath, 2, 1, furShade);
    px(ctx, 5, 9 + breath, 2, 1, furShade);
    // Tiny cute belly highlight curve
    if (!flashWhite) {
      px(ctx, -3, 4 + breath, 5, 2, '#ffffff');
    }

    // Stubby adorable black arms (animated for wave / clap / joget!)
    const waving = emote?.id === 'wave';
    const clapping = emote?.id === 'clap' && Math.sin(time * 22) > 0;
    const dancing = emote?.id === 'joget';
    const leftArmY = dancing ? (Math.sin(time * 12) > 0 ? -2 : 2) : 2;
    const rightArmY = waving
      ? -4 + Math.round(Math.sin(time * 14) * 2)
      : dancing
        ? Math.sin(time * 12) > 0
          ? 2
          : -2
        : 2;

    px(ctx, -12, leftArmY + breath, 4, 6, outline);
    px(ctx, -11, leftArmY + 1 + breath, 2, 4, furBlack);
    px(ctx, -11, leftArmY + 1 + breath, 1, 2, furBlackHi);

    if (clapping) {
      px(ctx, -2, 3 + breath, 5, 4, outline);
      px(ctx, -1, 4 + breath, 3, 2, furBlack);
    } else {
      px(ctx, 8, rightArmY + breath, 4, 6, outline);
      px(ctx, 9, rightArmY + 1 + breath, 2, 4, furBlack);
      px(ctx, 10, rightArmY + 1 + breath, 1, 2, furBlackHi);
    }

    // Cute chubby stubby panda feet with tiny white toe sheen
    px(ctx, -8, 11, 6, 5, outline);
    px(ctx, -7, 12, 4, 3, furBlack);
    px(ctx, -6, 12, 2, 1, furBlackHi);
    if (!flashWhite) px(ctx, -6, 14, 2, 1, furShade);

    px(ctx, 2, 11, 6, 5, outline);
    px(ctx, 3, 12, 4, 3, furBlack);
    px(ctx, 4, 12, 2, 1, furBlackHi);
    if (!flashWhite) px(ctx, 4, 14, 2, 1, furShade);
  } else if (pose === 'ko') {
    // Tumbled dizzy round panda!
    px(ctx, -10, -13, 5, 5, outline);
    px(ctx, -9, -12, 3, 3, furBlack);
    px(ctx, 5, -13, 5, 5, outline);
    px(ctx, 6, -12, 3, 3, furBlack);

    px(ctx, -10, -10, 20, 20, outline);
    px(ctx, -8, -8, 16, 9, furWhite);
    // Cute dizzy eye patches
    px(ctx, -6, -6, 4, 4, furBlack);
    px(ctx, 2, -6, 4, 4, furBlack);
    if (!flashWhite) {
      px(ctx, -5, -5, 2, 1, '#ffffff');
      px(ctx, -4, -4, 1, 1, '#ffffff');
      px(ctx, 3, -5, 2, 1, '#ffffff');
      px(ctx, 4, -4, 1, 1, '#ffffff');
      px(ctx, -7, -2, 2, 1, blush);
      px(ctx, 5, -2, 2, 1, blush);
    }
    px(ctx, -1, -2, 2, 1, nose);
    px(ctx, -8, 1, 16, 3, furBlack);
    px(ctx, -8, 4, 16, 5, furWhite);
    px(ctx, -9, 9, 5, 4, furBlack);
    px(ctx, 4, 9, 5, 4, furBlack);
  } else if (pose === 'leap') {
    // Joyful flying puffball panda with tiny round white tail!
    px(ctx, -12, 6, 4, 4, outline);
    px(ctx, -11, 7, 2, 2, furWhite);

    // Rounded ears
    px(ctx, -8, -14, 5, 5, outline);
    px(ctx, -7, -13, 3, 3, furBlack);
    px(ctx, 3, -15, 5, 5, outline);
    px(ctx, 4, -14, 3, 3, furBlack);

    // Round body & head
    px(ctx, -10, -11, 20, 19, outline);
    px(ctx, -8, -9, 16, 8, furWhite);
    px(ctx, 1, -7, 5, 4, furBlack);
    px(ctx, 3, -6, 2, 2, '#0a0a0e');
    if (!flashWhite) {
      px(ctx, 3, -6, 1, 1, eyeGlint);
      px(ctx, 5, -3, 2, 1, blush);
    }
    px(ctx, 5, -4, 2, 1, nose);

    // Round belly with black shoulder wrap
    px(ctx, -8, -1, 16, 3, furBlack);
    px(ctx, -8, 2, 16, 6, furWhite);
    px(ctx, -6, 7, 12, 1, furShade);
    // Outstretched stubby paws
    px(ctx, 7, 1, 4, 4, furBlack);
    px(ctx, -10, 7, 5, 4, furBlack);
    px(ctx, 4, 7, 5, 4, furBlack);
  } else {
    // Clinging / climbing profile hugging tree trunk with cute round white pom tail!
    const bob = breath;
    // Cute round pom-pom tail!
    px(ctx, -11, 7 + bob, 4, 4, outline);
    px(ctx, -10, 8 + bob, 2, 2, furWhite);

    // Rounded black ears
    px(ctx, -7, -15 + bob, 5, 5, outline);
    px(ctx, -6, -14 + bob, 3, 3, furBlack);
    px(ctx, -5, -14 + bob, 2, 1, furBlackHi);
    px(ctx, 1, -15 + bob, 5, 5, outline);
    px(ctx, 2, -14 + bob, 3, 3, furBlack);
    px(ctx, 3, -14 + bob, 2, 1, furBlackHi);

    // Plump rounded head facing trunk
    px(ctx, -8, -12 + bob, 16, 11, outline);
    px(ctx, -7, -11 + bob, 14, 9, furWhite);
    px(ctx, -7, -3 + bob, 14, 1, furShade);

    // Eye patch & happy bright eye facing trunk
    px(ctx, 0, -9 + bob, 5, 4, furBlack);
    px(ctx, 2, -8 + bob, 2, 2, '#0a0a0e');
    if (!flashWhite) {
      px(ctx, 2, -8 + bob, 1, 1, eyeGlint);
      px(ctx, 4, -4 + bob, 2, 2, blush);
    }
    px(ctx, 5, -5 + bob, 2, 1, nose);

    // Extra round plump panda belly clinging to trunk!
    px(ctx, -9, -1 + bob, 18, 11, outline);
    px(ctx, -8, 0 + bob, 16, 3, furBlack);
    px(ctx, -7, 0 + bob, 6, 1, furBlackHi);
    px(ctx, -7, 3 + bob, 14, 6, furWhite);
    px(ctx, -6, 8 + bob, 12, 1, furShade);

    // Cute stubby arm hugging the tree trunk
    px(ctx, 6, 0 + bob, 6, 4, outline);
    px(ctx, 7, 1 + bob, 4, 2, furBlack);
    px(ctx, 7, 1 + bob, 2, 1, furBlackHi);

    // Chubby rounded panda legs gripping trunk
    px(ctx, -4, 9, 10, 5, outline);
    px(ctx, -2, 10, 7, 3, furBlack);
    px(ctx, -1, 10, 3, 1, furBlackHi);
    px(ctx, -8, 10, 6, 6, outline);
    px(ctx, -7, 11, 4, 4, furBlack);
  }
}

function drawPixelRects(
  ctx: CanvasRenderingContext2D,
  ops: PixelRect[] | undefined,
  offsetX = 0,
  offsetY = 0
): void {
  if (!ops || ops.length === 0) return;
  for (let i = 0; i < ops.length; i++) {
    const r = ops[i];
    px(ctx, r.x + offsetX, r.y + offsetY, r.w, r.h, r.c);
  }
}

/**
 * Renders crisp deterministic retro pixel-art textures strictly inside a body rectangle.
 * Enables authentic multi-tone camo blotches, tiger stripes, dragon scales, cyber circuits, etc.
 */
function drawSurfacePattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pattern: SurfacePatternId,
  colors: [string, string, string],
  seed = 0
): void {
  if (pattern === 'none' || w <= 0 || h <= 0) return;
  const [c0, c1, c2] = colors;
  for (let py = 0; py < h; py++) {
    for (let pxIdx = 0; pxIdx < w; pxIdx++) {
      const gx = pxIdx + seed;
      const gy = py + seed * 3;
      const hash = ((gx * 73 + gy * 151 + gx * gy * 17) & 255);
      let paint: string | null = null;

      if (pattern === 'camo') {
        // Multi-tone woodland/desert camouflage blotches (grouped 2x1/2x2 organic blobs)
        const bx = Math.floor((pxIdx + (py % 2)) / 2);
        const by = Math.floor(py / 2);
        const blob = ((bx * 37 + by * 91 + seed * 13) ^ (bx * by * 7)) & 31;
        if (blob < 8) paint = c0;
        else if (blob >= 16 && blob < 22) paint = c1;
        else if (blob >= 26) paint = c2;
      } else if (pattern === 'stripes') {
        const band = (gx + gy) % 5;
        if (band === 0 || band === 1) paint = c0;
        else if (band === 3) paint = c1;
      } else if (pattern === 'spots') {
        if ((gx % 4 === 1 && gy % 4 === 1) || (gx % 4 === 3 && gy % 4 === 3)) paint = c0;
        else if (hash % 19 === 0) paint = c1;
      } else if (pattern === 'armor') {
        if (py === 0 || py === h - 1) paint = c2;
        else if (py % 3 === 0) paint = c0;
        else if (pxIdx === 0 || pxIdx === w - 1) paint = c1;
      } else if (pattern === 'scales') {
        const offset = (py % 2) * 2;
        if ((pxIdx + offset) % 3 === 0 && py % 2 === 0) paint = c0;
        else if ((pxIdx + offset) % 3 === 1 && py % 2 === 1) paint = c1;
      } else if (pattern === 'checkers') {
        const cell = (Math.floor(pxIdx / 2) + Math.floor(py / 2)) % 2;
        paint = cell === 0 ? c0 : c1;
      } else if (pattern === 'circuit') {
        if (py % 3 === 1 && pxIdx % 2 === 0) paint = c0;
        else if (pxIdx % 4 === 2) paint = c1;
        if (hash % 23 === 0) paint = c2;
      } else if (pattern === 'flames') {
        const fromBottom = h - 1 - py;
        const tongue = (pxIdx * 3 + seed) % 4;
        if (fromBottom <= 1) paint = c2;
        else if (fromBottom <= 2 + (tongue % 2)) paint = c1;
        else if (fromBottom <= 4 && tongue === 1) paint = c0;
      } else if (pattern === 'stars') {
        if (hash % 17 === 0) paint = c2;
        else if (hash % 23 === 0) paint = c1;
        else if (hash % 13 === 0) paint = c0;
      } else if (pattern === 'bricks') {
        const rowOffset = (Math.floor(py / 2) % 2) * 2;
        if (py % 2 === 1 || (pxIdx + rowOffset) % 4 === 0) paint = c0;
        else if (hash % 11 === 0) paint = c1;
      }

      if (paint) {
        px(ctx, x + pxIdx, y + py, 1, 1, paint);
      }
    }
  }
}

/**
 * Draws the crisp retro pixel-art ninja with katana, headband, high-contrast rim highlight, and custom skins.
 */
export function drawNinjaSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: Side,
  scaleX: number,
  scaleY: number,
  rotation: number,
  pose: 'idle' | 'cling' | 'leap' | 'ko',
  flashWhite: boolean,
  time: number,
  skinId: NinjaSkinId = 'default',
  emote?: { id: EmoteId; progress: number } | null
): void {
  const skinDef = getNinjaSkin(skinId);
  const p = skinDef.palette;
  const parts = resolveSkinParts(skinDef);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Emote body bounce / dance / laugh / bow motion
  let emoteY = 0;
  let emoteRot = 0;
  let emoteScaleX = 1;
  let emoteScaleY = 1;
  if (emote) {
    if (emote.id === 'joget') {
      emoteY = -Math.abs(Math.sin(time * 12)) * 4;
      emoteRot = Math.sin(time * 12) * 0.16;
      emoteScaleX = 1 + Math.sin(time * 24) * 0.08;
      emoteScaleY = 1 - Math.sin(time * 24) * 0.06;
    } else if (emote.id === 'taunt_laugh') {
      emoteY = Math.sin(time * 26) * 1.8;
      emoteRot = Math.sin(time * 18) * 0.08;
    } else if (emote.id === 'bow') {
      emoteRot = (side === 'right' ? -1 : 1) * Math.sin(emote.progress * Math.PI) * 0.36;
      emoteY = Math.sin(emote.progress * Math.PI) * 2;
    } else if (emote.id === 'sweat') {
      emoteRot = Math.sin(time * 32) * 0.06;
    } else if (emote.id === 'clap') {
      emoteY = -Math.abs(Math.sin(time * 11)) * 2;
    } else if (emote.id === 'wave') {
      emoteRot = Math.sin(time * 9) * 0.05;
    }
  }

  if (rotation + emoteRot !== 0) ctx.rotate(rotation + emoteRot);
  ctx.translate(0, Math.round(emoteY));

  const flipX = side === 'right' ? -1 : 1;
  ctx.scale(flipX * scaleX * emoteScaleX * 1.12, scaleY * emoteScaleY * 1.12);

  const outline = flashWhite ? '#ffffff' : '#0b0812';
  const suitDark = flashWhite ? '#ffffff' : p.suitDark;
  const suitMid = flashWhite ? '#ffffff' : p.suitMid;
  const suitRim = flashWhite ? '#ffffff' : p.suitRim;
  const skin = flashWhite ? '#ffffff' : p.skin;
  const eye = flashWhite ? '#ffffff' : p.eye;
  const band = flashWhite ? '#ffffff' : p.band;
  const bandLight = flashWhite ? '#ffffff' : p.bandLight;
  const belt = flashWhite ? '#ffffff' : p.belt;
  const steel = flashWhite ? '#ffffff' : p.steel;
  const trim = flashWhite ? '#ffffff' : p.trim;
  const boots = flashWhite ? '#ffffff' : p.boots;

  const breath =
    pose === 'cling'
      ? Math.sin(time * 6) > 0.4
        ? -1
        : 0
      : pose === 'idle'
        ? Math.sin(time * 3.5) > 0.4
          ? -1
          : 0
        : 0;

  if (skinDef.specialFeature === 'gm_avatar') {
    drawGmAvatarSprite(ctx, pose, flashWhite, breath, time, emote);
    ctx.restore();
    return;
  }

  if (skinDef.specialFeature === 'panda_gemoy') {
    drawPandaGemoySprite(ctx, pose, flashWhite, breath, time, emote);
    ctx.restore();
    return;
  }

  const pa = skinDef.pixelArt;
  const activeAura = pa ? pa.aura : parts.aura;
  const showHeadband = !pa?.hideHeadband;
  const showKatana = !pa?.hideKatana;

  if (!flashWhite) {
    drawSkinAura(ctx, activeAura, breath, time);
    if (!pa || pa.useScarf) {
      drawSkinBackStyle(ctx, parts.scarf, p.scarfA, p.scarfB, breath, outline, time);
    }
  }

  if (pose === 'idle') {
    // Upright heroic lobby stance (feet planted straight on ground, NOT gripping trunk)
    if (showKatana) {
      px(ctx, -10, -15 + breath, 4, 3, trim);
      px(ctx, -9, -12 + breath, 3, 6, steel);
      px(ctx, -7, -6 + breath, 3, 5, steel);
    }
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.backOps, 0, breath);
    }

    // Outer head & torso silhouette
    px(ctx, -8, -12 + breath, 16, 13, outline);
    px(ctx, -7, 0 + breath, 14, 11, outline);

    // Head hood & crisp rim light (+ bespoke surface pattern)
    px(ctx, -6, -10 + breath, 12, 9, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -6, -10 + breath, 12, 9, pa.pattern, pa.patternColors, 1);
    }
    px(ctx, -6, -10 + breath, 2, 8, suitRim);

    // Headband (optional for helmets/hats/custom heads)
    if (showHeadband) {
      px(ctx, -7, -7 + breath, 14, 3, band);
      px(ctx, -6, -7 + breath, 7, 1, bandLight);
    }

    // Calm focused shinobi eyes — or wide startled white eyes during Kaget emote!
    px(ctx, -3, -4 + breath, 8, 3, skin);
    if (emote?.id === 'sweat' && !flashWhite) {
      px(ctx, -2, -5 + breath, 3, 4, '#ffffff');
      px(ctx, -1, -4 + breath, 1, 2, '#120a14');
      px(ctx, 2, -5 + breath, 3, 4, '#ffffff');
      px(ctx, 3, -4 + breath, 1, 2, '#120a14');
    } else {
      px(ctx, -1, -3 + breath, 2, 2, eye);
      px(ctx, 2, -3 + breath, 2, 2, eye);
    }

    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.faceOps, 0, breath);
      drawPixelRects(ctx, pa.headOps, 0, breath);
    } else {
      drawSkinFaceOverlay(ctx, parts.face, breath, flashWhite, p.eye);
      drawSkinHeadgear(ctx, parts.headgear, breath, outline, flashWhite);
    }

    // Upright torso & sash belt (+ bespoke surface pattern)
    px(ctx, -5, 1 + breath, 10, 9, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -5, 1 + breath, 10, 9, pa.pattern, pa.patternColors, 3);
    }
    px(ctx, -5, 1 + breath, 1, 8, suitRim);
    px(ctx, -5, 6 + breath, 10, 2, belt);
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.torsoOps, 0, breath);
    } else if ((skinDef.id === 'natal2026' || parts.headgear === 'santa_hat') && !flashWhite) {
      px(ctx, -1, 6 + breath, 2, 2, '#ffd43b');
      px(ctx, -5, 1 + breath, 10, 2, '#f8f9fa');
    }

    // Arms (raised when waving/clapping/dancing!)
    const waving = emote?.id === 'wave';
    const clapping = emote?.id === 'clap' && Math.sin(time * 22) > 0;
    const dancing = emote?.id === 'joget';
    const armLeftY = dancing ? (Math.sin(time * 12) > 0 ? -4 : 1) : 1;
    const armRightY = waving ? -5 + Math.round(Math.sin(time * 14) * 2) : dancing ? (Math.sin(time * 12) > 0 ? 1 : -4) : 1;

    px(ctx, -8, armLeftY + breath, 3, 8, outline);
    px(ctx, -7, armLeftY + 1 + breath, 2, 5, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -7, armLeftY + 1 + breath, 2, 5, pa.pattern, pa.patternColors, 5);
    }
    px(ctx, -7, armLeftY + 6 + breath, 2, 2, skin);

    if (clapping) {
      px(ctx, 0, 2 + breath, 6, 4, outline);
      px(ctx, 2, 3 + breath, 3, 2, skin);
    } else {
      px(ctx, 5, armRightY + breath, 3, 8, outline);
      px(ctx, 5, armRightY + 1 + breath, 2, 5, suitMid);
      if (pa && !flashWhite) {
        drawSurfacePattern(ctx, 5, armRightY + 1 + breath, 2, 5, pa.pattern, pa.patternColors, 7);
      }
      px(ctx, 5, armRightY + 6 + breath, 2, 2, skin);
    }

    // Both legs standing straight and planted firmly on the grass
    px(ctx, -6, 10, 5, 7, outline);
    px(ctx, -5, 10, 3, 5, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -5, 10, 3, 5, pa.pattern, pa.patternColors, 9);
    }
    px(ctx, -5, 15, 4, 2, boots);

    px(ctx, 1, 10, 5, 7, outline);
    px(ctx, 2, 10, 3, 5, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, 2, 10, 3, 5, pa.pattern, pa.patternColors, 11);
    }
    px(ctx, 2, 15, 4, 2, boots);

    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.legOps, 0, 0);
    }
  } else if (pose === 'ko') {
    if (pa && !flashWhite) drawPixelRects(ctx, pa.backOps, 0, 0);
    px(ctx, -9, -12, 18, 22, outline);
    px(ctx, -7, -10, 14, 10, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -7, -10, 14, 10, pa.pattern, pa.patternColors, 1);
    }
    if (showHeadband) px(ctx, -6, -6, 12, 4, band);
    px(ctx, -4, -5, 8, 3, skin);
    px(ctx, -2, -4, 1, 1, eye);
    px(ctx, 1, -4, 1, 1, eye);
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.faceOps, 0, 0);
      drawPixelRects(ctx, pa.headOps, 0, 0);
    } else {
      drawSkinFaceOverlay(ctx, parts.face, 0, flashWhite, p.eye);
      drawSkinHeadgear(ctx, parts.headgear, 0, outline, flashWhite);
    }
    px(ctx, -7, 0, 14, 8, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -7, 0, 14, 8, pa.pattern, pa.patternColors, 3);
    }
    px(ctx, -5, 2, 10, 2, belt);
    if (pa && !flashWhite) drawPixelRects(ctx, pa.torsoOps, 0, 0);
    px(ctx, -9, 7, 5, 5, suitDark);
    px(ctx, 4, 7, 5, 5, suitDark);
  } else if (pose === 'leap') {
    if (pa && !flashWhite) drawPixelRects(ctx, pa.backOps, -1, 1);
    px(ctx, -10, -11, 20, 21, outline);
    px(ctx, -8, -9, 15, 11, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -8, -9, 15, 11, pa.pattern, pa.patternColors, 1);
    }
    if (showHeadband) px(ctx, -7, -5, 13, 3, band);
    px(ctx, -4, -4, 9, 3, skin);
    px(ctx, 1, -3, 2, 2, eye);
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.faceOps, 0, 1);
      drawPixelRects(ctx, pa.headOps, 0, 1);
    } else {
      drawSkinFaceOverlay(ctx, parts.face, 1, flashWhite, p.eye);
      drawSkinHeadgear(ctx, parts.headgear, 1, outline, flashWhite);
    }
    px(ctx, -8, 1, 14, 7, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -8, 1, 14, 7, pa.pattern, pa.patternColors, 3);
    }
    px(ctx, -6, 2, 12, 2, suitRim);
    if (pa && !flashWhite) drawPixelRects(ctx, pa.torsoOps, 0, 0);
    if (showKatana) {
      px(ctx, -13, -13, 4, 4, steel);
      px(ctx, -10, -10, 4, 4, steel);
    }
    px(ctx, -9, 6, 7, 5, suitDark);
    px(ctx, 1, 5, 7, 5, suitDark);
  } else {
    // Katana hilt diagonal on back (or bespoke AI backOps: rifle, backpack, wings, jetpack, etc.)
    if (showKatana) {
      px(ctx, -11, -15 + breath, 4, 3, trim);
      px(ctx, -10, -12 + breath, 3, 5, steel);
      px(ctx, -8, -7 + breath, 3, 4, steel);
    }
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.backOps, -1, breath);
    }

    // Outer silhouette
    px(ctx, -8, -12 + breath, 16, 13, outline);
    px(ctx, -7, 0 + breath, 14, 10, outline);

    // Head hood & crisp rim light (+ bespoke surface pattern)
    px(ctx, -6, -10 + breath, 12, 9, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -6, -10 + breath, 12, 9, pa.pattern, pa.patternColors, 1);
    }
    px(ctx, -6, -10 + breath, 2, 8, suitRim);

    // Headband (optional for helmets/hats/custom heads)
    if (showHeadband) {
      px(ctx, -7, -7 + breath, 14, 3, band);
      px(ctx, -6, -7 + breath, 7, 1, bandLight);
    }

    // Focused shinobi eyes facing trunk
    px(ctx, -2, -4 + breath, 8, 3, skin);
    px(ctx, 2, -3 + breath, 2, 2, eye);
    px(ctx, -1, -3 + breath, 2, 2, eye);

    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.faceOps, 0, breath);
      drawPixelRects(ctx, pa.headOps, 0, breath);
    } else {
      drawSkinFaceOverlay(ctx, parts.face, breath, flashWhite, p.eye);
      drawSkinHeadgear(ctx, parts.headgear, breath, outline, flashWhite);
    }

    // Torso & belt (+ bespoke surface pattern)
    px(ctx, -6, 1 + breath, 12, 8, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -6, 1 + breath, 12, 8, pa.pattern, pa.patternColors, 3);
    }
    px(ctx, -6, 1 + breath, 2, 7, suitRim);
    px(ctx, -6, 5 + breath, 12, 2, belt);
    if (pa && !flashWhite) {
      drawPixelRects(ctx, pa.torsoOps, 0, breath);
    } else if ((skinDef.id === 'natal2026' || parts.headgear === 'santa_hat') && !flashWhite) {
      px(ctx, -1, 5 + breath, 2, 2, '#ffd43b');
      px(ctx, -6, 1 + breath, 12, 2, '#f8f9fa');
    }

    // Gripping arms LOCKED onto trunk bark (always intact so hands never float!)
    px(ctx, 5, -1 + breath, 7, 4, outline);
    px(ctx, 5, 0 + breath, 6, 2, suitMid);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, 5, 0 + breath, 4, 2, pa.pattern, pa.patternColors, 5);
    }
    px(ctx, 9, 0 + breath, 3, 2, skin);

    // Tucked gripping legs LOCKED onto trunk bark (always intact so feet never float!)
    px(ctx, -3, 8, 12, 5, outline);
    px(ctx, -1, 9, 9, 3, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -1, 9, 7, 3, pa.pattern, pa.patternColors, 9);
    }
    px(ctx, 6, 9, 3, 3, boots);

    px(ctx, -8, 9, 7, 7, outline);
    px(ctx, -6, 10, 4, 5, suitDark);
    if (pa && !flashWhite) {
      drawSurfacePattern(ctx, -6, 10, 4, 5, pa.pattern, pa.patternColors, 11);
    }
    px(ctx, -4, 14, 4, 2, boots);
  }

  ctx.restore();
}

/**
 * Draws the layered parallax retro sky, moon/sun, drifting clouds, distant mountain/pagoda, and organic bamboo forest.
 */
export function drawRetroBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scrollPx: number,
  time: number,
  palette: BiomePalette,
  biome: BiomeId,
  moonOffsetY = 0
): void {
  // Stepped 16-bit sky gradient bands (cached per palette to avoid 600+/sec allocations on mobile)
  const bands = 10;
  const bandColors = getCachedSkyBands(palette.skyTop, palette.skyMid, palette.skyBottom, bands);
  for (let i = 0; i < bands; i++) {
    const bandY = Math.floor((h / bands) * i);
    const bandH = Math.ceil(h / bands) + 1;
    px(ctx, 0, bandY, w, bandH, bandColors[i]);
  }

  // Crisp twinkling stars
  const starCount = biome === 'dusk' ? 16 : 36;
  for (let i = 0; i < starCount; i++) {
    const sx = ((i * 73 + 19) % Math.max(10, w - 10)) + 5;
    const sy = ((i * 41 + 11) % Math.max(10, Math.floor(h * 0.46))) + 8;
    const twinkle = Math.sin(time * 2.5 + i * 1.9);
    if (twinkle > -0.2) {
      const size = twinkle > 0.72 ? 2 : 1;
      px(ctx, sx, sy, size, size, palette.star);
    }
  }

  // Fast crisp harvest moon / blood moon (using smooth rounded arcs for software speed!)
  const moonX = Math.round(w * 0.5);
  const moonY = Math.round(h * 0.36 + moonOffsetY);
  const moonR = biome === 'crimson' ? 38 : 34;

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR + 15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 224, 150, 0.08)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR + 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 224, 150, 0.14)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fillStyle = palette.sunRim;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR - 3, 0, Math.PI * 2);
  ctx.fillStyle = palette.sunCore;
  ctx.fill();

  if (biome === 'moonlit') {
    px(ctx, moonX - 11, moonY - 8, 8, 5, '#cbe4d5');
    px(ctx, moonX + 6, moonY + 4, 10, 6, '#cbe4d5');
    px(ctx, moonX - 4, moonY + 12, 6, 4, '#cbe4d5');
  }

  // Drifting flat retro clouds
  for (let i = 0; i < 4; i++) {
    const speed = 4 + i * 1.5;
    const cw = 48 + (i % 2) * 24;
    const cx = ((i * 120 + time * speed) % (w + cw + 40)) - cw;
    const cy = Math.round(h * (0.16 + (i % 3) * 0.12));
    px(ctx, cx, cy, cw, 5, palette.cloud);
    px(ctx, cx + 8, cy - 3, cw - 18, 4, palette.cloud);
    px(ctx, cx + 14, cy + 5, cw - 24, 2, palette.skyMid);
  }

  // Gentle vertical parallax on distant mountain & pagoda
  const mtShift = Math.min(34, Math.floor(scrollPx * 0.015));
  const horizonY = Math.round(h * 0.72 + mtShift);

  ctx.fillStyle = palette.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizonY + 10);
  ctx.lineTo(w * 0.16, horizonY - 22);
  ctx.lineTo(w * 0.28, horizonY - 58);
  ctx.lineTo(w * 0.36, horizonY - 58);
  ctx.lineTo(w * 0.52, horizonY - 6);
  ctx.lineTo(w * 0.72, horizonY - 36);
  ctx.lineTo(w * 0.88, horizonY - 12);
  ctx.lineTo(w, horizonY - 28);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Distant pagoda silhouette on right ridge
  drawPagodaSilhouette(ctx, Math.round(w * 0.76), horizonY - 28, palette.mountainNear);

  // Near rolling hills
  ctx.fillStyle = palette.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizonY + 26);
  ctx.lineTo(w * 0.22, horizonY + 10);
  ctx.lineTo(w * 0.48, horizonY + 32);
  ctx.lineTo(w * 0.78, horizonY + 14);
  ctx.lineTo(w, horizonY + 28);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Organic parallax bamboo forest stalks (no symmetric ladder look!)
  const bambooScroll = scrollPx * 0.26;
  const stalksFar = [
    { x: 0.07, w: 6, off: 0 },
    { x: 0.15, w: 5, off: 21 },
    { x: 0.24, w: 7, off: 12 },
    { x: 0.78, w: 6, off: 30 },
    { x: 0.86, w: 5, off: 8 },
    { x: 0.94, w: 7, off: 18 },
  ];
  for (const s of stalksFar) {
    const bx = Math.round(w * s.x);
    px(ctx, bx, 0, s.w, h, palette.bambooFar);
    const nodeOffset = (Math.floor(bambooScroll) + s.off) % 52;
    for (let ny = nodeOffset - 52; ny < h; ny += 52) {
      px(ctx, bx - 1, ny, s.w + 2, 2, palette.mountainNear);
    }
  }

  const bambooNearScroll = scrollPx * 0.5;
  const stalksNear = [
    { x: 0.025, w: 11, dir: 1, off: 10 },
    { x: 0.11, w: 8, dir: -1, off: 36 },
    { x: 0.90, w: 9, dir: 1, off: 22 },
    { x: 0.97, w: 12, dir: -1, off: 44 },
  ];
  for (const s of stalksNear) {
    const bx = Math.round(w * s.x);
    px(ctx, bx, 0, s.w, h, palette.bambooNear);
    px(ctx, bx + 1, 0, 2, h, palette.bambooFar); // subtle rim
    const nodeOffset = (Math.floor(bambooNearScroll) + s.off) % 68;
    for (let ny = nodeOffset - 68; ny < h; ny += 68) {
      px(ctx, bx - 1, ny, s.w + 2, 2, palette.skyTop);
      // Graceful diagonal bamboo leaf sprig on alternate nodes
      if ((Math.abs(ny + s.off) % 136) < 68) {
        const lx = s.dir === 1 ? bx + s.w : bx - 9;
        px(ctx, lx, ny - 4, 8, 2, palette.bambooNear);
        px(ctx, lx + s.dir * 3, ny - 2, 9, 2, palette.bambooNear);
        px(ctx, lx + s.dir * 6, ny, 7, 2, palette.bambooNear);
      }
    }
  }

  const fogBand = Math.round(h * 0.22);
  ctx.fillStyle = palette.fog;
  ctx.fillRect(0, h - fogBand, w, fogBand);
}

function drawPagodaSilhouette(ctx: CanvasRenderingContext2D, cx: number, baseY: number, color: string): void {
  px(ctx, cx - 10, baseY - 12, 20, 14, color);
  px(ctx, cx - 16, baseY - 14, 32, 3, color);
  px(ctx, cx - 12, baseY - 16, 24, 2, color);

  px(ctx, cx - 8, baseY - 24, 16, 8, color);
  px(ctx, cx - 13, baseY - 26, 26, 3, color);
  px(ctx, cx - 10, baseY - 28, 20, 2, color);

  px(ctx, cx - 6, baseY - 34, 12, 6, color);
  px(ctx, cx - 10, baseY - 36, 20, 3, color);
  px(ctx, cx - 1, baseY - 45, 2, 10, color);
}

const skyBandCache = new Map<string, string[]>();
const labelWidthCache = new Map<string, number>();

function getCachedSkyBands(
  skyTop: string,
  skyMid: string,
  skyBottom: string,
  bands: number
): string[] {
  const key = `${skyTop}|${skyMid}|${skyBottom}|${bands}`;
  const existing = skyBandCache.get(key);
  if (existing) return existing;
  const list: string[] = [];
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    list.push(
      t < 0.5
        ? lerpHex(skyTop, skyMid, t * 2)
        : lerpHex(skyMid, skyBottom, (t - 0.5) * 2)
    );
  }
  if (skyBandCache.size > 32) skyBandCache.clear();
  skyBandCache.set(key, list);
  return list;
}

function getCachedLabelWidth(ctx: CanvasRenderingContext2D, text: string): number {
  const cached = labelWidthCache.get(text);
  if (cached !== undefined) return cached;
  const w = ctx.measureText(text).width;
  if (labelWidthCache.size > 160) labelWidthCache.clear();
  labelWidthCache.set(text, w);
  return w;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

/**
 * Draws a crisp retro nameplate above a ninja's head during online play.
 */
export function drawNicknameTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  name: string,
  accentColor = '#ffd43b'
): void {
  const clean = name.trim().slice(0, 14);
  if (!clean) return;

  ctx.save();
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const padX = 3;
  const boxW = Math.ceil(getCachedLabelWidth(ctx, clean)) + padX * 2;
  const boxH = 10;
  const bx = Math.round(cx - boxW / 2);
  const by = Math.round(cy - boxH / 2);

  ctx.fillStyle = 'rgba(13, 8, 22, 0.84)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.fillStyle = accentColor;
  ctx.fillRect(bx, by + boxH - 1, boxW, 1);

  ctx.fillStyle = '#0d0814';
  ctx.fillText(clean, Math.round(cx + 1), Math.round(cy + 0.5));
  ctx.fillStyle = accentColor;
  ctx.fillText(clean, Math.round(cx), Math.round(cy));
  ctx.restore();
}
