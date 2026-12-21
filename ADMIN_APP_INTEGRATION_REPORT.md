# MegaScript Digital — Companion / Admin App Integration Report

**Date:** 2026-12-20  
**Project:** MegaScript Digital Platform & `/master` Operations Console  
**Stack:** Next.js 14.2 (App Router) · TypeScript (Strict) · Prisma 6.4 · Supabase PostgreSQL · Better Auth `1.7.28` · Netlify (`@netlify/plugin-nextjs`)

---

## Executive Verdict

| Question | Answer | Summary |
| :--- | :--- | :--- |
| **Can the current setup connect directly to a native app today?** | **No** | Out of **21** HTTP route handlers in `app/api/`, only **3** are admin-specific (`GET`-only PDF/attachment/CSV downloads), and authentication is strictly browser-cookie-only. All other admin reads and all **68** admin mutations rely on Next.js React Server Components (RSC) and `"use server"` Server Actions, which external mobile/desktop apps cannot reliably consume. |
| **Is it possible to connect an app?** | **Yes — cleanly and with low friction** | The codebase already separates most business logic into `server/services/*` (**43** files), Zod schemas in `lib/validations/*`, a **5-role / 35-permission** RBAC layer in `features/auth/rbac.ts`, and immutable `AuditLog` tracking. Better Auth `1.7.28` already bundles a built-in `bearer` plugin (`better-auth/plugins`). Adding a thin `/api/v1/master/*` REST adapter layer exposes the console to any app without duplicating business logic. |
| **Is it advisable, and will it ruin anything?** | **Advisable (additively), and it will NOT ruin anything** | Adding `/api/v1/master/*` routes on top of `server/services/*` leaves the public marketing site, SEO, and existing `/master` web console untouched—provided you follow the 6 guardrails in Section 5 (never connect the app directly to Supabase PostgreSQL, never delete/rewrite the web console's Server Actions, and properly handle rate limiting, Vault secrets, idle timeouts, and Netlify serverless limits). |

---

## 1. Complete Audit of Existing HTTP Endpoints (`app/api/` — 21 Route Handlers)

Every `route.ts` handler currently in `app/api/` is categorized below by audience, HTTP method, authentication model, and external app usability.

### A. Admin-Specific Endpoints (3 of 21 — Read-Only Downloads, Cookie-Gated)

| Endpoint | Method(s) | Auth / Permission | File Path | App Usability Today |
| :--- | :--- | :--- | :--- | :--- |
| `/api/master/finances/documents/[id]/pdf` | `GET` | Cookie (`finances.read`, audit-logged) | `app/api/master/finances/documents/[id]/pdf/route.ts` | **Partial** — returns PDF stream; requires Bearer auth support |
| `/api/master/leads/[id]/attachments/[attachmentId]` | `GET` | Cookie (`leads.read`) | `app/api/master/leads/[id]/attachments/[attachmentId]/route.ts` | **Partial** — streams private Supabase Storage file; requires Bearer auth support |
| `/api/newsletter/export` | `GET` | Cookie (`newsletter.read`) | `app/api/newsletter/export/route.ts` | **Partial** — returns CSV download; requires Bearer auth support |

> **Gap:** There are **zero** JSON CRUD REST endpoints for any `/master` module (Overview, Analytics, CMS, Leads, Vault, Finances, Tony AI, Newsletter, Integrations, or Privacy).

### B. Authentication, Preview & Dev Endpoints (6 of 21)

| Endpoint | Method(s) | Auth / Purpose | File Path | App Usability Today |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth/[...all]` | `GET`, `POST` | Better Auth catch-all (email OTP send/verify/sign-out) | `app/api/auth/[...all]/route.ts` | **Cookie-only** — `bearer()` plugin is not yet enabled in `features/auth/server.ts` |
| `/api/auth/session/heartbeat` | `POST` | Extends 15-minute idle session window | `app/api/auth/session/heartbeat/route.ts` | **Cookie-only** — reads `better-auth.session_token` cookies only |
| `/api/preview` | `GET` | Enables Next.js Draft Mode (`PREVIEW_SECRET` or editor cookie) | `app/api/preview/route.ts` | Web-only |
| `/api/preview/disable` | `GET` | Disables Next.js Draft Mode | `app/api/preview/disable/route.ts` | Web-only |
| `/api/dev/auth/latest-otp` | `GET` | Dev OTP helper (`403` in production) | `app/api/dev/auth/latest-otp/route.ts` | Local dev only |
| `/api/dev/auth/quick-login` | `POST` | Dev 1-click login helper (`403` in production) | `app/api/dev/auth/quick-login/route.ts` | Local dev only |

### C. Public Website, Webhook & Health Endpoints (12 of 21 — Not Admin Endpoints)

| Endpoint | Method(s) | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Database & environment health check |
| `/api/contact` | `POST` | Public enquiry wizard / lead submission |
| `/api/contact/upload` | `POST` | Public enquiry file upload |
| `/api/newsletter/subscribe` | `POST` | Public newsletter double opt-in signup |
| `/api/newsletter/confirm` | `GET` | Double opt-in email confirmation redirect |
| `/api/newsletter/unsubscribe` | `GET`, `POST` | Signed-token unsubscribe handler |
| `/api/tony/chat` | `POST` | Public Tony AI chat message endpoint |
| `/api/tony/conversation` | `GET`, `POST` | Public Tony AI visitor conversation session |
| `/api/search` | `GET` | Public published-content search |
| `/api/analytics/config` | `GET` | Public analytics measurement IDs |
| `/api/analytics/event` | `POST` | Public first-party telemetry ingestion |
| `/api/webhooks/brevo` | `POST` | Inbound Brevo delivery/bounce/spam webhook |

---

## 2. Complete `/master` Interface Tab & Function Coverage Matrix

The `/master` console has **8 sidebar navigation groups**, **17 sidebar links** (defined in `components/admin/MasterSidebarContent.tsx`), and **26 `page.tsx` routes** (24 console routes + `/master` redirect + `/master/login`). Mutations are handled by **67 exported admin Server Actions** across 12 files in `server/actions/` plus **1 inline Server Action** inside `app/(admin)/master/conversations/[id]/page.tsx` (**68 admin actions total**, alongside 1 public action `submitPrivacyRequestAction` in `server/actions/privacy.ts`).

| Group / Tab | Web Route(s) | Current Read Mechanism | Current Write Mechanism (`server/actions/*`) | Required RBAC Permission(s) | Existing REST Endpoint | `/api/v1/master/*` Readiness |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Executive — Operations Overview** | `/master/overview` | RSC → `server/services/overview/index.ts` | `notifications.ts` (3 header alert actions) | `requireAuthOrRedirect` / `dashboard.read` | None | **Drop-in Ready** |
| **Executive — Traffic & Lead Analytics** | `/master/analytics` | RSC → `server/services/analytics/dashboard.ts` | `analytics.ts` (1 action), `export.ts` (`exportAnalyticsAction`) | `analytics.read`, `analytics.export` | None | **Drop-in Ready** |
| **CMS — Content Hub** | `/master/content` | RSC → **direct `db.*` counts** in `page.tsx` | `cms.ts` (`rollbackRevisionAction`) | `content.read`*, `content.rollback` | None | **Small Refactor First** — extract `getContentHubSummary()` |
| **CMS — Services Catalog** | `/master/content/services` | RSC → `server/services/cms/services.ts` | `cms.ts` (`toggleServiceStatusAction`) | `content.read`*, `services.manage` | None | **Drop-in Ready** (add RSC RBAC guard) |
| **CMS — Product Showcase** | `/master/content/products` | RSC → `server/services/cms/products.ts` | `cms.ts` (`toggleProductStatusAction`, `updateProductOutboundUrlAction`) | `content.read`*, `products.manage` | None | **Drop-in Ready** (add RSC RBAC guard) |
| **CMS — Client Portfolio** | `/master/content/portfolio` | RSC → `server/services/cms/portfolio.ts` | `cms.ts` (`togglePortfolioStatusAction`, `togglePortfolioFeaturedAction`) | `content.read`*, `portfolio.manage` | None | **Drop-in Ready** (add RSC RBAC guard) |
| **CMS — Client Testimonials** | `/master/content/testimonials` | RSC → `server/services/cms/testimonials.ts` | `cms.ts` (`toggleTestimonialApprovalAction`) | `content.read`*, `testimonials.manage` | None | **Drop-in Ready** (add RSC RBAC guard) |
| **CMS — Blog (action only)** | *(no `/master` page yet)* | `server/services/cms/blog.ts` | `cms.ts` (`toggleBlogPostStatusAction`) | `content.publish` | None | **Drop-in Ready** |
| **CRM — Leads & Inquiries** | `/master/leads`, `/master/leads/[id]` | RSC → `server/services/crm/leads.ts`, `reporting.ts` | `leads.ts` (3: status, assign, note), `export.ts` (`exportLeadsAction`) | `leads.read`, `leads.manage`, `leads.export` | **Partial** (`GET` attachment download) | **Drop-in Ready** |
| **Client Ops — Client Vault** | `/master/vault`, `/master/vault/[id]` | RSC → `server/services/vault/index.ts`, `vault-encryption.ts` | `vault.ts` (11: project/entry CRUD, bulk import, reveal, reorder, export, key rotation) | `vault.read`, `vault.manage`, `vault.reveal` | None | **Drop-in Ready** (High-Sensitivity mobile rules required) |
| **Client Ops — Finances & Records** | `/master/finances`, `/master/finances/projects/[id]` | RSC → `server/services/finances/index.ts`, `pdf.ts` | `finances.ts` (14: project CRUD/status, payment CRUD/list, doc CRUD/status/list, profile) | `finances.read`, `finances.manage` | **Partial** (`GET` document PDF) | **Drop-in Ready** |
| **Tony AI — Chat Conversations** | `/master/conversations`, `/master/conversations/[id]` | RSC → `server/services/tony/conversation.ts` (writes `VIEW_CONVERSATION_TRANSCRIPT` audit log) | Inline `handleStatusChange` action in `[id]/page.tsx` (1) | `chat.read`, `chat.manage` | None | **Drop-in Ready** |
| **Tony AI — Prompts & Safety** | `/master/tony/prompts` | RSC → `server/services/tony/prompt.ts` | `tony-prompts.ts` (3: list, create, activate) | `ai.configure` | None | **Drop-in Ready** |
| **Tony AI — AI Providers & Models** | `/master/tony/providers` | `tony-providers.ts` (`getAIProviderSettings`) | `tony-providers.ts` (5: settings, update, switch, synthetic test, regression suite) | `ai.configure` | None | **Small Refactor First** — extract logic from 511-line action file |
| **Audience — Newsletter & Campaigns** | `/master/newsletter`, `/campaigns`, `/campaigns/new`, `/campaigns/[id]` | RSC → `server/services/newsletter/campaigns.ts`, `campaign-analytics.ts` | `newsletter.ts` (7: create, update, delete, test, schedule, cancel, sendNow) | `newsletter.read`, `newsletter.manage`, `newsletter.send` | None | **Drop-in Ready** (watch serverless timeout on `sendCampaignNow`) |
| **Audience — Subscribers** | `/master/newsletter/subscribers` | RSC → `server/services/newsletter/subscribers.ts` | `newsletter.ts` (`unsubscribeSubscriberAction`) | `newsletter.read`, `newsletter.manage` | **Partial** (`GET` CSV export) | **Drop-in Ready** |
| **Platform — Integration Centre** | `/master/integrations` | RSC → `server/services/integrations/*` | `integrations.ts` (6: overview, details, test, save, sync, disconnect) | `integrations.read`, `integrations.manage` | None | **Drop-in Ready** (GA4/GSC syncs are still static/mock) |
| **Trust — Privacy Requests (KDPA)** | `/master/privacy` | RSC → `server/services/privacy/index.ts` | `privacy.ts` (3 admin: list, data match, status update) | `security.manage` | None | **Drop-in Ready** |

*\*Note on CMS server-side guards:* All 5 pages under `app/(admin)/master/content/` currently rely solely on `middleware.ts` checking for cookie **presence** and do **not** call `requirePermission("content.read")` inside the Server Component itself. Every new `/api/v1/master/*` route must enforce explicit RBAC checks, and adding `requirePermission("content.read")` to those 5 RSC pages is recommended as a quick hardening fix.

### Cross-Cutting & Bonus Ready Services

| Module | Existing Code | Value for an App |
| :--- | :--- | :--- |
| **Alert Center (`AdminAlertCenter`)** | `server/actions/notifications.ts` (3 actions) + `server/services/notifications/index.ts` | Ready-made backend for an in-app notification inbox and future mobile push notifications (new leads, privacy requests, handoff flags). |
| **User & Allowlist Management** *(No Web UI Yet)* | `features/auth/user-management.ts` (`listAdminUsers`, `updateUserRole`, `updateUserStatus`, `removeUserFromAllowlist` with immutable Super Admin guard) | Can be exposed directly via `/api/v1/master/users/*` so admins can manage allowlisted accounts and revoke sessions from the app or web. |

---

## 3. Why Next.js Server Actions & Current Auth Cannot Be Used Directly by an App

1. **Server Actions (`"use server"`) are an internal Next.js RPC protocol.**  
   Next.js compiles Server Actions with build-hashed `Next-Action` header IDs, React Flight serialization payloads, and `Origin`/`Host` CSRF validation. Calling them from Flutter, React Native, Swift, or Kotlin breaks across deployments and has no stable JSON contract or OpenAPI schema.
2. **Authentication is strictly cookie-only.**  
   `getSessionFromRequestCookies()` in `features/auth/session.ts` and `POST /api/auth/session/heartbeat` only inspect `better-auth.session_token` / `__Secure-better-auth.session_token` cookies via `cookies()`. There is no `Authorization: Bearer <token>` parsing anywhere in the auth pipeline.
3. **Better Auth's `bearer()` plugin is installed but not enabled.**  
   `features/auth/server.ts` configures `better-auth@1.7.28` with only `emailOTP()`. The official `bearer` plugin already exists inside `node_modules/better-auth/dist/plugins/bearer` and can be enabled with minimal change.
4. **Hard 15-minute server-side inactivity timeout.**  
   `validateSessionWithInactivity()` in `features/auth/session.ts` deletes the `Session` row from PostgreSQL when `now - lastActivityAt > 15 * 60 * 1000`. That is strong security for shared desktop browsers, but on mobile phones it will force frequent 6-digit email OTP re-logins unless paired with an intentional mobile session/refresh and biometric unlock design.
5. **Security headers block iframe embedding and omit CORS.**  
   Both `next.config.mjs` and `netlify.toml` enforce `X-Frame-Options: DENY` and `Content-Security-Policy: ... frame-ancestors 'none'`. This blocks iframe-based hybrid shells (though top-level WebView/PWA works), and there are no CORS headers if a separate browser/desktop origin (e.g., Capacitor or Tauri web origin) calls `/api/v1/master/*`.

---

## 4. Architectural Options Comparison & Recommendation

| Option | Effort | UX & Native Capabilities | Risk to Existing Site | Maintenance Burden | Best Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Installable PWA (Wrap Responsive `/master`)** | **1–3 days** | Good mobile web UX (`MasterAppShell.tsx` already has a slide-over mobile drawer); limited background push & no true OS biometrics | **Minimal** | **Very Low** (single codebase) | Fastest way to put `/master` on your phone immediately while validating workflows |
| **2. Cross-Platform App (Flutter / Expo) + Thin `/api/v1/master/*` REST Layer *(Recommended)*** | **2–4 weeks** (API + phased app) | Best UX: native navigation, biometric unlock, secure keystore, push alerts, offline drafts/read cache | **Low** (strictly additive routes) | **Low–Medium** (shared backend logic & DB) | Best long-term companion app for leads, finances, alerts, Tony chats, and operations on the go |
| **3. Separate Backend Server or Direct Supabase Access** | **4–8+ weeks** | Depends on client | **High** (bypasses RBAC, encryption, audit logs, and Next.js cache revalidation) | **High** (duplicated logic & drift) | **Not recommended** |

### Recommended Architecture (Option 2)

Keep one source of truth for auth, RBAC, validation, encryption, audit logging, and database access inside this Next.js repository. Expose a thin, versioned JSON adapter (`/api/v1/master/*`) alongside the existing web Server Actions.

```mermaid
flowchart LR
    subgraph Clients["Admin Clients"]
        Web["Web /master Console (RSC + Client Components)"]
        App["Mobile / Desktop App (Flutter or Expo)"]
    end

    subgraph Next["Next.js 14 App Router Backend (Single Repo)"]
        SA["Server Actions (server/actions/*) - Unchanged"]
        API["REST Adapter (/api/v1/master/*) - New"]
        Auth["Better Auth (Cookie + Bearer) & RBAC (features/auth/*)"]
        Svc["Shared Domain Services (server/services/*) + Zod"]
        Cache["revalidatePath() Public Cache Sync"]
    end

    subgraph Infra["Infrastructure"]
        DB["Supabase PostgreSQL (Prisma)"]
        Store["Supabase Storage (Private Bucket)"]
        Brevo["Brevo Email / AI Providers"]
    end

    Web -->|"HttpOnly Cookie"| SA
    App -->|"Authorization: Bearer"| API
    SA --> Auth
    API --> Auth
    Auth --> Svc
    Svc --> DB
    Svc --> Store
    Svc --> Brevo
    API --> Cache
    SA --> Cache
```

---

## 5. Will Connecting an App Ruin Anything? (Risk & Impact Assessment)

| Subsystem | Impact Level | Assessment |
| :--- | :--- | :--- |
| **Public Website & SEO** | **Safe (No Impact)** | Adding `/api/v1/master/*` does not alter any public route. `app/robots.ts` already disallows `/api/`. Just ensure CMS write API handlers call `revalidatePath()` identically to `server/actions/cms.ts` so edits made in the app appear immediately on the live site. |
| **Existing `/master` Web Console** | **Safe (No Impact)** | Keep all existing `server/actions/*` files and RSC pages intact. Keep `getSessionFromRequestCookies()` untouched for web callers and introduce a separate `getSessionFromRequest()` helper for API routes. |
| **Database (`prisma/schema.prisma`)** | **Safe (No Breaking Changes)** | All existing models support API access with zero migrations. Optional **additive** tables are only needed later if you add mobile push notifications (e.g., `DevicePushToken`) or dedicated mobile refresh tokens. |

### 6 Pitfalls That *Could* Cause Problems (and Exact Mitigations)

1. **Direct Supabase PostgreSQL access from the app → Critical Risk.**  
   Connecting the app straight to the database bypasses RBAC (`features/auth/rbac.ts`), AES-256-GCM encryption (`encryption.ts` / `vault-encryption.ts`), immutable `AuditLog` entries, allowlist enforcement, and Next.js `revalidatePath()`. **Mitigation:** Always route every app request through `/api/v1/master/*`.
2. **In-memory rate limiting (`lib/rate-limit.ts`) on Netlify serverless → High Risk.**  
   `rateLimitStore` and `idempotencyStore` are process-local `Map` objects that reset on cold starts and are not shared across serverless instances. Exposing REST admin APIs amplifies brute-force/abuse exposure. **Mitigation:** Back rate limiting with Upstash Redis or a PostgreSQL rate-limit table before exposing public-facing admin REST endpoints (as also flagged in `SYSTEM_AUDIT.md`).
3. **Client Vault (`vault.reveal`) credential exposure on mobile → High Risk.**  
   Revealing encrypted client secrets on a mobile device increases exposure via screenshots, app-switcher snapshots, clipboard leaks, or lost devices. **Mitigation:** Keep Vault **off or read-only** in Phase 1; in Phase 3 require OS biometric step-up auth, `Cache-Control: no-store`, screen-capture blocking (`FLAG_SECURE` on Android / blur overlay on iOS), and automatic clipboard clearing.
4. **15-minute idle timeout UX vs. security → Medium Risk.**  
   Strict 15-minute session deletion is annoying on mobile, while removing the timeout globally weakens web security. **Mitigation:** Preserve the 15-minute idle expiry on web cookie sessions. For mobile Bearer sessions, decide deliberately between (a) requiring OTP after 15m idle for maximum parity or (b) adding a device-bound refresh/session policy paired with OS biometric unlock—always honoring immediate revocation via `revokeAllUserSessions()` on role change or deactivation.
5. **Missing server-side RBAC on the 5 CMS RSC pages → Medium Risk.**  
   `app/(admin)/master/content/page.tsx` and its 4 subpages (`services`, `products`, `portfolio`, `testimonials`) rely on `middleware.ts` cookie presence rather than explicit server-side permission checks. **Mitigation:** Enforce `requireApiPermission(request, ...)` in every `/api/v1/master/*` handler, and add `requirePermission("content.read")` to those 5 RSC pages.
6. **Netlify serverless timeouts on long-running actions → Medium Risk.**  
   `sendCampaignNow` (bulk Brevo loop) and `runProviderRegressionSuite` (4 sequential LLM calls) can exceed serverless function execution limits when invoked over HTTP. **Mitigation:** Return `202 Accepted` and process bulk dispatches asynchronously via background/scheduled functions (this also resolves the missing cron dispatcher for scheduled campaigns noted in `SYSTEM_AUDIT.md`).

> **Related Pre-Launch Note (from `SYSTEM_AUDIT.md`):** Ensure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PREVIEW_SECRET`, `BREVO_WEBHOOK_SECRET`, and live `GEMINI_API_KEY` / `DEEPSEEK_API_KEY` are configured in production, and remember that GA4/GSC syncs in `/master/integrations` are currently mock/static payloads.

---

## 6. Concrete Implementation Blueprint (Option 2)

### Step 1 — Auth & Unified API Guard (`features/auth/`)

1. **Enable Better Auth Bearer plugin** in `features/auth/server.ts` alongside `emailOTP()`.
2. **Add dual-mode session helper** `getSessionFromRequest(request: Request)` in `features/auth/session.ts` that checks `Authorization: Bearer <token>` first and falls back to Better Auth cookies (`__Secure-better-auth.session_token` / `better-auth.session_token`), leaving `getSessionFromRequestCookies()` unchanged for existing Server Components and Server Actions.
3. **Create `features/auth/api-guard.ts`** exporting `requireApiAuth(request)` and `requireApiPermission(request, permissionKey)` with consistent JSON responses (`401` Unauthorized, `403` Forbidden, `400` Zod validation error, `500` Internal error).
4. **Add `GET /api/v1/master/me`** returning the signed-in user profile, assigned roles, and resolved permission keys so the app dynamically hides/shows restricted tabs (matching `canAccessVault` / `canAccessFinances` in `app/(admin)/master/layout.tsx`).
5. **Update existing 3 download routes + heartbeat** (`/api/auth/session/heartbeat`, `/api/master/finances/documents/[id]/pdf`, `/api/master/leads/[id]/attachments/[attachmentId]`, `/api/newsletter/export`) to accept Bearer tokens as well as cookies.

### Step 2 — Small Pre-API Cleanups

1. Extract business logic from `server/actions/tony-providers.ts` (511 lines) into `server/services/tony/providers-admin.ts`.
2. Extract the Prisma count queries from `app/(admin)/master/content/page.tsx` into `getContentHubSummary()` inside `server/services/cms/`.
3. Add `requirePermission("content.read")` to the 5 CMS Server Component pages under `app/(admin)/master/content/`.

### Step 3 — Phased `/api/v1/master/*` Endpoint Rollout

| Phase | Target Modules | Proposed Endpoints | Primary Mobile Value |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Mobile Core (Highest ROI)** | Auth, Overview, Alerts, CRM Leads, Finances, Tony Conversations | `GET /me`, `GET /overview`, `GET /notifications`, `PATCH /notifications/[id]/read`, `POST /notifications/read-all`, `GET /leads`, `GET/PATCH /leads/[id]`, `POST /leads/[id]/notes`, `GET /finances/overview`, `GET/POST /finances/projects`, `GET/PATCH/DELETE /finances/projects/[id]`, `GET/POST /finances/payments`, `PATCH/DELETE /finances/payments/[id]`, `GET/POST /finances/documents`, `PATCH/DELETE /finances/documents/[id]`, `PATCH /finances/profile`, `GET /conversations`, `GET/PATCH /conversations/[id]` *(plus reuse PDF & attachment download routes)* | Day-to-day agency ops: respond to leads, track invoices/payments, view KPIs & alerts, review Tony handoffs |
| **Phase 2 — Content, Newsletter & Analytics** | Analytics, CMS, Newsletter & Subscribers | `GET /analytics`, `GET /content/summary`, `GET /content/services`, `PATCH /content/services/[id]/status`, `GET /content/products`, `PATCH /content/products/[id]`, `GET /content/portfolio`, `PATCH /content/portfolio/[id]`, `GET /content/testimonials`, `PATCH /content/testimonials/[id]`, `POST /content/revisions/[id]/rollback`, `GET /newsletter/metrics`, `GET/POST /newsletter/campaigns`, `GET/PATCH/DELETE /newsletter/campaigns/[id]`, `POST /newsletter/campaigns/[id]/test`, `schedule`, `cancel`, `send`, `GET /newsletter/subscribers`, `POST /newsletter/subscribers/unsubscribe` *(plus reuse CSV export)* | Publishing toggles, metrics tracking, campaign management |
| **Phase 3 — Governance & Sensitive Modules** | Privacy (KDPA), Tony Prompts/Providers, Integrations, Client Vault, Users | `GET /privacy/requests`, `GET /privacy/match`, `PATCH /privacy/requests/[id]`, `GET/POST /tony/prompts`, `POST /tony/prompts/[id]/activate`, `GET/PATCH /tony/providers`, `POST /tony/providers/switch`, `test`, `regression`, `GET /integrations`, `GET/PUT/DELETE /integrations/[provider]`, `POST /integrations/[provider]/test`, `sync`, `GET/POST /vault/projects`, `GET/PATCH/DELETE /vault/projects/[id]`, `POST /vault/entries`, `PATCH/DELETE /vault/entries/[id]`, `POST /vault/entries/[id]/reveal` *(biometric step-up)*, `GET/PATCH /users`, `DELETE /users/allowlist` | Full administrative parity including sensitive secrets and governance |

### Step 4 — API Contract & Verification

- Document every `/api/v1/master/*` route with an **OpenAPI 3.1** specification (or shared Zod DTO schemas) so the mobile client stays strictly typed and catches breaking changes at compile time.
- Add automated auth/RBAC integration tests verifying `401` (missing/expired Bearer token), `403` (missing permission per role across all 5 roles), and `200` responses plus `AuditLog` persistence and `revalidatePath()` calls before shipping each phase.

---

## Final Recommendation

1. **Short term (this week):** If you want mobile access immediately, install the existing responsive `/master` console as a **home-screen web app / PWA** to validate which workflows you actually use on your phone.
2. **Medium term (when building the real app):** Build a **Flutter or React Native (Expo)** companion app backed by the **additive `/api/v1/master/*` REST layer** inside this repository (starting with **Phase 1: Auth, Overview, Alerts, Leads, Finances, and Conversations**), after completing the small pre-API cleanups and replacing in-memory rate limiting in `lib/rate-limit.ts`.
3. **Hard rule:** Keep all existing `/master` web Server Actions intact, never expose direct database credentials to the app, and treat Client Vault secret reveals as a Phase 3 feature with strict mobile security controls.
