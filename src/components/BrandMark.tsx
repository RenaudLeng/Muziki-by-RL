import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  lite?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-12 w-12 sm:h-14 sm:w-14 rounded-xl',
  md: 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] rounded-xl',
  lg: 'h-28 w-28 sm:h-32 sm:w-32 rounded-2xl',
  xl: 'h-40 w-40 sm:h-48 sm:w-48 rounded-3xl',
};

const BRAND_LOGO_SRC = '/assets/aistudio/image_3fe6cad_2f1a5574.jpg';

export const BrandMark: React.FC<BrandMarkProps> = React.memo(
  ({size = 'md', className = ''}) => (
    <img
      src={BRAND_LOGO_SRC}
      alt="RL-Miziki"
      decoding="async"
      draggable={false}
      className={`${SIZE_CLASSES[size]} shrink-0 bg-black object-contain select-none ${className}`}
    />
  )
);
