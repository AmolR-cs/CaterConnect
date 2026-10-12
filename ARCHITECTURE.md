# ARCHITECTURE — CaterConnect

**Status:** Approved v1.0 (2026-10-09). Stack confirmed by product owner: **React + TypeScript + Node.js/Express + MySQL**.

---

## 1. Stack & rationale

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS | Premium custom UI is far harder to achieve in Bootstrap; TS gives type safety; Vite = fast DX |
| Routing/data | React Router; small typed `fetch` wrapper | No heavy client framework needed |
| Backend | Node.js + Express 5 + TypeScript | Same language across the stack; easy to explain to faculty; layered structure keeps logic testable |
| DB access | `mysql2` (pool) + thin repository layer + plain SQL migrations | Deliberately no ORM: parameterized queries are explicit (security requirement) and the data layer stays legible for a student team |
| Validation | Zod schemas in a **shared** package, reused client + server | One source of truth for constraints |
| Auth | bcryptjs password hashing + JWT in httpOnly, SameSite=Lax cookie | Simple, stateless, demo-friendly; cookie (not localStorage) mitigates XSS token theft |
| Fonts/icons | `@fontsource` (self-hosted), `lucide-react` | Demo must work offline; no CDN dependency |
| Tests | Vitest (unit), Supertest (API), React Testing Library (components) | One runner across the repo |

Rejected alternative: HTML + Bootstrap + Python/Flask + MySQL (earlier synopsis). Trade-off: faster to start, but generic styling conflicts with the mandated premium visual bar and splits team languages. Confirmed with product owner.

## 2. Repository layout (npm workspaces)

```
CaterConnect/
├── PRD.md  ARCHITECTURE.md  DESIGN_SYSTEM.md  AGENTS.md  README.md
├── package.json               # workspaces: shared, server, client
├── shared/                    # types, zod schemas, enums, scoring constants
│   └── src/{enums.ts, schemas.ts, scoring.ts(types+constants only)}
├── server/
│   ├── src/
│   │   ├── config/            # env loading
│   │   ├── db/                # pool, migrations runner, migrations/*.sql
│   │   ├── repositories/      # SQL only, parameterized
│   │   ├── services/          # business logic incl. recommendation/
│   │   ├── middleware/        # auth, requireRole, ownership, errors, validate
│   │   ├── routes/            # express routers (thin)
│   │   ├── scripts/seed.ts    # dev-only demo data
│   │   └── app.ts / index.ts
│   ├── migrations/*.sql       # numbered, forward-only
│   └── tests/                 # vitest + supertest (uses *_test DB)
├── client/
│   ├── src/
│   │   ├── styles/tokens.css  # mirrors DESIGN_SYSTEM.md
│   │   ├── components/ui/     # Button, Input, Card, Badge, Modal, …
│   │   ├── components/layout/ # Header, Footer, DashboardShell
│   │   ├── features/{auth,landing,discovery,wizard,results,profile,
│   │   │            workflow,customer,caterer,admin}/
│   │   ├── lib/{api.ts, auth-context.tsx, format.ts}
│   │   └── App.tsx / main.tsx / router.tsx
│   └── tests/                 # vitest + RTL
└── .env.example (server)  # placeholders only
```

**Commands** (root): `npm run dev` (concurrently client+server), `npm test`, `npm run lint`, `npm run build`, `npm run migrate`, `npm run seed`.

## 3. Backend layering

`route (auth middleware → validate(zod) → controller)` → `service` (business rules, status transitions, scoring) → `repository` (SQL) → MySQL.

- Controllers never contain SQL; repositories never contain business rules.
- All user input validated server-side by zod middleware; failures → `400 VALIDATION_ERROR` with field details.
- Consistent JSON envelope:
  - success `{ "data": … }`
  - error `{ "error": { "code": "FORBIDDEN", "message": "…", "details": … } }`
- Status codes: 400 validation · 401 unauthenticated · 403 role/ownership · 404 not found · 409 illegal status transition · 500 sanitized generic.
- Recommendation logic lives **only** in `server/src/services/recommendation/` — never duplicated client-side.

## 4. Frontend architecture

