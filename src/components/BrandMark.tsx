import React from 'react';
import { ChikhaEmblemIcon } from './ChikhaIcons';

interface BrandMarkProps {
  compact?: boolean;
  customLogoUrl?: string;
  size?: number;
  showSubtitle?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  compact = false,
  customLogoUrl,
  size = 36,
  showSubtitle = false,
}) => {
  const defaultEmblemUrl = '/assets/chikha/chikha_emblem_neon.jpg';
  const logoUrl = customLogoUrl || defaultEmblemUrl;

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className="rounded-xl overflow-hidden shrink-0 border border-[#271E3C] bg-[#140E24] shadow-md shadow-[#F02DAB]/20 flex items-center justify-center p-0.5"
        style={{ width: size, height: size }}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt="CHIKHA AI STUDIO 2027"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-[10px]"
            onError={(e) => {
              // Fallback to vector emblem if raster fails to load
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        ) : (
          <ChikhaEmblemIcon size={size - 4} />
        )}
      </div>

      <div className="min-w-0 flex flex-col justify-center">
        <span className="font-display font-bold tracking-tight text-white whitespace-nowrap truncate text-sm sm:text-base leading-tight">
          {compact ? 'CHIKHA AI' : 'CHIKHA AI STUDIO 2027'}
        </span>
        {showSubtitle && (
          <span className="text-[11px] text-[#A9A0B8] font-normal leading-tight mt-0.5 truncate">
            Your intelligent creative studio.
          </span>
        )}
      </div>
    </div>
  );
};
