import React, {useState} from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-8 w-auto',
  md: 'h-10 w-auto',
  lg: 'h-14 w-auto',
  xl: 'h-24 w-auto',
};

export const BrandMark: React.FC<BrandMarkProps> = ({size = 'md', className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        className={`inline-flex items-center font-display text-lg font-extrabold tracking-tight select-none ${className}`}
      >
        <span className="text-white">RL-</span>
        <span className="text-red-500">Miziki</span>
      </span>
    );
  }

  return (
    <img
      src="/assets/aistudio/rl-muziki_logo_3dc785f1.jpeg"
      alt="RL-Miziki"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-md bg-black object-contain select-none ${className}`}
    />
  );
};