- Feature-folder structure; `components/ui` holds the design-system components built strictly on `tokens.css`.
- Caterer comparison (PRD §5.5) lives in `client/src/features/results/` beside the results page — it is a view over the payload `GET /events/:id/recommendations` already returned, so there is no comparison endpoint, no persisted selection, and no scoring in the browser. Up to 3 caterers; the table becomes stacked blocks below 768 px (DESIGN_SYSTEM §7).
- `lib/api.ts`: typed client, attaches cookies, normalizes error envelope, exposes `ApiError`.
- `AuthContext`: loads `GET /api/auth/me` on boot; route guards render role-specific shells; guards are UX, **never** the security boundary (server enforces everything).
- Wizard state kept in React state + saved as `DRAFT` event via API (resume supported).
- Loading: skeletons; empty states per DESIGN_SYSTEM §7; toasts for mutations.

## 5. Data model (MySQL 8, InnoDB, utf8mb4)

Multi-valued attributes use junction tables; allowed values (cuisines, event types, meal types, cities) are enums in `shared/src/enums.ts` and validated by zod — no lookup tables needed for v1.

| Table | Key columns |
|---|---|
| `users` | id PK, role ENUM(CUSTOMER, CATERER, ADMIN), email UNIQUE, password_hash, full_name, phone, status ENUM(ACTIVE, DEACTIVATED), created_at |
| `customer_profiles` | user_id PK/FK, city |
| `caterer_profiles` | user_id PK/FK, business_name, tagline, intro, image_path, base_city, capacity_min, capacity_max, price_min_pp, price_max_pp (nullable), advance_notice_days (nullable), packages JSON, moderation_status ENUM(PENDING_REVIEW, APPROVED, SUSPENDED), timestamps |
| `caterer_service_areas` | (caterer_id, city) PK |
| `caterer_cuisines` | (caterer_id, cuisine) PK |
| `caterer_event_types` | (caterer_id, event_type) PK |
| `caterer_meal_types` | (caterer_id, meal_type) PK |
| `events` | id, customer_id FK, event_type, event_date, city, guest_count, cuisine, meal_type, max_budget, additional_notes, status ENUM(DRAFT, ACTIVE, ARCHIVED), timestamps |
| `enquiries` | id, event_id FK, customer_id FK, caterer_id FK, message, status ENUM(SENT, VIEWED, QUOTED, DECLINED, WITHDRAWN, CLOSED), timestamps; UNIQUE(event_id, caterer_id) |
| `quotations` | id, enquiry_id FK, price_total, guest_count, menu_details, inclusions, exclusions, additional_charges, valid_until, status ENUM(SENT, REVISED, ACCEPTED, DECLINED, EXPIRED), revises_id NULL self-FK, timestamps |
| `negotiation_notes` | id, enquiry_id FK, author_id FK, body, created_at |
| `agreements` | id, enquiry_id UNIQUE FK, quotation_id FK, customer_id, caterer_id, final_price, status ENUM(ACCEPTED, DECLINED, CANCELLED), timestamps |
| `status_history` | id, entity_type ENUM(ENQUIRY, QUOTATION, AGREEMENT, CATERER_PROFILE), entity_id, from_status, to_status, actor_id, created_at — **append-only** |
| `saved_caterers` | (customer_id, caterer_id) PK, created_at |

Indexes: `users(email)` unique; `events(customer_id)`; `enquiries(caterer_id, status)`, `enquiries(customer_id)`; `quotations(enquiry_id)`; `caterer_profiles(moderation_status)`; junction PKs.

**Moderation model:** new caterer accounts start `PENDING_REVIEW`; only `APPROVED` caterers appear in public discovery and recommendations. Admin can `SUSPEND` (hidden publicly, existing enquiries unaffected) or re-approve. Profile edits update in place (no draft queue in v1; no verified badges are displayed, so no claim-verification surface). Every moderation action is written to `status_history`.

## 6. Recommendation engine — exact specification

Deterministic, rule-based, server-only (`server/src/services/recommendation/`). Same inputs ⇒ same outputs, forever.

### 6.1 Pipeline

```
validate(event requirements)
→ load APPROVED caterers + attributes + pricing (single query set)
→ HARD FILTERS (all must pass; all are data-backed)
→ SCORE eligible caterers (§6.3)
→ RANK (§6.5)
→ EXPLAIN (top reasons, §6.6)
```

### 6.2 Hard eligibility filters

| # | Filter | Rule |
|---|---|---|
| 1 | Service area | `event.city ∈ caterer_service_areas` (case-insensitive) |
| 2 | Event type | `event.event_type ∈ caterer_event_types` |
| 3 | Capacity | `capacity_min ≤ guest_count ≤ capacity_max` |
| 4 | Cuisine | `event.cuisine ∈ caterer_cuisines` |
| 5 | Meal type | `event.meal_type ∈ caterer_meal_types` |
| 6 | Date notice | if `advance_notice_days` set: `event_date − today ≥ notice`; if unset → no constraint |

