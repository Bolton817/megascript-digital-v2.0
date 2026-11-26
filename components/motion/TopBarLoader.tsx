"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useMotionPreference } from "@/lib/motion/useMotionPreference";

/**
 * Event-based trigger helpers so any component or route can imperatively
 * start or complete the top navigation progress bar.
 */
export function startTopLoader() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("megascript-top-loader-start"));
  }
}

export function completeTopLoader() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("megascript-top-loader-complete"));
  }
}

/**
 * Inner component to watch Next.js route transitions safely inside a Suspense boundary.
 */
function RouteChangeObserver({ onRouteComplete }: { onRouteComplete: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    // Route has completed changing
    onRouteComplete();
  }, [pathname, searchParams, onRouteComplete]);

  return null;
}

export function TopBarLoader() {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);

  const shouldAnimate = useMotionPreference();
  const trickleInterval = useRef<NodeJS.Timeout | null>(null);
  const timeoutGuard = useRef<NodeJS.Timeout | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleInterval.current) {
      clearInterval(trickleInterval.current);
      trickleInterval.current = null;
    }
    if (timeoutGuard.current) {
      clearTimeout(timeoutGuard.current);
      timeoutGuard.current = null;
    }
  }, []);

  const start = useCallback(() => {
    clearTimers();
    setIsFinishing(false);
    setIsVisible(true);
    setProgress(18);

    // Progressive trickle animation (NProgress style)
    trickleInterval.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const increment = prev < 50 ? Math.random() * 12 + 6 : Math.random() * 4 + 1.5;
        return Math.min(prev + increment, 88);
      });
    }, 220);

    // Safety timeout: auto-finish after 8s in case navigation hangs or cancels
    timeoutGuard.current = setTimeout(() => {
      finish();
    }, 8000);
  }, [clearTimers]);

  const finish = useCallback(() => {
    clearTimers();
    setIsFinishing(true);
    setProgress(100);

    // Keep bar visible at 100% briefly, then fade out
    setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => {
        setProgress(0);
        setIsFinishing(false);
      }, 300);
    }, 220);
  }, [clearTimers]);

  // Listen to custom start/complete events
  useEffect(() => {
    const handleStart = () => start();
    const handleComplete = () => finish();

    window.addEventListener("megascript-top-loader-start", handleStart);
    window.addEventListener("megascript-top-loader-complete", handleComplete);

    return () => {
      window.removeEventListener("megascript-top-loader-start", handleStart);
      window.removeEventListener("megascript-top-loader-complete", handleComplete);
      clearTimers();
    };
  }, [start, finish, clearTimers]);

  // Global document click interceptor for standard link clicks
  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      // Ignore clicks with modifier keys or secondary mouse buttons
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href) return;

      // Ignore hash anchors, protocols, downloads, or target="_blank"
      if (
        href.startsWith("#") ||
        href.startsWith("javascript:") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      // Validate same-origin internal link
      try {
        const dest = new URL(anchor.href, window.location.href);
        const curr = new URL(window.location.href);

        if (dest.origin !== curr.origin) return;

        // If clicking link to identical page + query + hash, don't trigger loader
        if (
          dest.pathname === curr.pathname &&
          dest.search === curr.search &&
          dest.hash === curr.hash
        ) {
          return;
        }

        // Valid internal page transition: trigger top loader
        start();
      } catch {
        // Fallback: ignore malformed URLs
      }
    }

    // Listen to browser Back/Forward navigation
    function handlePopState() {
      start();
    }

    document.addEventListener("click", handleDocumentClick, { capture: true });
    window.addEventListener("popstate", handlePopState);

    return () => {
      document.removeEventListener("click", handleDocumentClick, { capture: true });
      window.removeEventListener("popstate", handlePopState);
    };
  }, [start]);

  if (!isVisible && progress === 0) {
    return (
      <Suspense fallback={null}>
        <RouteChangeObserver onRouteComplete={finish} />
      </Suspense>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <RouteChangeObserver onRouteComplete={finish} />
      </Suspense>

      <div
        role="progressbar"
        aria-label="Page loading progress"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="fixed top-0 left-0 right-0 h-[3px] z-[9999] pointer-events-none origin-left"
        style={{
          transform: `scaleX(${progress / 100})`,
          opacity: isVisible ? 1 : 0,
          background: "linear-gradient(90deg, #0284c7 0%, #38bdf8 80%, #ea580c 100%)",
          boxShadow: isVisible ? "0 0 10px #0284c7, 0 0 5px #38bdf8" : "none",
          transition: isFinishing
            ? "transform 180ms ease-out, opacity 250ms ease-out 180ms"
            : shouldAnimate
            ? "transform 250ms cubic-bezier(0.4, 0, 0.2, 1), opacity 150ms ease-in"
            : "opacity 100ms ease",
        }}
      >
        {/* Glowing tip indicator */}
        <div
          className="absolute right-0 top-0 bottom-0 w-24 h-[3px] opacity-80"
          style={{
            boxShadow: "0 0 12px 2px #0284c7",
          }}
        />
      </div>
    </>
  );
}
