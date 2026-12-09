import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap select-none ${className}`}>
      {/* Triangular mosaic + green stroke emblem */}
      <svg
        viewBox="0 0 64 56"
        className="w-7 h-6 shrink-0"
        aria-hidden="true"
      >
        {/* Right green diagonal pillar */}
        <polygon points="31,4 39,4 59,50 49,50" fill="#00A651" />
        {/* Orange triangular mosaic (4 rows forming left triangle) */}
        {/* Row 1 (top) */}
        <polygon points="27,13 22,21 32,21" fill="#F37021" />
        {/* Row 2 */}
        <polygon points="21,23 16,31 26,31" fill="#F37021" />
        <polygon points="32,23 27,31 37,31" fill="#F37021" />
        {/* Row 3 */}
        <polygon points="15,33 10,41 20,41" fill="#F37021" />
        <polygon points="26,33 21,41 31,41" fill="#F37021" />
        <polygon points="37,33 32,41 42,41" fill="#F37021" />
        {/* Row 4 (bottom) */}
        <polygon points="9,43 4,51 14,51" fill="#F37021" />
        <polygon points="20,43 15,51 25,51" fill="#F37021" />
        <polygon points="31,43 26,51 36,51" fill="#F37021" />
        <polygon points="42,43 37,51 47,51" fill="#F37021" />
      </svg>

      {/* Wordmark */}
      <span className="font-display text-lg font-bold tracking-tight leading-none">
        <span className="text-[#194BFF] dark:text-[#4D77FF]">Angel</span>
        <span className="text-[#F37021] font-medium">0ne</span>
        <sup className="text-[8px] font-semibold text-[#F37021] ml-0.5 align-top">TM</sup>
      </span>
    </span>
  );
};
