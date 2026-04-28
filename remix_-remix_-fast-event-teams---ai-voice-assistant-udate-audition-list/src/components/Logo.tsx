import React from "react";

interface LogoProps {
  className?: string;
  withText?: boolean;
  size?: number;
}

export default function Logo({ className = "", withText = true, size = 48 }: LogoProps) {
  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 100 100" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="logo-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f13434" />
            <stop offset="100%" stopColor="#f88e8e" />
          </linearGradient>
        </defs>
        
        {/* Left Heart Petal */}
        <path 
          d="M50 75 C 25 65, 15 35, 45 40 C 50 42, 50 50, 50 75" 
          fill="url(#logo-grad)"
          stroke="#000"
          strokeWidth="0.5"
        />

        {/* Right Heart Petal */}
        <path 
          d="M50 75 C 75 65, 85 35, 55 40 C 50 42, 50 50, 50 75" 
          fill="url(#logo-grad)"
          stroke="#000"
          strokeWidth="0.5"
        />

        {/* Top/Center Petal */}
        <path 
          d="M50 35 C 35 25, 45 60, 50 75 C 55 60, 65 25, 50 35" 
          fill="url(#logo-grad)"
          stroke="#000"
          strokeWidth="0.5"
        />
      </svg>
      {withText && (
        <span className="mt-2 text-[14px] font-sans font-normal tracking-wide text-white uppercase flex items-center">
          <span className="mr-1">Fastevents</span>
          <span>Teams</span>
        </span>
      )}
    </div>
  );
}
