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
      className={`lux-seal ${animated ? 'lux-seal-animated' : ''} ${dimensions} bg-white border-2 border-[#3B82F6]/60 shadow-[0_4px_14px_rgba(0,0,0,0.4)] p-0.5 flex items-center justify-center shrink-0 select-none overflow-hidden ${className}`}
    >
      <img
        src="/barber-logo.png"
        alt="Barber Logo"
        className="w-full h-full object-contain rounded-full relative z-10 transition-transform duration-300 group-hover:scale-105"
        draggable={false}
      />
    </div>
  );
};
