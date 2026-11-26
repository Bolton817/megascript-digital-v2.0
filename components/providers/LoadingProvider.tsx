"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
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
  const [isFullPageLoading, setIsFullPageLoading] = useState(false);

  const showFullPageLoader = useCallback(() => {
    setIsFullPageLoading(true);
  }, []);

  const hideFullPageLoader = useCallback(() => {
    setIsFullPageLoading(false);
  }, []);

  // Listen to global events for programmatic full-page triggers
  React.useEffect(() => {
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
      {isFullPageLoading && <FullPageLoader overlay />}
    </LoadingContext.Provider>
  );
}

export function useLoading(): LoadingContextValue {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    // Graceful fallback if invoked outside provider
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