If a caterer is missing any attribute a filter needs (e.g., no cuisines listed), they are **excluded** — eligibility must be verifiable, never assumed.

### 6.3 Scoring factors (total 100)

Currency: INR (₹). Per-person budget `ppb = max_budget / guest_count`.

| Factor | Weight | Rule |
|---|---|---|
| **Budget fit** | 30 | Caterer per-person range `[pmin, pmax]`: if `pmax ≤ ppb` → 30. Else if `pmin ≤ ppb < pmax` → `15 + 15 × (ppb − pmin)/(pmax − pmin)`. Else if `pmin ≤ 1.15 × ppb` → `15 × (1.15×ppb − pmin)/(0.15×ppb)`. Else 0. **Missing pricing → 0.** |
| **Location** | 15 | `base_city == event.city` → 15 (HQ/local); else covered only via service areas → 9 |
| **Cuisine versatility** | 15 | `5 + 10 × min(offered_count − 1, 3) / 3` (required cuisine guaranteed by hard filter; extra menus add up to +10) |
| **Event-type focus** | 10 | types listed: 1 → 10 · 2–3 → 8 · 4–6 → 6 · ≥7 → 4 (focused specialists rank higher) |
| **Capacity fit** | 10 | `r = guest_count / capacity_max`: `0.25 ≤ r ≤ 0.90` → 10; else → 6 (comfortable zone vs edge of capacity) |
| **Meal-type focus** | 10 | types listed: 1 → 10 · 2–3 → 7 · ≥4 → 5 (specialist kitchen vs generalist) |
| **Profile completeness** | 10 | fraction present of {tagline, intro, image, pricing, packages, ≥2 service areas, notice days} × 10 |

**Missing-data policy:** every factor above defines its behavior on missing inputs; missing data yields the documented low/zero value — **never** a neutral or positive boost. `profile_completeness` exists precisely so sparse profiles rank lower honestly.

### 6.4 Guarantees

- No padding of results: if zero caterers pass hard filters, the response is empty with `filtersFailed` breakdown (count excluded per filter) so the UI can suggest which requirement to relax.
- Score = relevance only. UI copy never implies guaranteed quality or availability.

### 6.5 Ranking & determinism

Sort by: `score` desc (unrounded float) → `budget_fit` desc → `profile_completeness` desc → `business_name` asc. Scores displayed rounded to integers.

`GET /events/:id/recommendations?sort=` accepts `score` (default, the order above) or `price`. `price` re-orders the already-ranked eligible list by `price_min_pp` asc, caterers with no published price last; the sort is stable, so equal prices keep the rank order above as the tiebreak. Filtering (`minScore=`) and eligibility are identical for both sorts — `price` changes presentation order only, never the score, factors, or reasons.

### 6.6 Explanations

Emit the top 3 factors by weight among those scoring > 0, phrased from actual data, e.g.:
"Based in Pune", "Within your ₹650/person budget", "Comfortably serves 120 guests", "Offers North Indian (+2 more menus)", "Specializes in Wedding catering", "Complete business profile".
Factors scoring 0 (e.g., missing pricing) are never cited as positives.

### 6.7 Extension points (documented, not built)

Ratings/reviews (weight reserved: reallocate 10 from completeness), availability blackout dates, distance-based location. Any change must update this section first.

## 7. Auth & security

