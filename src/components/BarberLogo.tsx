import React from 'react';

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
  return (
    <div
      role="img"
      aria-label="Logo Oussama Barber"
      className={`lux-seal ${animated ? 'lux-seal-animated' : ''} ${dimensions} bg-surface border-2 border-brass/70 shadow-[0_4px_14px_rgba(0,0,0,0.4)] p-[3px] flex items-center justify-center shrink-0 select-none overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className="relative z-10 flex h-full w-full items-center justify-center rounded-full border border-brass/25 bg-surface-2 transition-transform duration-300 group-hover:scale-105"
      >
        <img
          src="/logo-oussama-barber.png"
          alt=""
          draggable={false}
          className="h-[78%] w-[78%] select-none object-contain"
        />
      </span>
    </div>
  );
};
