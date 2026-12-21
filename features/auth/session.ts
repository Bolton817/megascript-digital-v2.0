import crypto from "crypto";
import { db } from "@/server/db";
import { logAuditEvent } from "@/server/services/audit";
import { cookies } from "next/headers";
import { getBetterAuthSecret } from "./server";

export const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
export const ACTIVITY_THROTTLE_MS = 60 * 1000;       // 1 minute throttle on DB writes

export interface SessionValidationResult {
  valid: boolean;
  reason?: "NOT_FOUND" | "EXPIRED" | "INACTIVITY_TIMEOUT" | "USER_INACTIVE";
  session?: {
    id: string;
    token: string;
    userId: string;
    lastActivityAt: Date;
    expiresAt: Date;
  };
  user?: {
    id: string;
    email: string;
    displayName: string;
    status: string;
    isProtected: boolean;
  };
}

/**
 * Validates a session token against absolute expiry, user status, and 15-minute inactivity policy.
 * Strictly enforced on the server for all protected requests and server actions.
 */
export async function validateSessionWithInactivity(
  token: string,
  options: { isQualifyingActivity?: boolean; ipAddress?: string | null } = {}
): Promise<SessionValidationResult> {
  if (!token) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  const session = await db.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          displayName: true,
          status: true,
          isProtected: true,
        },
      },
    },
  });

  if (!session) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  const now = new Date();

  // 1. Check user status: must be ACTIVE
  if (session.user.status !== "ACTIVE") {
    // Revoke session immediately
    await revokeSession(token, "USER_STATUS_NOT_ACTIVE");
    await logAuditEvent({
      actorId: session.userId,
      action: "SESSION_REVOKED_USER_INACTIVE",
      targetType: "AUTH_SESSION",
      targetId: session.id,
      ipAddress: options.ipAddress,
      metadata: { userStatus: session.user.status },
    });
    return { valid: false, reason: "USER_INACTIVE" };
  }

  // 2. Check absolute expiration
  if (now > session.expiresAt) {
    await revokeSession(token, "ABSOLUTE_EXPIRY");
    return { valid: false, reason: "EXPIRED" };
  }

  // 3. Check 15-minute inactivity policy
  const elapsedSinceActivity = now.getTime() - session.lastActivityAt.getTime();
  if (elapsedSinceActivity > INACTIVITY_TIMEOUT_MS) {
    // Session expired by inactivity: revoke and write audit log
    await revokeSession(token, "INACTIVITY_TIMEOUT");
    await logAuditEvent({
      actorId: session.userId,
      action: "SESSION_EXPIRED_INACTIVITY",
      targetType: "AUTH_SESSION",
      targetId: session.id,
      ipAddress: options.ipAddress,
      metadata: {
        lastActivityAt: session.lastActivityAt.toISOString(),
        elapsedMinutes: Math.round(elapsedSinceActivity / 60000),
      },
    });
    return { valid: false, reason: "INACTIVITY_TIMEOUT" };
  }

  // 4. Update lastActivityAt if this is a qualifying activity and throttle window has elapsed
  if (options.isQualifyingActivity && elapsedSinceActivity >= ACTIVITY_THROTTLE_MS) {
    try {
      await db.session.update({
        where: { id: session.id },
        data: { lastActivityAt: now },
      });
      session.lastActivityAt = now;
    } catch (err) {
      // In high-concurrency environments, ignore transient update conflicts
      console.warn("[SESSION] Throttled activity update skipped:", err);
    }
  }

  return {
    valid: true,
    session: {
      id: session.id,
      token: session.token,
      userId: session.userId,
      lastActivityAt: session.lastActivityAt,
      expiresAt: session.expiresAt,
    },
    user: session.user,
  };
}

/**
 * Revokes an individual session token by deleting it from the database.
 */
export async function revokeSession(token: string, reason?: string) {
  try {
    const deleted = await db.session.delete({
      where: { token },
    });
    return deleted;
  } catch {
    return null;
  }
}

/**
 * Revokes all sessions belonging to a specific user (e.g. upon role change, deactivation, or security reset).
 */
export async function revokeAllUserSessions(userId: string, actorId?: string, reason = "MANUAL_REVOCATION") {
  try {
    const result = await db.session.deleteMany({
      where: { userId },
    });

    await logAuditEvent({
      actorId: actorId || userId,
      action: "ALL_SESSIONS_REVOKED",
      targetType: "USER",
      targetId: userId,
      metadata: {
        revokedCount: result.count,
        reason,
      },
    });

    return result.count;
  } catch (err) {
    console.error("[SESSION] Failed to revoke user sessions:", err);
    return 0;
  }
}

