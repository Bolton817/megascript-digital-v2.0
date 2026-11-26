"use client";

import React from "react";
import Image from "next/image";

interface FullPageLoaderProps {
  /**
   * If true, renders as a fixed viewport overlay (e.g. for modal or blocking navigation transitions).
   * If false, renders as a standalone centered section suitable for Next.js loading.tsx Suspense fallbacks.
   */
  overlay?: boolean;
  className?: string;
}

export function FullPageLoader({
  overlay = false,
  className = "",
}: FullPageLoaderProps) {
  const containerClasses = overlay
    ? `fixed inset-0 z-[9998] flex items-center justify-center bg-background/85 backdrop-blur-md transition-all duration-300 ${className}`
    : `min-h-[70vh] w-full flex items-center justify-center py-20 ${className}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={containerClasses}
    >
      <div
        className="relative flex items-center justify-center shrink-0 w-24 h-24 sm:w-28 sm:h-28 aspect-square"
        style={{ width: "6.5rem", height: "6.5rem" }}
      >
        {/* Outer Ring: Sky-Blue Primary Spin */}
        <div
          className="absolute inset-0 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin aspect-square"
          style={{ animationDuration: "1s" }}
        />

        {/* Inner Ring: Warm-Orange Accent Counter-Spin */}
        <div
          className="absolute inset-2 sm:inset-3 rounded-full border-2 border-accent/25 border-b-accent animate-[spin_1.6s_linear_infinite_reverse] aspect-square"
        />

        {/* Center Brand Logo Mark */}
        <div className="relative z-10 flex items-center justify-center rounded-xl overflow-hidden p-1.5 bg-surface/80 shadow-xs border border-surface-border/50">
          <Image
            src="/logos/site-icon.png"
            alt="MegaScript Digital"
            width={36}
            height={36}
            className="w-8 h-8 object-contain animate-pulse"
            priority
          />
        </div>
      </div>

      {/* Screen Reader Only: Strictly no visible text per user requirement */}
      <span className="sr-only">Loading, please wait...</span>
    </div>
  );
}
