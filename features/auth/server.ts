import crypto from "crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP, bearer } from "better-auth/plugins";
import { db } from "@/server/db";
import { checkEmailAllowlisted } from "./allowlist";
import { sendEmail, formatOtpEmail } from "@/server/services/email";
import { logAuditEvent } from "@/server/services/audit";

function resolveBetterAuthSecret(): string {
  const configured = process.env.BETTER_AUTH_SECRET?.trim();
  if (configured) {
    return configured;
  }
  const isNextBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (process.env.NODE_ENV === "production" && !isNextBuildPhase) {
    throw new Error("BETTER_AUTH_SECRET must be configured in production.");
  }
  if (isNextBuildPhase) {
    console.warn(
      "[AUTH] BETTER_AUTH_SECRET is not set during build phase; using an ephemeral build-time placeholder. Ensure BETTER_AUTH_SECRET is configured in Netlify environment variables for runtime."
    );
  }
  return crypto.randomBytes(32).toString("hex");
}

const AUTH_SECRET = resolveBetterAuthSecret();

export function getBetterAuthSecret(): string {
  return AUTH_SECRET;
}

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: AUTH_SECRET,
  user: {
    additionalFields: {
      normalizedEmail: {
        type: "string",
        required: false,
      },
      displayName: {
        type: "string",
        required: false,
      },
      isProtected: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days max absolute
    updateAge: 60 * 15,          // 15 minutes throttle
    cookieCache: {
      enabled: false,            // Strictly disabled to enforce server-side session checks
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300, // 5 minutes validity
      async sendVerificationOTP({ email, otp, type }) {
        const normalized = email.toLowerCase().trim();
        const allowlistCheck = await checkEmailAllowlisted(normalized);

        if (!allowlistCheck.isAllowed) {
          console.warn(`[AUTH] Non-allowlisted email attempted sign-in OTP: ${normalized}`);
          await logAuditEvent({
            action: "OTP_REJECTED_UNLISTED_EMAIL",
            targetType: "AUTH",
            metadata: { attemptedEmail: normalized },
          });
          // Return cleanly without dispatching OTP to prevent email enumeration
          return;
        }

        // Format and send OTP email (via Brevo or dev logger)
        const emailContent = formatOtpEmail(otp);
        await sendEmail({
          to: normalized,
          subject: emailContent.subject,
          textContent: emailContent.textContent,
          htmlContent: emailContent.htmlContent,
        });

        await logAuditEvent({
          actorId: allowlistCheck.user?.id,
          action: "OTP_DISPATCHED",
          targetType: "AUTH",
          metadata: { email: normalized, type },
        });
      },
    }),
    bearer(),
  ],
});
