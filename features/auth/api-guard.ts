import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import {
  ForbiddenError,
  UnauthorizedError,
  hasAnyPermission,
  hasPermission,
} from "./rbac";
import { getSessionFromRequest } from "./session";
import {
  ProtectedAccountError,
  UserManagementError,
} from "./user-management";
import { logAuditEvent } from "@/server/services/audit";

export class ApiHttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Parses comma-separated CORS origins from APP_CORS_ALLOWED_ORIGINS.
 * Wildcard "*" is strictly disallowed for credentialed admin endpoints.
 */
export function parseAllowedCorsOrigins(raw?: string): string[] {
  const source = raw ?? process.env.APP_CORS_ALLOWED_ORIGINS ?? "";
  return source
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter((entry) => entry.length > 0 && entry !== "*");
}

/**
 * Builds strict CORS headers only when the request Origin matches an allowlisted origin.
 * Native mobile apps (no Origin header) do not need CORS headers.
 */
export function getCorsHeadersForRequest(
  request: Request,
  allowedOriginsRaw?: string
): Record<string, string> {
  const origin = request.headers.get("origin")?.trim().replace(/\/+$/, "");
  if (!origin) {
    return {};
  }

  const allowed = parseAllowedCorsOrigins(allowedOriginsRaw);
  if (!allowed.includes(origin)) {
    return {};
  }

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Vault-Reveal-Confirm",
    "Access-Control-Expose-Headers": "set-auth-token, Content-Disposition",
    Vary: "Origin",
  };
}

/**
 * Standard no-store security + optional strict CORS headers for /api/v1/master/* responses.
 */
export function getAdminApiSecurityHeaders(
  request: Request,
  allowedOriginsRaw?: string
): Record<string, string> {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
    ...getCorsHeadersForRequest(request, allowedOriginsRaw),
  };
}

export function apiOk<T>(request: Request, data: T, status = 200): NextResponse {
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: getAdminApiSecurityHeaders(request),
    }
  );
}

export function apiError(
  request: Request,
  status: number,
  code: string,
  message: string,
  details?: unknown
): NextResponse {
  const errorPayload: { code: string; message: string; details?: unknown } = {
    code,
    message,
  };
  if (details !== undefined) {
    errorPayload.details = details;
  }

  return NextResponse.json(
    { ok: false, error: errorPayload },
    {
      status,
      headers: getAdminApiSecurityHeaders(request),
    }
  );
}

/**
 * Validates either an Authorization Bearer token or Better Auth cookie on an API request.
 * Throws UnauthorizedError if missing, invalid, inactive, or expired by the 15m idle policy.
 */
export async function requireApiAuth(
  request: Request,
  options: { isQualifyingActivity?: boolean } = {}
) {
  const result = await getSessionFromRequest(request, {
    isQualifyingActivity: options.isQualifyingActivity ?? true,
  });

  if (!result.valid || !result.user || !result.session) {
    throw new UnauthorizedError(
      result.reason === "INACTIVITY_TIMEOUT"
        ? "Session expired due to 15 minutes of inactivity"
        : result.reason === "USER_INACTIVE"
        ? "Administrator account is not active"
        : "Valid administrator session required"
    );
  }

  return {
    session: result.session,
    user: result.user,
  };
}

/**
 * Authenticates the API request and verifies a required RBAC permission key.
 * Logs an immutable audit event on permission denial.
 */
export async function requireApiPermission(
  request: Request,
  permissionKey: string,
  options: { isQualifyingActivity?: boolean } = {}
) {
  const { session, user } = await requireApiAuth(request, options);
  const allowed = await hasPermission(user.id, permissionKey);

  if (!allowed) {
    await logAuditEvent({
      actorId: user.id,
      action: "UNAUTHORIZED_ACCESS_ATTEMPT",
      targetType: "RBAC_PERMISSION",
      targetId: permissionKey,
      ipAddress:
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        null,
      metadata: {
        userEmail: user.email,
        missingPermission: permissionKey,
        via: "REST_API",
      },
    });

    throw new ForbiddenError(permissionKey);
  }

  return { session, user };
}

/**
 * Authenticates the API request and verifies at least one of the given RBAC permission keys.
 */
export async function requireApiAnyPermission(
  request: Request,
  permissionKeys: string[],
  options: { isQualifyingActivity?: boolean } = {}
) {
  const { session, user } = await requireApiAuth(request, options);
  const allowed = await hasAnyPermission(user.id, permissionKeys);

  if (!allowed) {
    await logAuditEvent({
      actorId: user.id,
      action: "UNAUTHORIZED_ACCESS_ATTEMPT",
      targetType: "RBAC_PERMISSION",
      targetId: permissionKeys.join("|"),
      ipAddress:
        request.headers.get("x-forwarded-for") ||
        request.headers.get("x-real-ip") ||
        null,
      metadata: {
        userEmail: user.email,
        missingPermissions: permissionKeys,
        via: "REST_API",
      },
    });

    throw new ForbiddenError(permissionKeys.join(" or "));
  }

  return { session, user };
}

/**
 * Parses and validates a JSON request body using a Zod schema, returning its inferred output type.
 */
export async function parseJsonBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S
): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiHttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiHttpError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Invalid request payload.",
      parsed.error.issues
    );
  }

  return parsed.data as z.output<S>;
}

/**
 * Parses integer query parameter with bounds.
 */
export function parseIntQueryParam(
  value: string | null,
  fallback: number,
  min: number,
  max: number
): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

/**
 * Standard error-to-JSON mapper for /api/v1/master/* route handlers.
 */
export async function withApiErrorHandling(
  request: Request,
  handler: () => Promise<Response>
): Promise<Response> {
  try {
    return await handler();
  } catch (err: unknown) {
    if (err instanceof ApiHttpError) {
      return apiError(request, err.status, err.code, err.message, err.details);
    }

    if (err instanceof UnauthorizedError) {
      return apiError(request, 401, "UNAUTHORIZED", err.message);
    }

    if (err instanceof ForbiddenError) {
      return apiError(request, 403, "FORBIDDEN", err.message);
    }

    if (err instanceof ProtectedAccountError) {
      return apiError(request, 403, "PROTECTED_ACCOUNT", err.message);
    }

    if (err instanceof UserManagementError) {
      const lower = err.message.toLowerCase();
      if (lower.includes("unauthorized")) {
        return apiError(request, 403, "FORBIDDEN", err.message);
      }
      if (lower.includes("not found")) {
        return apiError(request, 404, "NOT_FOUND", err.message);
      }
      return apiError(request, 400, "USER_MANAGEMENT_ERROR", err.message);
    }

    if (err instanceof ZodError) {
      return apiError(
        request,
        400,
        "VALIDATION_ERROR",
        err.issues[0]?.message || "Invalid request payload.",
        err.issues
      );
    }

    const prismaCode = getPrismaErrorCode(err);
    if (prismaCode === "P2025") {
      return apiError(request, 404, "NOT_FOUND", "Requested record was not found.");
    }
    if (prismaCode === "P2002") {
      return apiError(
        request,
        409,
        "CONFLICT",
        "A record with the same unique identifier already exists."
      );
    }

    const message = err instanceof Error ? err.message : "An unexpected error occurred.";
    const lower = message.toLowerCase();

    if (lower.includes("not found")) {
      return apiError(request, 404, "NOT_FOUND", message);
    }

    console.error("[MASTER_API_ERROR]", request.method, request.url, err);
    return apiError(
      request,
      500,
      "INTERNAL_ERROR",
      "Internal server error processing request."
    );
  }
}
