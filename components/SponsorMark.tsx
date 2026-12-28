import type { SVGProps } from "react";

/** The GitHub Sponsors heart, set in a soft pastel hexagonal badge. */
export const SponsorMark = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 32 32" width={24} height={24} aria-hidden {...p}>
    <defs>
      <linearGradient id="sponsor-shell" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#cfd3ff" />
        <stop offset="0.36" stopColor="#d9f3ee" />
        <stop offset="0.68" stopColor="#fbe7d7" />
        <stop offset="1" stopColor="#f1dda1" />
      </linearGradient>
      <linearGradient id="sponsor-face" x1="9" y1="6" x2="23" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#f6f5ff" stopOpacity="0.92" />
        <stop offset="0.55" stopColor="#f3fbf7" stopOpacity="0.72" />
        <stop offset="1" stopColor="#fff4e7" stopOpacity="0.55" />
      </linearGradient>
      <linearGradient id="sponsor-heart" x1="16" y1="8" x2="16" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ff9dbb" />
        <stop offset="0.45" stopColor="#ee4b86" />
        <stop offset="1" stopColor="#c72467" />
      </linearGradient>
    </defs>
    <path d="M16 2.6 27.6 9.3v13.4L16 29.4 4.4 22.7V9.3Z" fill="url(#sponsor-shell)" stroke="url(#sponsor-shell)" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M16 5.4 25.2 10.7v10.6L16 26.6 6.8 21.3V10.7Z" fill="url(#sponsor-face)" />
    <g className="sponsor-mark-heart">
      <path
        transform="translate(5.8 6) scale(0.85)"
        d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
        fill="url(#sponsor-heart)"
      />
      <path d="M10 11.6c.35-1 1.15-1.6 2.2-1.7" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="0.8" strokeLinecap="round" />
    </g>
  </svg>
);
