import React from "react";
import { Metadata } from "next";
import { MasterAppShell } from "@/components/admin/MasterAppShell";
import { getSessionFromRequestCookies } from "@/features/auth/session";
import { hasPermission } from "@/features/auth/rbac";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MegaScript Digital | Master Operations Console",
  description: "Private operations, CMS administration, and lead management console.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function MasterRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let canAccessVault = false;
  let canAccessFinances = false;
  try {
    const result = await getSessionFromRequestCookies({ isQualifyingActivity: false });
    if (result.valid && result.user) {
      [canAccessVault, canAccessFinances] = await Promise.all([
        hasPermission(result.user.id, "vault.read"),
        hasPermission(result.user.id, "finances.read"),
      ]);
    }
  } catch {
    canAccessVault = false;
    canAccessFinances = false;
  }

  return (
    <MasterAppShell
      canAccessVault={canAccessVault}
      canAccessFinances={canAccessFinances}
    >
      {children}
    </MasterAppShell>
  );
}