- `POST /api/auth/register` → role CUSTOMER or CATERER; bcrypt (cost 12); unique email.
- Login → JWT (7 d, HS256) signed with `JWT_SECRET` from env, stored in `httpOnly; SameSite=Lax; Secure(in prod)` cookie. `GET /api/auth/me` resolves session.
- Middleware chain on protected routes: `requireAuth` → `requireRole('CATERER' | 'CUSTOMER' | 'ADMIN')` → ownership checks inside services (e.g., quotation accept only by the enquiry's customer; enquiry status changes only by its two parties).
- Admin routes additionally `requireRole('ADMIN')` server-side; UI hiding is cosmetic only.
- All SQL parameterized (`mysql2.execute`); no string interpolation of user data, ever.
- Errors: central handler logs server-side (no passwords/tokens), returns sanitized message.
- `.env` holds `PORT, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, CLIENT_ORIGIN`; `.env.example` documents placeholders; `.env` git-ignored.
- Rate-limit login attempts (simple in-memory counter) and set basic security headers.

## 8. API contract (v1)

All routes under `/api`. **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`.
**Events:** `GET|POST /events`, `GET|PUT|DELETE /events/:id`, `GET /events/:id/recommendations?sort=&minScore=`.
**Caterers (public):** `GET /caterers?city=&cuisine=&eventType=&q=`, `GET /caterers/:id`.
**Saved:** `GET /saved-caterers`, `PUT|DELETE /saved-caterers/:catererId`.
**Caterer workspace:** `GET|PUT /caterers/profile`, `GET /caterer/enquiries`.
**Workflow:** `POST /enquiries` (customer), `GET /enquiries` (role-scoped), `GET /enquiries/:id`, `POST /enquiries/:id/status`, `POST /enquiries/:id/notes`, `GET /enquiries/:id/quotations`, `POST /enquiries/:id/quotations` (caterer), `POST /quotations/:id/revise` (caterer), `POST /quotations/:id/accept|decline` (customer).
**Agreements:** `GET /agreements`, `GET /agreements/:id`, `POST /agreements/:id/cancel`.
**Admin:** `GET /admin/users?role=`, `POST /admin/users/:id/status`, `GET /admin/caterers?status=`, `GET /admin/caterers/:id`, `POST /admin/caterers/:id/approve|suspend|reinstate|status`, `GET /admin/stats`.
**Dashboards:** `/dashboard` (role-aware dispatcher routing customers to `CustomerDashboard`, caterers to `CatererDashboard`), `/admin` (moderation queue and user accounts, guarded by `requireRole('ADMIN')`).

Status transition rules (enforced in services; illegal moves → 409):

- **Enquiry:** SENT→VIEWED|QUOTED|DECLINED|WITHDRAWN|CLOSED; VIEWED→QUOTED|DECLINED|WITHDRAWN|CLOSED; QUOTED→CLOSED; WITHDRAWN/CLOSED/DECLINED terminal.
- **Quotation:** SENT→REVISED|ACCEPTED|DECLINED|EXPIRED; REVISED terminal (superseded chain); accept creates `agreements` row in a DB transaction.
- **Agreement:** ACCEPTED→CANCELLED (either party, with reason note); DECLINED/CANCELLED terminal.
- **Caterer Moderation (Admin):** PENDING_REVIEW→APPROVED|SUSPENDED; SUSPENDED→APPROVED (reinstate); APPROVED→SUSPENDED; illegal transitions or redundant moves → 409 CONFLICT.
- **User Management (Admin):** ACTIVE↔DEACTIVATED; admin self-deactivation forbidden → 409 CONFLICT.
- Every transition appends to `status_history` atomically with actor ID and optional reason note.

## 9. Configuration & environments

- Node ≥ 20. Dev: `npm run dev` (Vite :5173 proxies `/api` → Express :4000).
- `server/.env` (git-ignored) from `.env.example`; production build: static client served or hosted separately — out of scope for v1 demo.
- Test DB `caterconnect_test` recreated by the test setup (migrations applied fresh per run).

## 10. Testing strategy

| Suite | Scope | Key cases |
|---|---|---|
| `server/tests/unit` | scoring engine pure functions | each filter; each factor incl. boundaries (budget formula knots, capacity ratio edges); tie-breaking order; missing data → 0; empty-result breakdown |
| `server/tests/api` | Supertest against fresh test DB | register/login/me; RBAC (customer hits caterer route → 403); ownership (stranger's enquiry → 404/403); validation 400s; enquiry→quotation→revision→accept→agreement happy path; illegal transitions → 409; saved caterers |
| `client/tests` | RTL | wizard step validation & state preservation; results render reasons; empty state; login form |

CI parity commands: `npm run lint && npm test && npm run build` must all pass before a phase is called done. Failures are reported honestly, never suppressed.

## 11. Seed data strategy (dev-only)

- `npm run seed` (refuses to run with `NODE_ENV=production`): truncates and inserts **labeled demo data**.
- Accounts: 1 admin, 1 demo customer, ≥ 8 caterers across ≥ 3 cities with deliberate variety (some missing pricing, one suspended, one pending review, differing capacities/notice days) so every filter, score factor, and moderation state is demonstrable. All demo content flagged "Demo" in-app where user-visible.
- Demo credentials documented in README under **Development-only credentials — never use in production**; password pattern `Demo@…` only for seeded users.
