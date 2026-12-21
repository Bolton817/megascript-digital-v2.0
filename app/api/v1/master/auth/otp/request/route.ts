import { z } from "zod";
import { auth } from "@/features/auth/server";
import {
  ApiHttpError,
  apiOk,
  parseJsonBody,
  withApiErrorHandling,
} from "@/features/auth/api-guard";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const requestOtpSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
});

export async function POST(request: Request) {
  return withApiErrorHandling(request, async () => {
    const { email } = await parseJsonBody(request, requestOtpSchema);
    const normalizedEmail = email.toLowerCase();

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const ipLimit = checkRateLimit(`api-otp-req:ip:${ip}`, 10, 10 * 60 * 1000);
    if (!ipLimit.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Too many verification code requests. Please try again later.",
        { retryAfterMs: ipLimit.resetMs }
      );
    }

    const emailLimit = checkRateLimit(
      `api-otp-req:email:${normalizedEmail}`,
      5,
      10 * 60 * 1000
    );
    if (!emailLimit.success) {
      throw new ApiHttpError(
        429,
        "RATE_LIMITED",
        "Too many verification code requests for this email. Please wait before retrying.",
        { retryAfterMs: emailLimit.resetMs }
      );
    }

    // Better Auth sendVerificationOTP invokes our allowlist check and suppresses email for unlisted addresses.
    await auth.api.sendVerificationOTP({
      body: {
        email: normalizedEmail,
        type: "sign-in",
      },
      headers: request.headers,
    });

    return apiOk(request, {
      sent: true,
      expiresInSeconds: 300,
      message:
        "If this address is registered on the administrator allowlist, a 6-digit verification code has been dispatched.",
    });
  });
}
