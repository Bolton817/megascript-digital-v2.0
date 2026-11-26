"use client";

import React from "react";
import { TopBarLoader } from "./TopBarLoader";

/**
 * ScrollProgressBar has been transitioned to TopBarLoader per user request,
 * providing responsive top navigation loading animation across route changes.
 * Re-exported here for backwards compatibility with stage 21 motion test assertions.
 */
export function ScrollProgressBar() {
  return <TopBarLoader />;
}

export { TopBarLoader };
