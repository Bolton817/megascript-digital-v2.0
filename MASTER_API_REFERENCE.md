# MegaScript Digital — Master Admin API Reference (`/api/v1/master/*`)

This reference documents the versioned REST API layer allowing any external companion app (Flutter, React Native/Expo, Swift, Kotlin, or desktop client) to connect to the MegaScript `/master` Operations Console without altering the web console or bypassing RBAC, encryption, or audit logs.

---

## 1. Base URL, Headers & CORS

- **Local Development:** `http://localhost:3000/api/v1/master`
- **Production:** `https://megascriptdigital.co.ke/api/v1/master`
- **Authentication Header:** `Authorization: Bearer <token>` (Better Auth signed session token; browser cookies are also supported for dual-mode compatibility).
- **Content Type:** `Content-Type: application/json` for all JSON request bodies.
- **Caching:** Every admin API response returns `Cache-Control: no-store, no-cache, must-revalidate, private` and `X-Content-Type-Options: nosniff`.
- **CORS (`APP_CORS_ALLOWED_ORIGINS`):** Native mobile apps do not need CORS. For web/desktop origins (e.g. Expo Web, Tauri, Capacitor), set a comma-separated allowlist in `APP_CORS_ALLOWED_ORIGINS`. Wildcard `*` is rejected.

---

## 2. Standard Response Envelopes

**Success (`200` / `201`):**
```json
{
  "ok": true,
  "data": { ... }
}
```

**Error (`400` / `401` / `403` / `404` / `409` / `429` / `500`):**
```json
{
  "ok": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Forbidden: Missing required permission [vault.reveal]",
    "details": ...
  }
}
```

Common error codes: `INVALID_JSON`, `VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_OTP`, `FORBIDDEN`, `PROTECTED_ACCOUNT`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `REVEAL_CONFIRMATION_REQUIRED`, `INTERNAL_ERROR`.

---

## 3. Authentication & Session Workflow

MegaScript uses passwordless **6-digit email OTP** restricted to the `AllowlistedEmail` table, backed by PostgreSQL sessions with a **15-minute server-side inactivity timeout** (`INACTIVITY_TIMEOUT_MS = 900s`).

1. **Request OTP:** `POST /api/v1/master/auth/otp/request`
   - Body: `{ "email": "admin@example.com" }`
   - Always returns a non-enumerating `200` response (rate limited per IP and email).
2. **Verify OTP & Obtain Bearer Token:** `POST /api/v1/master/auth/otp/verify`
   - Body: `{ "email": "admin@example.com", "otp": "123456" }`
   - Returns `{ token, tokenType: "Bearer", expiresAt, inactivityTimeoutSeconds, user, roles, permissions, isSuperAdmin }`.
   - Store `token` in the OS secure keystore (iOS Keychain / Android Keystore / SecureStore).
3. **Bootstrap App Permissions:** `GET /api/v1/master/me`
   - Returns the active user, session metadata, roles, full permission array, and UI capability flags (`canAccessVault`, `canRevealVault`, `canAccessFinances`, `canManageUsers`).
4. **Keep Active Sessions Alive:** `POST /api/v1/master/auth/heartbeat` (or legacy `POST /api/auth/session/heartbeat`)
   - Call periodically (e.g., every 5 minutes) while the user is actively interacting with the app.
5. **Sign Out (Revoke DB Session):** `POST /api/v1/master/auth/logout`
   - Deletes the session row from PostgreSQL immediately and writes an audit event.

> **Mobile UX tip:** If any call returns `401 UNAUTHORIZED`, clear the stored token and prompt the user to sign in again with email OTP. Always respect the `inactivityTimeoutSeconds` returned by `/me` and `/auth/otp/verify`.

---

## 4. Complete Endpoint Catalog

### Auth, Identity & Notifications

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/master/auth/otp/request` | Public (rate-limited) | Dispatches 6-digit OTP to allowlisted admins |
| `POST` | `/api/v1/master/auth/otp/verify` | Public (rate-limited) | Verifies OTP and issues signed Bearer token |
| `POST` | `/api/v1/master/auth/heartbeat` | Authenticated | Extends 15m idle session window |
| `POST` | `/api/v1/master/auth/logout` | Authenticated | Revokes session immediately |
| `GET` | `/api/v1/master/me` | Authenticated | Profile, roles, permissions & capability flags |
| `GET` | `/api/v1/master/notifications` | Authenticated | `?limit=25&unreadOnly=0\|1` |
| `PATCH` | `/api/v1/master/notifications/[id]/read` | Authenticated | Marks single alert as read |
| `POST` | `/api/v1/master/notifications/read-all` | Authenticated | Marks all visible alerts as read |

### Executive Overview & Analytics

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/overview` | `dashboard.read` | `?days=30` (1–365) |
| `GET` | `/api/v1/master/analytics` | `analytics.read` | `?timeframe=24h\|7d\|30d\|90d` |
| `GET` | `/api/v1/master/analytics/export` | `analytics.export` | `?format=csv\|json&days=30&envelope=0\|1` |

