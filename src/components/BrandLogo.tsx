import React from 'react';

export function BrandMark({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer octagonal architectural frame */}
      <polygon
        points="24,3 38.8,9.2 45,24 38.8,38.8 24,45 9.2,38.8 3,24 9.2,9.2"
        stroke="#C5A15B"
        strokeWidth="1.5"
        fill="#101C32"
      />
      {/* Rotated square geometry */}
      <rect
        x="11"
        y="11"
        width="26"
        height="26"
        rx="2"
        stroke="#075B50"
        strokeWidth="1.25"
        transform="rotate(45 24 24)"
      />
      {/* Architectural arch & open book motif */}
      <path
        d="M15 31V19.5C15 16.5 19.5 14 24 14C28.5 14 33 16.5 33 19.5V31"
        stroke="#C5A15B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M15 30.5C18 29 21 29.5 24 31.5C27 29.5 30 29 33 30.5"
        stroke="#F8F5ED"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="24" y1="18" x2="24" y2="31.5" stroke="#C5A15B" strokeWidth="1.25" />
    </svg>
  );
}

export function ArchitecturalPattern({ opacity = 0.08 }: { opacity?: number }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ opacity }}
    >
      <defs>
        <pattern
          id="islamic-arch-lattice"
          width="96"
          height="96"
          patternUnits="userSpaceOnUse"
        >
          {/* Octagonal star & geometric grid */}
          <path
            d="M48 0 L62 34 L96 48 L62 62 L48 96 L34 62 L0 48 L34 34 Z"
            fill="none"
            stroke="#C5A15B"
            strokeWidth="0.8"
          />
          <rect
            x="24"
            y="24"
            width="48"
            height="48"
            fill="none"
            stroke="#C5A15B"
            strokeWidth="0.6"
          />
          <circle
            cx="48"
            cy="48"
            r="14"
            fill="none"
            stroke="#C5A15B"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#islamic-arch-lattice)" />
    </svg>
  );
}
