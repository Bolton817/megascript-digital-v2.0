"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import { FullPageLoader } from "@/components/ui/FullPageLoader";
import { startTopLoader, completeTopLoader } from "@/components/motion/TopBarLoader";

interface LoadingContextValue {
  startTopLoader: () => void;
  completeTopLoader: () => void;
  showFullPageLoader: () => void;
  hideFullPageLoader: () => void;
  isFullPageLoading: boolean;
}

const LoadingContext = createContext<LoadingContextValue | null>(null);

export function LoadingProvider({ children }: { children: React.ReactNode }) {
  // 1. Initial website startup state (only triggers on cold initial application load)
  const [isInitialStartup, setIsInitialStartup] = useState<boolean>(true);
  const [isOperationLoading, setIsOperationLoading] = useState<boolean>(false);

  useEffect(() => {
    try {
      const initialized = sessionStorage.getItem("megascript_app_initialized");
      if (initialized) {
        setIsInitialStartup(false);
        return;
      }
    } catch {
      // Fallback if sessionStorage is restricted
    }

    // Allow essential client assets, fonts, and theme attributes to settle
    const startupTimer = setTimeout(() => {
      setIsInitialStartup(false);
      try {
        sessionStorage.setItem("megascript_app_initialized", "true");
      } catch {}
    }, 650);

    return () => clearTimeout(startupTimer);
  }, []);

  const showFullPageLoader = useCallback(() => {
    setIsOperationLoading(true);
  }, []);

  const hideFullPageLoader = useCallback(() => {
    setIsOperationLoading(false);
  }, []);

  // Compute composite full-page loading state
  const isFullPageLoading = isInitialStartup || isOperationLoading;

  // Broadcast state changes to ensure TopBarLoader and FullPageLoader never run concurrently
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("megascript-fullpage-loader-state", {
          detail: { active: isFullPageLoading },
        })
      );
    }
  }, [isFullPageLoading]);

  // Listen to global events for programmatic full-page triggers
  useEffect(() => {
    const handleShow = () => showFullPageLoader();
    const handleHide = () => hideFullPageLoader();

    window.addEventListener("megascript-show-fullpage-loader", handleShow);
    window.addEventListener("megascript-hide-fullpage-loader", handleHide);

    return () => {
      window.removeEventListener("megascript-show-fullpage-loader", handleShow);
      window.removeEventListener("megascript-hide-fullpage-loader", handleHide);
    };
  }, [showFullPageLoader, hideFullPageLoader]);

  const value = useMemo(
    () => ({
      startTopLoader,
      completeTopLoader,
      showFullPageLoader,
      hideFullPageLoader,
      isFullPageLoading,
    }),
    [showFullPageLoader, hideFullPageLoader, isFullPageLoading]
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      {/* Full-screen spinning loader with logo & revolving rockets for initial startup & major operations */}
      {isFullPageLoading && <FullPageLoader overlay />}
    </LoadingContext.Provider>
  );
}

export function useLoading(): LoadingContextValue {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    return {
      startTopLoader,
      completeTopLoader,
      showFullPageLoader: () => {},
      hideFullPageLoader: () => {},
      isFullPageLoading: false,
    };
  }
  return ctx;
}
