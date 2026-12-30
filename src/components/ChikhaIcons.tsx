import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
  color?: string;
}

// 1. Home Icon (top-left)
export const HomeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = 'currentColor' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9.5z" />
  </svg>
);

// 2. Settings Gear Icon (top-right & tab 5)
export const GearIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = 'currentColor' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

// 3. Chevron Down
export const ChevronDownIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = 'currentColor' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

// 4. History Clock with Counter-Clockwise Arrow
export const HistoryClockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = 'currentColor' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M3 12a9 9 0 102.64-6.36L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </svg>
);

// 5. Model Sparkle
export const SparkleModelIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    style={size ? { width: size, height: size, color } : { color }}
  >
    <path d="M12 2L14.2 8.8L21 11L14.2 13.2L12 20L9.8 13.2L3 11L9.8 8.8L12 2Z" />
    <path d="M19 18L20 21L23 22L20 23L19 26L18 23L15 22L18 21L19 18Z" opacity="0.75" />
  </svg>
);

// 6. Styled CHIKHA AI Avatar / Emblem Icon
export const ChikhaEmblemIcon: React.FC<{ size?: number; className?: string }> = ({ size = 36, className = '' }) => (
  <div
    className={`rounded-xl flex items-center justify-center p-0.5 bg-gradient-to-br from-[#8B1CF5] via-[#A020F0] to-[#F02DAB] shadow-md shadow-[#F02DAB]/20 shrink-0 ${className}`}
    style={{ width: size, height: size }}
  >
    <div className="w-full h-full rounded-[10px] bg-[#140E24] flex items-center justify-center overflow-hidden">
      <svg viewBox="0 0 32 32" fill="none" className="w-[72%] h-[72%]">
        <path
          d="M16 3L26 9V23L16 29L6 23V9L16 3Z"
          stroke="url(#chkGlow)"
          strokeWidth="2"
          fill="#1A102E"
        />
        <path
          d="M17.5 7L10 17H16.5L14.5 25L22 15H15.5L17.5 7Z"
          fill="url(#chkBolt)"
        />
        <defs>
          <linearGradient id="chkGlow" x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F02DAB" />
            <stop offset="1" stopColor="#8B1CF5" />
          </linearGradient>
          <linearGradient id="chkBolt" x1="10" y1="7" x2="22" y2="25" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.4" stopColor="#F02DAB" />
            <stop offset="1" stopColor="#A020F0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  </div>
);

// 7. Starter Quick-Action Icons
export const GlobeWebsiteIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M2 12h20" />
    <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
  </svg>
);

export const CubeAppIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
    <path d="M3.27 6.96L12 12.01l8.73-5.05" />
    <path d="M12 22.08V12" />
  </svg>
);

export const CodeBracketsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M16 18l6-6-6-6" />
    <path d="M8 6l-6 6 6 6" />
  </svg>
);

export const PaletteUiIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M12 2C6.5 2 2 6.5 2 12c0 5 3.5 9 8.5 9 1 0 1.5-.5 1.5-1.5 0-.5-.2-.9-.5-1.3-.3-.4-.5-.9-.5-1.4 0-1.1.9-2 2-2h2.5c4.1 0 7.5-3.4 7.5-7.5C23 6.2 18 2 12 2z" />
    <circle cx="7.5" cy="10.5" r="1.5" fill={color} />
    <circle cx="12" cy="7.5" r="1.5" fill={color} />
    <circle cx="16.5" cy="10.5" r="1.5" fill={color} />
  </svg>
);

export const LightbulbExplainIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M9 18h6" />
    <path d="M10 22h4" />
    <path d="M12 2a7 7 0 00-7 7c0 2.6 1.4 4.8 3.5 6h7c2.1-1.2 3.5-3.4 3.5-6a7 7 0 00-7-7z" />
  </svg>
);

export const WrenchFixIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
  </svg>
);

// 8. User Silhouette Avatar
export const UserAvatarIcon: React.FC<{ size?: number; className?: string }> = ({ size = 32, className = '' }) => (
  <div
    className={`rounded-full flex items-center justify-center bg-[#29174A] border border-[#A020F0]/50 text-[#F5F2FB] shrink-0 ${className}`}
    style={{ width: size, height: size }}
  >
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-[60%] h-[60%]">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </svg>
  </div>
);

// 9. Double Checkmark (Message read receipt)
export const DoubleCheckIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size, color = '#F02DAB' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M2 13l5 5L18 6" />
    <path d="M7 13l5 5L22 6" />
  </svg>
);

// 10. Copy Document Icon
export const CopyDocIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
  </svg>
);

// 11. Refresh / Regenerate Icon
export const RefreshRotateIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M23 4v6h-6" />
    <path d="M1 20v-6h6" />
    <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
  </svg>
);

// 12. More Horizontal Options
export const MoreHorizontalIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    style={size ? { width: size, height: size, color } : { color }}
  >
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

// 13. Composer Paperclip Attachment
export const ComposerPaperclipIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
  </svg>
);

// 14. Composer Gallery / Image Icon
export const ComposerGalleryIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </svg>
);

// 15. Composer Microphone
export const ComposerMicIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = '#A9A0B8' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <path d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z" />
    <path d="M19 10v2a7 7 0 01-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </svg>
);

// 16. Composer Send Paperplane
export const ComposerSendIcon: React.FC<IconProps> = ({ className = 'w-5 h-5', size, color = '#FFFFFF' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={size ? { width: size, height: size } : undefined}
  >
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" fill="currentColor" fillOpacity="0.15" />
  </svg>
);

// 17. Bottom Navigation Tab Icons:
// Tab 1: Chat Speech Bubble
export const TabChatIcon: React.FC<{ active?: boolean; className?: string }> = ({ active = false, className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill={active ? 'none' : 'none'}
    stroke={active ? '#F02DAB' : '#A9A0B8'}
    strokeWidth={active ? '2.4' : '2'}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
  </svg>
);

// Tab 2: Preview Eye
export const TabPreviewIcon: React.FC<{ active?: boolean; className?: string }> = ({ active = false, className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? '#F02DAB' : '#A9A0B8'}
    strokeWidth={active ? '2.4' : '2'}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" fill={active ? '#F02DAB' : 'none'} />
  </svg>
);

// Tab 3: Files Folder
export const TabFilesIcon: React.FC<{ active?: boolean; className?: string }> = ({ active = false, className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? '#F02DAB' : '#A9A0B8'}
    strokeWidth={active ? '2.4' : '2'}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
  </svg>
);

// Tab 4: Code Brackets
export const TabCodeIcon: React.FC<{ active?: boolean; className?: string }> = ({ active = false, className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? '#F02DAB' : '#A9A0B8'}
    strokeWidth={active ? '2.4' : '2'}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
    <line x1="14" y1="4" x2="10" y2="20" />
  </svg>
);

// Tab 5: Settings Gear
export const TabSettingsIcon: React.FC<{ active?: boolean; className?: string }> = ({ active = false, className = 'w-5 h-5' }) => (
  <GearIcon
    className={className}
    color={active ? '#F02DAB' : '#A9A0B8'}
  />
);
