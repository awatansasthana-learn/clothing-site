import { useState, type CSSProperties } from 'react';

interface LuxuryImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  style?: CSSProperties;
}

export function LuxuryImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
  style,
}: LuxuryImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3E5DF] via-[#E8D9C5] to-[#FAF7F2] text-[#30251F] p-6 text-center ${className}`}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-3 text-[#B69A68]"
        >
          <path
            d="M18 3L22 14L33 18L22 22L18 33L14 22L3 18L14 14L18 3Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <circle cx="18" cy="18" r="3" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <span className="font-serif text-base tracking-wide text-[#30251F]/80">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