### CRM Leads & Attachments

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/leads` | `leads.read` | `?status=&search=&service=&enquiryType=&page=1&pageSize=20&includeMetrics=1&includeReporting=0&timeframeDays=30` |
| `GET` | `/api/v1/master/leads/export` | `leads.export` | `?format=csv\|json&anonymize=0\|1&status=&timeframeDays=&envelope=0\|1` |
| `GET` | `/api/v1/master/leads/[id]` | `leads.read` | Full lead detail, notes, events, attachments |
| `PATCH` | `/api/v1/master/leads/[id]` | `leads.manage` | Body: `{ status?, assignedUserId? }` |
| `POST` | `/api/v1/master/leads/[id]/notes` | `leads.manage` | Body: `{ note, isInternal? }` |
| `GET` | `/api/master/leads/[id]/attachments/[attachmentId]` | `leads.read` | Upgraded dual-mode (Cookie + Bearer) private file download |

### Finances & Records

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/finances/overview` | `finances.read` | Projects, totals, payments & documents summary |
| `GET` / `PATCH` | `/api/v1/master/finances/profile` | `finances.read` / `finances.manage` | Company billing profile |
| `POST` | `/api/v1/master/finances/projects` | `finances.manage` | Create financial project |
| `GET` / `PATCH` / `DELETE` | `/api/v1/master/finances/projects/[id]` | `finances.read` / `finances.manage` | `PATCH` accepts `{ status }` or full update payload |
| `GET` / `POST` | `/api/v1/master/finances/payments` | `finances.read` / `finances.manage` | Paginated list / record payment |
| `PATCH` / `DELETE` | `/api/v1/master/finances/payments/[id]` | `finances.manage` | Update or delete payment |
| `GET` / `POST` | `/api/v1/master/finances/documents` | `finances.read` / `finances.manage` | Paginated list / create invoice, receipt, or notice |
| `PATCH` / `DELETE` | `/api/v1/master/finances/documents/[id]` | `finances.manage` | `PATCH` accepts `{ status, projectId? }` or full update |
| `GET` | `/api/master/finances/documents/[id]/pdf` | `finances.read` | Upgraded dual-mode (Cookie + Bearer) PDF stream (`?download=1`) |

### Client Credentials Vault *(High-Sensitivity)*

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/master/vault/projects` | `vault.read` / `vault.manage` | `?search=&status=` (secrets always masked) |
| `GET` / `PATCH` / `DELETE` | `/api/v1/master/vault/projects/[id]` | `vault.read` / `vault.manage` | Project file detail & metadata |
| `POST` | `/api/v1/master/vault/projects/[id]/entries` | `vault.manage` | Add entry |
| `POST` | `/api/v1/master/vault/projects/[id]/entries/bulk-import` | `vault.manage` | Body: `{ items: [...] }` |
| `PATCH` | `/api/v1/master/vault/projects/[id]/entries/reorder` | `vault.manage` | Body: `{ orderedIds: [...] }` |
| `POST` | `/api/v1/master/vault/projects/[id]/export` | `vault.read` (+ `vault.reveal` if `includeSecrets: true`) | Requires confirmation + rate limit when exporting secrets |
| `PATCH` / `DELETE` | `/api/v1/master/vault/entries/[id]` | `vault.manage` | Edit or delete vault variable |
| `POST` | `/api/v1/master/vault/entries/[id]/reveal` | `vault.reveal` (rate-limited) | **Requires** `X-Vault-Reveal-Confirm: true` header or `{ "confirmReveal": true }` body |
| `POST` | `/api/v1/master/vault/rotate-keys` | `vault.manage` + `vault.reveal` | Rate-limited (5/hr) zero-downtime key rotation |

> **Mobile Security Requirements for Vault:** Gate reveal/export behind OS biometrics before sending `X-Vault-Reveal-Confirm: true`, disable screenshots/app-switcher previews (`FLAG_SECURE` on Android / blur overlay on iOS), never cache decrypted values on disk, and auto-clear clipboard copies.

### CMS Content Management

All CMS writes automatically trigger Next.js `revalidatePath()` so changes made from the app appear immediately on the live website.

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/content/summary` | `content.read` | Counts & recent revisions |
| `GET` | `/api/v1/master/content/services` | `content.read` | All services |
| `PATCH` | `/api/v1/master/content/services/[id]` | `services.manage` | Body: `{ status }` |
| `GET` | `/api/v1/master/content/products` | `content.read` | All products |
| `PATCH` | `/api/v1/master/content/products/[id]` | `products.manage` | Body: `{ status?, outboundUrl? }` |
| `GET` | `/api/v1/master/content/portfolio` | `content.read` | All portfolio projects |
| `PATCH` | `/api/v1/master/content/portfolio/[id]` | `portfolio.manage` | Body: `{ status?, isFeatured? }` |
| `GET` | `/api/v1/master/content/testimonials` | `content.read` | All testimonials |
| `PATCH` | `/api/v1/master/content/testimonials/[id]` | `testimonials.manage` | Body: `{ isApproved }` |
| `GET` | `/api/v1/master/content/blog` | `content.read` | All blog posts |
| `PATCH` | `/api/v1/master/content/blog/[id]` | `content.publish` | Body: `{ status }` |
| `POST` | `/api/v1/master/content/revisions/[id]/rollback` | `content.rollback` | Restore revision snapshot |

