import React from 'react';
import {
  GUILD_EMBLEM_COLORS,
  GUILD_EMBLEM_ICONS,
  GuildEmblemColorId,
  GuildEmblemIconId,
  buildGuildEmblemDataUrl,
} from '../game/guildEmblems';

interface GuildEmblemPickerProps {
  iconId: GuildEmblemIconId;
  colorId: GuildEmblemColorId;
  onChangeIcon: (iconId: GuildEmblemIconId) => void;
  onChangeColor: (colorId: GuildEmblemColorId) => void;
  previewLabel?: string;
}

export const GuildEmblemPicker: React.FC<GuildEmblemPickerProps> = ({
  iconId,
  colorId,
  onChangeIcon,
  onChangeColor,
  previewLabel = 'Logo Guild',
}) => {
  const previewUrl = buildGuildEmblemDataUrl(iconId, colorId);
  const activeIcon = GUILD_EMBLEM_ICONS.find((i) => i.id === iconId);
  const activeColor = GUILD_EMBLEM_COLORS.find((c) => c.id === colorId);

  return (
    <div className="space-y-2.5 bg-black/45 border border-white/15 rounded-lg p-2.5">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-lg border border-amber-300/60 overflow-hidden bg-black/60 shrink-0">
          <img
            src={previewUrl}
            alt={previewLabel}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="font-pixel text-[8px] text-amber-200 tracking-wider uppercase">
            {previewLabel}
          </div>
          <div className="text-[11px] text-white/75 mt-0.5 truncate">
            {activeIcon?.label ?? iconId} · {activeColor?.label ?? colorId}
          </div>
        </div>
      </div>

      <div>
        <div className="font-pixel text-[6.5px] text-white/55 tracking-wider uppercase mb-1.5">
          Pilih Ikon
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {GUILD_EMBLEM_ICONS.map((icon) => {
            const selected = icon.id === iconId;
            return (
              <button
                key={icon.id}
                type="button"
                onClick={() => onChangeIcon(icon.id)}
                title={icon.label}
                className={`flex flex-col items-center justify-center gap-1 p-1 rounded border transition cursor-pointer ${
                  selected
                    ? 'border-amber-300 bg-amber-400/20'
                    : 'border-white/15 bg-black/40 hover:border-white/35'
                }`}
              >
                <img
                  src={buildGuildEmblemDataUrl(icon.id, colorId)}
                  alt={icon.label}
                  className="w-7 h-7 rounded"
                />
                <span className="text-[9px] leading-none text-white/80 truncate max-w-full">
                  {icon.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="font-pixel text-[6.5px] text-white/55 tracking-wider uppercase mb-1.5">
          Pilih Warna
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GUILD_EMBLEM_COLORS.map((color) => {
            const selected = color.id === colorId;
            return (
              <button
                key={color.id}
                type="button"
                onClick={() => onChangeColor(color.id)}
                title={color.label}
                aria-label={`Warna ${color.label}`}
                className={`w-6 h-6 rounded border-2 transition cursor-pointer ${
                  selected
                    ? 'border-white scale-110'
                    : 'border-white/25 hover:border-white/70'
                }`}
                style={{ backgroundColor: color.accent }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
