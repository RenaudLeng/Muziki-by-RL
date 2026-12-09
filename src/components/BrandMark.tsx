import React, {useState} from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-12 w-auto',
  md: 'h-16 sm:h-20 w-auto',
  lg: 'h-24 sm:h-28 w-auto',
  xl: 'h-36 sm:h-40 w-auto',
};

export const BrandMark: React.FC<BrandMarkProps> = ({size = 'md', className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        className={`inline-flex items-center font-display text-xl font-extrabold tracking-tight select-none ${className}`}
      >
        <span className="text-white">RL-</span>
        <span className="text-red-500">Miziki</span>
      </span>
    );
  }

  return (
    <img
      src="/assets/aistudio/image_3fe6cad_2f1a5574.jpg"
      alt="RL-Miziki"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-lg bg-black object-contain select-none ${className}`}
    />
  );
};
