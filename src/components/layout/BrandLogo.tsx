interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const titleColor = variant === 'dark' ? 'text-white' : 'text-[#111827]';
  const subtitleColor = variant === 'dark' ? 'text-slate-300' : 'text-slate-600';
  const badgeClasses =
    variant === 'dark'
      ? 'bg-white/10 border border-[#FACC15]/40'
      : 'bg-[#111827] border border-[#111827]';

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${badgeClasses}`}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect x="3" y="13" width="4" height="7" rx="1.2" fill="#FACC15" />
          <rect x="10" y="9" width="4" height="11" rx="1.2" fill="#F97316" />
          <rect x="17" y="5" width="4" height="15" rx="1.2" fill="#DC2626" />
          <path
            d="M4 9.5C6.8 6.5 10.5 4.8 14.5 4.5"
            stroke="#FACC15"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="14.5" cy="4.5" r="1.7" fill="#FFFFFF" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className={`font-display text-base font-bold tracking-tight truncate ${titleColor}`}>
            Entre Risas y Cuentas
          </p>
          <p className={`text-xs truncate ${subtitleColor}`}>
            Fundación Universitaria Tech
          </p>
        </div>
      )}
    </div>
  );
}
