import React from 'react';
import { Scissors } from '@phosphor-icons/react';

interface BarberLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  animated?: boolean;
}

export const BarberLogo: React.FC<BarberLogoProps> = ({
  size = 'md',
  className = '',
  animated = false,
}) => {
  const dimensions =
    size === 'lg'
      ? 'w-22 h-22 rounded-full'
      : size === 'sm'
      ? 'w-10 h-10 rounded-full'
      : 'w-12 h-12 rounded-full';
  const monogramSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-[0.6rem]' : 'text-xs';

  return (
    <div
      role="img"
      aria-label="Logo Oussama Barber"
      className={`lux-seal ${animated ? 'lux-seal-animated' : ''} ${dimensions} bg-surface border-2 border-brass/70 shadow-[0_4px_14px_rgba(0,0,0,0.4)] p-[3px] flex items-center justify-center shrink-0 select-none overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full border border-brass/25 bg-surface-2 transition-transform duration-300 group-hover:scale-105"
      >
        <Scissors weight="regular" className="h-[36%] w-[36%] text-brass" />
        <span className={`font-display ${monogramSize} font-bold leading-none tracking-[-0.08em] text-ink`}>
          O<span className="text-brass">B</span>
        </span>
      </span>
    </div>
  );
};
