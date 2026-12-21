import { z } from "zod";
import { auth } from "@/features/auth/server";
import { checkEmailAllowlisted } from "@/features/auth/allowlist";
import { getUserRolesAndPermissions } from "@/features/auth/rbac";
import {
  INACTIVITY_TIMEOUT_MS,
  extractCookieTokenFromHeader,
  resolveSessionTokenFromRaw,
} from "@/features/auth/session";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/server/db";
import { logAuditEvent } from "@/server/services/audit";

export const dynamic = "force-dynamic";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Verification code must be exactly 6 digits."),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { email, otp } = await parseJsonBody(request, verifyOtpSchema);
    const normalizedEmail = email.toLowerCase();

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const ipLimit = checkRateLimit(`api-otp-verify:ip:${ip}`, 15, 10 * 60 * 1000);
    if (!ipLimit.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Too many verification attempts. Please try again later.",
        { retryAfterMs: ipLimit.resetMs }
      );
    }

    const emailLimit = checkRateLimit(
      `api-otp-verify:email:${normalizedEmail}`,
      10,
      10 * 60 * 1000
    );
    if (!emailLimit.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Too many verification attempts for this email. Please request a new code later.",
        { retryAfterMs: emailLimit.resetMs }
      );
    }

    const allowlistCheck = await checkEmailAllowlisted(normalizedEmail);
    if (!allowlistCheck.isAllowed) {
      throw new ApiHttpError(
        401,
        "INVALID_OTP",
        "Invalid or expired verification code."
      );
    }

    const authResponse = await auth.api.signInEmailOTP({
      body: {
        email: normalizedEmail,
        otp,
      },
      headers: request.headers,
      asResponse: true,
    });

    if (!authResponse.ok) {
      await logAuditEvent({
        actorId: allowlistCheck.user?.id,
        action: "API_OTP_LOGIN_FAILED",
        targetType: "AUTH",
        ipAddress: ip,
        metadata: { email: normalizedEmail, status: authResponse.status },
      });
      throw new ApiHttpError(
        401,
        "INVALID_OTP",
        "Invalid or expired verification code."
      );
    }

    // Prefer Better Auth's signed Bearer token exposed by the bearer() plugin
    let signedToken = authResponse.headers.get("set-auth-token")?.trim() || null;

    if (!signedToken) {
      const setCookieHeader = authResponse.headers.get("set-cookie");
      signedToken = extractCookieTokenFromHeader(
        setCookieHeader ? setCookieHeader.replace(/, (?=[^;]+=)/g, "; ") : null
      );
    }

    let responseBodyToken: string | null = null;
    try {
      const parsedBody = (await authResponse.json()) as { token?: string };
      if (parsedBody && typeof parsedBody.token === "string") {
        responseBodyToken = parsedBody.token;
      }
    } catch {
      responseBodyToken = null;
    }

    const tokenToReturn = signedToken || responseBodyToken;
    const rawDbToken = resolveSessionTokenFromRaw(tokenToReturn);

    if (!tokenToReturn || !rawDbToken) {
      throw new ApiHttpError(
        500,
        "SESSION_ISSUE_ERROR",
        "Authentication succeeded but a session token could not be issued."
      );
    }

    const sessionRecord = await db.session.findUnique({
      where: { token: rawDbToken },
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

    if (!sessionRecord || sessionRecord.user.status !== "ACTIVE") {
      throw new ApiHttpError(
        401,
        "INVALID_SESSION",
        "Administrator account is not active."
      );
    }

    const now = new Date();
    await db.session.update({
      where: { id: sessionRecord.id },
      data: { lastActivityAt: now },
    });
    await db.user.update({
      where: { id: sessionRecord.userId },
      data: { lastLoginAt: now },
    });

    const roleInfo = await getUserRolesAndPermissions(sessionRecord.userId);

    await logAuditEvent({
      actorId: sessionRecord.userId,
      action: "API_OTP_LOGIN_SUCCESS",
      targetType: "AUTH_SESSION",
      targetId: sessionRecord.id,
      ipAddress: ip,
      metadata: {
        email: sessionRecord.user.email,
        userAgent: request.headers.get("user-agent") || null,
      },
    });

    return apiOk(request, {
      token: tokenToReturn,
      tokenType: "Bearer",
      expiresAt: sessionRecord.expiresAt,
      inactivityTimeoutSeconds: Math.round(INACTIVITY_TIMEOUT_MS / 1000),
      user: sessionRecord.user,
      roles: roleInfo.roles,
      permissions: Array.from(roleInfo.permissions).sort(),
      isSuperAdmin: roleInfo.isSuperAdmin,
    });
  });
}
