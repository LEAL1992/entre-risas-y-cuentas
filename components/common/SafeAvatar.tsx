import { useState } from 'react';

interface SafeAvatarProps {
  src: string;
  alt: string;
  fullName: string;
  sizeClass?: string;
}

export function SafeAvatar({
  src,
  alt,
  fullName,
  sizeClass = 'h-10 w-10',
}: SafeAvatarProps) {
  const [hasError, setHasError] = useState(false);

  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (hasError || !src) {
    return (
      <div
        aria-label={alt}
        className={`${sizeClass} shrink-0 rounded-xl bg-[#111827] text-white font-display font-semibold text-sm flex items-center justify-center border border-[#EAB308]/50`}
      >
        {initials || 'ER'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} shrink-0 rounded-xl object-cover border border-slate-200 bg-slate-100`}
    />
  );
}
