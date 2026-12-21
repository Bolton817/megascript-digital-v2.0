import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { z } from "zod";
import {
  extractBearerTokenFromRequest,
  extractCookieTokenFromHeader,
  resolveSessionTokenFromRaw,
} from "../features/auth/session";
import {
  ApiHttpError,
  apiError,
  apiOk,
  getCorsHeadersForRequest,
  parseAllowedCorsOrigins,
  withApiErrorHandling,
} from "../features/auth/api-guard";
import { ForbiddenError, UnauthorizedError } from "../features/auth/rbac";
import { ProtectedAccountError } from "../features/auth/user-management";

const TEST_SECRET = "test-better-auth-secret-32-chars-minimum-1234";

function signToken(raw: string, secret: string, encoding: "base64url" | "base64" = "base64url") {
  const sig = crypto.createHmac("sha256", secret).update(raw).digest(encoding);
  return `${raw}.${sig}`;
}

describe("session token resolution & extraction", () => {
  it("accepts unsigned raw session tokens", () => {
    assert.equal(resolveSessionTokenFromRaw("abc123token", TEST_SECRET), "abc123token");
    assert.equal(resolveSessionTokenFromRaw("  abc123token  ", TEST_SECRET), "abc123token");
    assert.equal(resolveSessionTokenFromRaw("", TEST_SECRET), null);
    assert.equal(resolveSessionTokenFromRaw(null, TEST_SECRET), null);
  });

  it("verifies valid HMAC-SHA256 base64url and base64 signed tokens (including URL-encoded)", () => {
    const raw = "sess_raw_987654321";
    const signedUrl = signToken(raw, TEST_SECRET, "base64url");
    const signedStd = signToken(raw, TEST_SECRET, "base64");

    assert.equal(resolveSessionTokenFromRaw(signedUrl, TEST_SECRET), raw);
    assert.equal(resolveSessionTokenFromRaw(encodeURIComponent(signedUrl), TEST_SECRET), raw);
    assert.equal(resolveSessionTokenFromRaw(signedStd, TEST_SECRET), raw);
    assert.equal(resolveSessionTokenFromRaw(encodeURIComponent(signedStd), TEST_SECRET), raw);
  });

  it("rejects tampered signatures, wrong secrets, and malformed tokens", () => {
    const raw = "sess_raw_987654321";
    const signed = signToken(raw, TEST_SECRET, "base64url");
    assert.equal(resolveSessionTokenFromRaw(signed, "different-secret-value-32-chars-long"), null);
    assert.equal(resolveSessionTokenFromRaw(`${raw}.invalid_sig`, TEST_SECRET), null);
    assert.equal(resolveSessionTokenFromRaw(`${raw}.`, TEST_SECRET), null);
    assert.equal(resolveSessionTokenFromRaw(`.${raw}`, TEST_SECRET), null);
    assert.equal(resolveSessionTokenFromRaw("a.b.c", TEST_SECRET), null);
    assert.equal(resolveSessionTokenFromRaw("%E0%A4%A", TEST_SECRET), null);
  });

  it("extracts Bearer tokens case-insensitively and rejects other schemes", () => {
    const req1 = new Request("https://example.com/api/v1/master/me", {
      headers: { Authorization: "Bearer my-token-123" },
    });
    const req2 = new Request("https://example.com/api/v1/master/me", {
      headers: { authorization: "bearer   spaced-token  " },
    });
    const req3 = new Request("https://example.com/api/v1/master/me", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    const req4 = new Request("https://example.com/api/v1/master/me");

    assert.equal(extractBearerTokenFromRequest(req1), "my-token-123");
    assert.equal(extractBearerTokenFromRequest(req2), "spaced-token");
    assert.equal(extractBearerTokenFromRequest(req3), null);
    assert.equal(extractBearerTokenFromRequest(req4), null);
  });

  it("extracts Better Auth cookies preferring __Secure- prefix", () => {
    const header = "foo=bar; better-auth.session_token=legacy; __Secure-better-auth.session_token=secure_tok";
    assert.equal(extractCookieTokenFromHeader(header), "secure_tok");
    assert.equal(extractCookieTokenFromHeader("better-auth.session_token=plain_tok"), "plain_tok");
    assert.equal(extractCookieTokenFromHeader("foo=bar"), null);
    assert.equal(extractCookieTokenFromHeader(null), null);
  });
});

describe("CORS policy", () => {
  it("strips wildcards, trailing slashes, and whitespace", () => {
    const origins = parseAllowedCorsOrigins(" https://app.example.com/ , * , http://localhost:8081 ");
    assert.deepEqual(origins, ["https://app.example.com", "http://localhost:8081"]);
  });

  it("returns CORS headers only for exact allowlisted origins", () => {
    const allowlist = "https://app.megascriptdigital.co.ke, http://localhost:8081";

    const allowedReq = new Request("https://megascriptdigital.co.ke/api/v1/master/me", {
      headers: { Origin: "https://app.megascriptdigital.co.ke" },
    });
    const blockedReq = new Request("https://megascriptdigital.co.ke/api/v1/master/me", {
      headers: { Origin: "https://evil.example.com" },
    });
    const nativeReq = new Request("https://megascriptdigital.co.ke/api/v1/master/me");

    const allowedHeaders = getCorsHeadersForRequest(allowedReq, allowlist);
    assert.equal(allowedHeaders["Access-Control-Allow-Origin"], "https://app.megascriptdigital.co.ke");
    assert.equal(allowedHeaders["Vary"], "Origin");
    assert.ok(allowedHeaders["Access-Control-Allow-Headers"]?.includes("X-Vault-Reveal-Confirm"));

    assert.deepEqual(getCorsHeadersForRequest(blockedReq, allowlist), {});
    assert.deepEqual(getCorsHeadersForRequest(nativeReq, allowlist), {});
  });
});

describe("API response envelopes & error mapping", () => {
  it("wraps success and error payloads with no-store cache headers", async () => {
    const req = new Request("https://example.com/api/v1/master/overview");
    const okRes = apiOk(req, { count: 3 }, 201);
    assert.equal(okRes.status, 201);
    assert.ok(okRes.headers.get("cache-control")?.includes("no-store"));
    assert.deepEqual(await okRes.json(), { ok: true, data: { count: 3 } });

    const errRes = apiError(req, 400, "BAD_INPUT", "Invalid value", { field: "email" });
    assert.equal(errRes.status, 400);
    assert.deepEqual(await errRes.json(), {
      ok: false,
      error: { code: "BAD_INPUT", message: "Invalid value", details: { field: "email" } },
    });
  });

  it("maps domain errors to exact HTTP status codes and error codes", async () => {
    const req = new Request("https://example.com/api/v1/master/test");

    const r401 = await withApiErrorHandling(req, async () => {
      throw new UnauthorizedError("Expired session");
    });
    assert.equal(r401.status, 401);
    assert.equal((await r401.json()).error.code, "UNAUTHORIZED");

    const r403Perm = await withApiErrorHandling(req, async () => {
      throw new ForbiddenError("vault.reveal");
    });
    assert.equal(r403Perm.status, 403);
    assert.equal((await r403Perm.json()).error.code, "FORBIDDEN");

    const r403Prot = await withApiErrorHandling(req, async () => {
      throw new ProtectedAccountError();
    });
    assert.equal(r403Prot.status, 403);
    assert.equal((await r403Prot.json()).error.code, "PROTECTED_ACCOUNT");

    const rCustom = await withApiErrorHandling(req, async () => {
      throw new ApiHttpError(429, "RATE_LIMITED", "Too many requests");
    });
    assert.equal(rCustom.status, 429);
    assert.equal((await rCustom.json()).error.code, "RATE_LIMITED");

    const rZod = await withApiErrorHandling(req, async () => {
      z.object({ email: z.string().email() }).parse({ email: "not-an-email" });
      return apiOk(req, {});
    });
    assert.equal(rZod.status, 400);
    assert.equal((await rZod.json()).error.code, "VALIDATION_ERROR");
  });
});
