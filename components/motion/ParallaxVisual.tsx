"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { registerGsapPlugins } from "@/lib/motion/init";
import { useMotionPreference } from "@/lib/motion/useMotionPreference";
import { useAdaptiveRendering } from "@/lib/motion/useAdaptiveRendering";

export interface ParallaxVisualOptions {
  mode?: "hero" | "section";
  distance?: number;
  scrub?: number;
}

export interface ParallaxVisualProps extends ParallaxVisualOptions {
  children: React.ReactNode;
  className?: string;
}

export function ParallaxVisual({
  children,
  mode = "section",
  distance = 30,
  scrub = 0.8,
  className = "",
}: ParallaxVisualProps) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const shouldAnimate = useMotionPreference();
  const { isStatic } = useAdaptiveRendering();

  useEffect(() => {
    const triggerEl = triggerRef.current;
    const innerEl = innerRef.current;
    if (
      !shouldAnimate ||
      isStatic ||
      typeof window === "undefined" ||
      !triggerEl ||
      !innerEl
    ) {
      return;
    }

    registerGsapPlugins();

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      const buildTween = (travel: number) => {
        if (mode === "hero") {
          gsap.fromTo(
            innerEl,
            { y: 0 },
            {
              y: travel,
              ease: "none",
              scrollTrigger: {
                trigger: triggerEl,
                start: "top top",
                end: "bottom top",
                scrub,
                invalidateOnRefresh: true,
              },
            }
          );
        } else {
          gsap.fromTo(
            innerEl,
            { y: travel },
            {
              y: -travel,
              ease: "none",
              scrollTrigger: {
                trigger: triggerEl,
                start: "top bottom",
                end: "bottom top",
                scrub,
                invalidateOnRefresh: true,
              },
            }
          );
        }
      };

      mm.add("(min-width: 768px)", () => {
        buildTween(distance);
      });

      mm.add("(min-width: 640px) and (max-width: 767px)", () => {
        buildTween(Math.round(distance * 0.5));
      });
    }, triggerRef);

    return () => {
      ctx.revert();
    };
  }, [shouldAnimate, isStatic, mode, distance, scrub]);

  return (
    <div ref={triggerRef} className={className}>
      <div
        ref={innerRef}
        className={shouldAnimate && !isStatic ? "will-change-transform" : undefined}
      >
        {children}
      </div>
    </div>
  );
}
