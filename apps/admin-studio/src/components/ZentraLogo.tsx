"use client";

import { useId } from "react";

interface ZentraLogoProps {
  compact?: boolean;
  subtitle?: string;
  showWordmark?: boolean;
}

export function ZentraLogo({
  compact = false,
  subtitle,
  showWordmark = true,
}: ZentraLogoProps) {
  const markSize = compact ? 28 : 34;
  const uid = useId().replace(/:/g, "");
  const bgId = `${uid}-bg`;
  const ribbonAId = `${uid}-ribbon-a`;
  const ribbonBId = `${uid}-ribbon-b`;

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: compact ? "8px" : "10px" }}>
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <defs>
          <radialGradient id={bgId} cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#480626" />
            <stop offset="65%" stopColor="#150713" />
            <stop offset="100%" stopColor="#0b0912" />
          </radialGradient>
          <linearGradient id={ribbonAId} x1="12" y1="14" x2="48" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff4796" />
            <stop offset="100%" stopColor="#c80b57" />
          </linearGradient>
          <linearGradient id={ribbonBId} x1="14" y1="44" x2="50" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff2e85" />
            <stop offset="100%" stopColor="#9e0644" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="15"
          fill={`url(#${bgId})`}
          stroke="rgba(236, 22, 110, 0.55)"
          strokeWidth="2"
        />
        {/* Top ribbon bar + plug head */}
        <path d="M16 16 H43 L48 21 L43 26 H25 L16 17 Z" fill={`url(#${ribbonAId})`} />
        <rect x="47.5" y="17.8" width="4.5" height="2.4" rx="1" fill="#ff4d94" />
        <rect x="47.5" y="22" width="4.5" height="2.4" rx="1" fill="#ff4d94" />
        {/* Diagonal fold */}
        <path d="M45 20.5 L23 45 H15.5 L37.5 20.5 Z" fill={`url(#${ribbonBId})`} />
        {/* Bottom ribbon bar + circuit nodes */}
        <path d="M15.5 41 H45.5 L42 47.5 H18.5 Z" fill={`url(#${ribbonAId})`} />
        <path d="M19 30 C15 30, 14 33, 13 35" stroke="#ff3b8e" strokeWidth="2" strokeLinecap="round" />
        <circle cx="12.5" cy="36" r="2.4" fill="#ff3b8e" />
        <path d="M43 46.5 H49" stroke="#ff3b8e" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="50" cy="46.5" r="2.1" fill="#ff3b8e" />
      </svg>

      {showWordmark && (
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15, color: "var(--text-primary, #110d14)" }}>
          <svg
            width={compact ? 84 : 96}
            height={compact ? 17 : 20}
            viewBox="0 0 180 34"
            fill="none"
            role="img"
            aria-label="ZENTRA"
          >
            {/* Z */}
            <path d="M4 5 H26 L10 25 H27 V29 H3 L19 9 H4 Z" fill="currentColor" />
            {/* E (pink middle bar) */}
            <path d="M35 5 H57 V9.2 H35 Z" fill="currentColor" />
            <path d="M35 14.8 H54 V19 H35 Z" fill="#ec166e" />
            <path d="M35 24.8 H57 V29 H35 Z" fill="currentColor" />
            {/* N */}
            <path d="M66 29 V5 H70.5 L86 22.5 V5 H90.5 V29 H86 L70.5 11.5 V29 Z" fill="currentColor" />
            {/* T */}
            <path d="M98 5 H122 V9.3 H112.2 V29 H107.8 V9.3 H98 Z" fill="currentColor" />
            {/* R */}
            <path
              d="M128 5 H143 C148 5, 151 8, 151 12.5 C151 16.5, 148.5 19, 144.2 19.7 L151.5 29 H146.2 L139.5 20 H132.5 V29 H128 Z M132.5 9 V16.2 H142.5 C145.2 16.2, 146.6 14.8, 146.6 12.6 C146.6 10.4, 145.2 9, 142.5 9 Z"
              fill="currentColor"
            />
            {/* A (pink inner triangle) */}
            <path d="M167 5 L178 29 H173.2 L167 14.2 L160.8 29 H156 Z" fill="currentColor" />
            <path d="M167 19.5 L171 29 H163 Z" fill="#ec166e" />
          </svg>
          {subtitle && (
            <div style={{ fontSize: "11px", color: "var(--text-muted, #9ca3af)", marginTop: "2px" }}>
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
