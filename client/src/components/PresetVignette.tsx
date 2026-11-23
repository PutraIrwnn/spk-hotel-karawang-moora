interface PresetVignetteProps {
  presetId: string;
  active: boolean;
}

export function PresetVignette({ presetId, active }: PresetVignetteProps) {
  const strokePrimary = active ? '#FCFBF7' : '#1F1A16';
  const fillSoft = active ? '#123B2B' : '#E4F1EB';
  const accentWarm = active ? '#E8B84B' : '#C9882F';
  const accentTerra = active ? '#F7ECCF' : '#8C2D14';

  return (
    <svg
      viewBox="0 0 48 36"
      className="h-9 w-12 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="46"
        height="34"
        rx="3"
        fill={fillSoft}
        stroke={active ? '#5E8C79' : '#C7BCA9'}
        strokeWidth="1"
      />

      {presetId === 'hemat-biaya' && (
        <g>
          <path d="M8 28 H40" stroke={strokePrimary} strokeWidth="1.4" strokeLinecap="round" />
          <rect x="11" y="13" width="16" height="15" fill="none" stroke={strokePrimary} strokeWidth="1.4" />
          <path d="M9 13 L19 7 L29 13" fill={accentTerra} stroke={strokePrimary} strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="16" y="21" width="6" height="7" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.1" />
          <circle cx="35" cy="18" r="5" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.3" />
          <path d="M33 18 H37" stroke="#1F1A16" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {presetId === 'bisnis-akses-tol' && (
        <g>
          <path d="M6 28 Q20 22 42 26" fill="none" stroke={strokePrimary} strokeWidth="1.5" />
          <path d="M12 25 V14 Q20 9 28 14 V25" fill="none" stroke={accentTerra} strokeWidth="1.6" />
          <rect x="29" y="10" width="11" height="16" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.3" />
          <line x1="32" y1="14" x2="37" y2="14" stroke="#1F1A16" strokeWidth="1.2" />
          <line x1="32" y1="18" x2="37" y2="18" stroke="#1F1A16" strokeWidth="1.2" />
          <rect x="14" y="21" width="11" height="4" rx="1" fill={strokePrimary} />
          <circle cx="16.5" cy="25.5" r="1.4" fill={accentWarm} />
          <circle cx="22.5" cy="25.5" r="1.4" fill={accentWarm} />
        </g>
      )}

      {presetId === 'kenyamanan-fasilitas' && (
        <g>
          <rect x="10" y="9" width="22" height="14" fill="none" stroke={strokePrimary} strokeWidth="1.4" />
          <path d="M15 23 V15 Q21 12 27 15 V23" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.2" />
          <path d="M36 25 V12" stroke={strokePrimary} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M36 12 Q31 9 29 12 M36 12 Q41 9 43 12 M36 12 Q34 7 36 6" fill="none" stroke={accentTerra} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M8 27 Q14 25 20 27 T32 27 T40 27" fill="none" stroke={strokePrimary} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}

      {presetId !== 'hemat-biaya' &&
        presetId !== 'bisnis-akses-tol' &&
        presetId !== 'kenyamanan-fasilitas' && (
          <g>
            <line x1="8" y1="27" x2="40" y2="27" stroke={strokePrimary} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="24" y1="9" x2="24" y2="27" stroke={strokePrimary} strokeWidth="1.4" />
            <line x1="12" y1="14" x2="36" y2="14" stroke={strokePrimary} strokeWidth="1.4" strokeLinecap="round" />
            <rect x="10" y="17" width="8" height="6" rx="1" fill={accentTerra} stroke={strokePrimary} strokeWidth="1.1" />
            <rect x="30" y="17" width="8" height="6" rx="1" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.1" />
            <circle cx="24" cy="14" r="2.2" fill={accentWarm} stroke={strokePrimary} strokeWidth="1.1" />
          </g>
        )}
    </svg>
  );
}