/**
 * Safely verifies a Better Auth HMAC-signed session token (<rawToken>.<signature>)
 * or returns an unsigned raw DB session token directly.
 * Returns null if the input is empty, malformed, or has an invalid signature.
 */
export function resolveSessionTokenFromRaw(
  rawValue: string | null | undefined,
  secretOverride?: string
): string | null {
  const trimmed = rawValue?.trim();
  if (!trimmed) return null;

  let decoded = trimmed;
  if (decoded.includes("%")) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return null;
    }
  }

  const dotIdx = decoded.indexOf(".");
  if (dotIdx !== -1) {
    const tokenPart = decoded.slice(0, dotIdx);
    const sigPart = decoded.slice(dotIdx + 1);
    if (!tokenPart || !sigPart || sigPart.includes(".")) {
      return null;
    }

    const secret = secretOverride ?? getBetterAuthSecret();
    const expectedUrl = crypto
      .createHmac("sha256", secret)
      .update(tokenPart)
      .digest("base64url");
    const expectedStd = crypto
      .createHmac("sha256", secret)
      .update(tokenPart)
      .digest("base64");

    const sigBuf = Buffer.from(sigPart, "utf8");
    const urlBuf = Buffer.from(expectedUrl, "utf8");
    const stdBuf = Buffer.from(expectedStd, "utf8");

    const urlMatch =
      sigBuf.length === urlBuf.length && crypto.timingSafeEqual(sigBuf, urlBuf);
    const stdMatch =
      sigBuf.length === stdBuf.length && crypto.timingSafeEqual(sigBuf, stdBuf);

    return urlMatch || stdMatch ? tokenPart : null;
  }

  return decoded;
}

/**
 * Extracts a Bearer token from an HTTP Authorization header (case-insensitive scheme).
 */
export function extractBearerTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  if (authHeader.slice(0, 7).toLowerCase() !== "bearer ") return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Parses a raw Cookie header for Better Auth session tokens.
 */
export function extractCookieTokenFromHeader(
  cookieHeader: string | null
): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  const map = new Map<string, string>();
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const value = pair.slice(eqIdx + 1).trim();
    if (name && value) {
      map.set(name, value);
    }
  }
  return (
    map.get("__Secure-better-auth.session_token") ||
    map.get("better-auth.session_token") ||
    null
  );
}

/**
 * Extracts and validates the active session token from incoming Next.js request cookies.
 */
export async function getSessionFromRequestCookies(options: { isQualifyingActivity?: boolean } = {}) {
  const cookieStore = cookies();
  // Better Auth stores session token in either `better-auth.session_token` or `__Secure-better-auth.session_token`
  const tokenCookie =
    cookieStore.get("__Secure-better-auth.session_token") ||
    cookieStore.get("better-auth.session_token");

  if (!tokenCookie?.value) {
    return { valid: false, reason: "NOT_FOUND" } as const;
  }

  const resolvedToken = resolveSessionTokenFromRaw(tokenCookie.value);
  if (!resolvedToken) {
    return { valid: false, reason: "NOT_FOUND" } as const;
  }

  return await validateSessionWithInactivity(resolvedToken, options);
}

/**
 * Dual-mode session validator for API route handlers:
 * 1. Checks `Authorization: Bearer <token>` first (native/desktop apps).
 * 2. Falls back to Better Auth session cookies (browser callers).
 */
export async function getSessionFromRequest(
  request: Request,
  options: { isQualifyingActivity?: boolean } = {}
): Promise<SessionValidationResult> {
  const ipAddress =
    request.headers.get("x-forwarded-for") ||
    request.headers.get("x-real-ip") ||
    null;

  const bearerToken = extractBearerTokenFromRequest(request);
  if (bearerToken !== null) {
    const resolved = resolveSessionTokenFromRaw(bearerToken);
    if (!resolved) {
      return { valid: false, reason: "NOT_FOUND" };
    }
    return await validateSessionWithInactivity(resolved, {
      ...options,
      ipAddress,
    });
  }

  let cookieRaw = extractCookieTokenFromHeader(request.headers.get("cookie"));
  if (!cookieRaw) {
    try {
      const cookieStore = cookies();
      cookieRaw =
        cookieStore.get("__Secure-better-auth.session_token")?.value ||
        cookieStore.get("better-auth.session_token")?.value ||
        null;
    } catch {
      cookieRaw = null;
    }
  }

  if (!cookieRaw) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  const resolved = resolveSessionTokenFromRaw(cookieRaw);
  if (!resolved) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  return await validateSessionWithInactivity(resolved, {
    ...options,
    ipAddress,
  });
}