### Tony AI Assistant

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/conversations` | `chat.read` | `?status=&search=&page=1&pageSize=15` |
| `GET` / `PATCH` | `/api/v1/master/conversations/[id]` | `chat.read` / `chat.manage` | `GET` logs `VIEW_CONVERSATION_TRANSCRIPT`; `PATCH` updates `{ status }` |
| `GET` / `POST` | `/api/v1/master/tony/prompts` | `ai.configure` | List versions + immutable guardrails / create version |
| `POST` | `/api/v1/master/tony/prompts/[id]/activate` | `ai.configure` | Activate or rollback prompt version |
| `GET` / `PATCH` | `/api/v1/master/tony/providers` | `ai.configure` | Masked settings & telemetry / update encrypted config |
| `POST` | `/api/v1/master/tony/providers/switch` | `ai.configure` | Body: `{ provider }` |
| `POST` | `/api/v1/master/tony/providers/test` | `ai.configure` | Body: `{ provider, modelId, testPrompt }` |
| `POST` | `/api/v1/master/tony/providers/regression` | `ai.configure` | Body: `{ provider }` (4-case evaluation suite) |

### Newsletter & Subscribers

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/newsletter/metrics` | `newsletter.read` | `?days=90` |
| `GET` / `POST` | `/api/v1/master/newsletter/campaigns` | `newsletter.read` / `newsletter.manage` | `?status=&page=1&pageSize=20` |
| `GET` / `PATCH` / `DELETE` | `/api/v1/master/newsletter/campaigns/[id]` | `newsletter.read` / `newsletter.manage` | Campaign CRUD |
| `POST` | `/api/v1/master/newsletter/campaigns/[id]/actions` | `newsletter.manage` / `newsletter.send` | `{ action: "test" \| "schedule" \| "cancel" \| "send", ... }` |
| `GET` | `/api/v1/master/newsletter/subscribers` | `newsletter.read` | `?status=&search=&page=1&pageSize=20` |
| `POST` | `/api/v1/master/newsletter/subscribers/unsubscribe` | `newsletter.manage` | Body: `{ email }` |
| `GET` | `/api/newsletter/export` | `newsletter.read` | Upgraded dual-mode (Cookie + Bearer) CSV export |

### Integrations, Privacy (KDPA 2019) & Users

| Method | Path | Permission | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/master/integrations` | `integrations.read` | 7-provider registry & status |
| `GET` / `PUT` / `DELETE` | `/api/v1/master/integrations/[provider]` | `integrations.read` / `integrations.manage` | Provider: `GA4`, `SEARCH_CONSOLE`, `GOOGLE_BUSINESS`, `META`, `BREVO`, `GEMINI`, `DEEPSEEK` |
| `POST` | `/api/v1/master/integrations/[provider]/test` | `integrations.manage` | Body: `{ credentials, isMock? }` |
| `POST` | `/api/v1/master/integrations/[provider]/sync` | `integrations.manage` | Triggers provider sync |
| `GET` | `/api/v1/master/privacy/requests` | `security.manage` | `?status=&search=&page=1&limit=20` |
| `GET` | `/api/v1/master/privacy/match` | `security.manage` | `?email=` cross-table requester data match |
| `PATCH` | `/api/v1/master/privacy/requests/[id]` | `security.manage` | Body: `{ status, outcomeDetails?, assignedTo? }` |
| `GET` | `/api/v1/master/users` | `users.read` | Admin accounts, roles, allowlist & active session counts |
| `PATCH` | `/api/v1/master/users/[id]` | `users.manage` | Body: `{ role?, status? }` (protects immutable Super Admin) |
| `DELETE` | `/api/v1/master/users/allowlist` | `users.manage` | `?email=` or body `{ email }` (protects immutable Super Admin) |

---

## 5. Production Readiness Reminders

- **Rate limiting:** `lib/rate-limit.ts` currently uses in-memory `Map` storage that resets across serverless cold starts. Back it with Upstash Redis or PostgreSQL before heavy production mobile traffic.
- **Long-running actions:** `send` on newsletter campaigns and `/tony/providers/regression` run synchronously inside the HTTP handler. For large subscriber lists on Netlify serverless functions, consider moving campaign dispatch to a background queue / scheduled function.
- **Existing audit items:** See [SYSTEM_AUDIT.md](file:///c:/Users/admin/Desktop/antigravity%20projects/Megascript%20NEW%20Website/SYSTEM_AUDIT.md) for configuring live `SUPABASE_*`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `BREVO_WEBHOOK_SECRET`, and GA4/GSC API syncs.
