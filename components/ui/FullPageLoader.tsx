"use client";

import React from "react";
import Image from "next/image";
import { Rocket } from "lucide-react";

interface FullPageLoaderProps {
  /**
   * If true, renders as a fixed viewport overlay (e.g. for initial startup or blocking operations).
   * If false, renders as a standalone centered section.
   */
  overlay?: boolean;
  className?: string;
}

export function FullPageLoader({
  overlay = true,
  className = "",
}: FullPageLoaderProps) {
  const containerClasses = overlay
    ? `fixed inset-0 z-[9998] flex flex-col items-center justify-center bg-background/90 backdrop-blur-md transition-all duration-300 ${className}`
    : `min-h-[70vh] w-full flex flex-col items-center justify-center py-20 ${className}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={containerClasses}
    >
      <div className="flex flex-col items-center justify-center">
        {/* 1. MegaScript Digital Logo (Bigger than before) */}
        <div className="flex items-center justify-center transition-transform hover:scale-105 duration-300">
          <Image
            src="/logos/logo.png"
            alt="MegaScript Digital"
            width={180}
            height={68}
            className="h-14 sm:h-16 w-auto object-contain drop-shadow-sm"
            priority
          />
        </div>

        {/* 2. Spinning Animation: One Ring with Two Revolving Rockets (One Blue, One Orange) */}
        <div className="relative flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 mt-10 sm:mt-12 aspect-square">
          {/* Exactly One Ring Track */}
          <div
            className="absolute inset-0 rounded-full border-2 border-primary/25 dark:border-primary/30 shadow-[inset_0_0_12px_rgba(2,132,199,0.08)]"
          />

          {/* Central subtle ambient core glow */}
          <div className="w-2.5 h-2.5 rounded-full bg-primary/40 animate-ping" />

          {/* Orbiting Container: Revolving smoothly around the single ring */}
          <div
            className="absolute inset-0 animate-spin"
            style={{ animationDuration: "2.8s", animationTimingFunction: "linear" }}
          >
            {/* Blue Rocket at Top (12 o'clock), oriented tangent to orbit (pointing clockwise) */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center justify-center text-primary drop-shadow-[0_0_8px_rgba(2,132,199,0.8)]">
              <Rocket className="w-5 h-5 sm:w-6 sm:h-6 rotate-45 fill-primary/30 stroke-primary stroke-[2.2]" />
            </div>

            {/* Orange Rocket at Bottom (6 o'clock), oriented tangent to orbit (pointing clockwise) */}
            <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex items-center justify-center text-[#ea580c] drop-shadow-[0_0_8px_rgba(234,88,12,0.8)]">
              <Rocket className="w-5 h-5 sm:w-6 sm:h-6 rotate-[225deg] fill-[#ea580c]/30 stroke-[#ea580c] stroke-[2.2]" />
            </div>
          </div>
        </div>
      </div>

      {/* Screen Reader Only: Strictly no visible text per user requirement */}
      <span className="sr-only">Loading application, please wait...</span>
    </div>
  );
}
