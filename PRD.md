# PRD — CaterConnect

**Official academic title:** Smart Catering Recommendation and Matching Platform
**Product brand:** CaterConnect
**Status:** Approved for implementation (v1.0, 2026-10-09)
**Source of truth:** This document plus `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`.

---

## 1. Overview

CaterConnect connects customers planning events with suitable catering businesses through **explainable, multi-factor recommendations** and a structured **enquiry → quotation → negotiation → agreement** workflow.

The product must feel like a credible premium startup product — not a generic college CRUD app — while remaining technically understandable to an engineering student and maintainable by a small student team.

**Brand personality:** premium, elegant, trustworthy, modern, warm, intelligent, professional.

## 2. Goals

1. A memorable, premium visual identity with a polished landing page.
2. A deterministic, rule-based recommendation engine whose results are **explainable** (top matching factors shown per caterer).
3. A complete, working customer–caterer workflow from event requirements to agreement status.
4. Role-specific dashboards for customers, caterers, and admins.
5. Real functionality end to end: no fake buttons, no fabricated data presented as real.
6. Responsive (small phones → desktop) and accessible (WCAG-minded) UI.

## 3. Non-goals (v1)

- Online payments, invoicing, or e-signatures.
- Real-time chat (structured negotiation thread only — see §7.4).
- Reviews & ratings (deferred; scoring treats rating data as absent → 0 contribution, never a boost).
- Native mobile apps, email/SMS notifications, third-party integrations.
- AI/ML recommendation models — the engine is deterministic and rule-based by design (explainability requirement).

## 4. Roles

| Role | Description | Key abilities |
|---|---|---|
| **Customer** | Plans an event, seeks a caterer | Create event requirements, get recommendations, save caterers, compare, send enquiries, negotiate, accept/decline quotations |
| **Caterer** | A catering business | Manage business profile (cuisines, event types, service areas, capacity, indicative pricing, availability), receive enquiries, send quotations, negotiate, mark agreements |
| **Admin** | Platform moderator | Manage accounts, review/moderate caterer profiles, view real platform activity |

One account = one role. Role is assigned at registration (customers self-register; caterers register a business; admin accounts are seeded dev-only or created by an admin).

## 5. Feature requirements

### 5.1 Landing page (public)

- Sticky header: wordmark + brand symbol, **Discover Caterers**, **How It Works**, **For Caterers**, **Sign In**, prominent **Get Started**. Fully functional mobile menu.
- Hero: headline *"Find the Perfect Caterer for Every Occasion."*, supporting line, primary CTA **Find My Caterer** (→ wizard), secondary CTA **Explore How It Works** (→ how-it-works section), premium composition with genuine/locally-hosted imagery and clear fallbacks.
- Sections: platform value; 3–4 step "How It Works"; catering categories (real seeded categories); how caterers are compared (explainability preview, clearly labeled illustrative); benefits for customers; benefits for caterer businesses; final CTA; professional footer.
- **No fake testimonials, no invented statistics, no fake verified badges.** Every CTA navigates to a real page or performs a real action.

### 5.2 Authentication

- Register (customer or caterer), login, logout, session introspection (`me`).
- Secure password hashing (bcrypt), server-side validation, role-based access, httpOnly session cookie.
- Seeded demo accounts use **documented development-only credentials** (see `AGENTS.md`) and must never become default production accounts.

### 5.3 Customer dashboard

- Personalized welcome, **Start New Event**, saved caterers, recent enquiries, active quotations, upcoming events (only when real data exists), workflow status overview.
- Polished empty states for new accounts. Never invent activity.

### 5.4 Event requirement wizard (multi-step)

| Step | Fields |
|---|---|
| 1 — Event details | Event type, event date |
| 2 — Location & guests | Event city/location, guest count |
| 3 — Food preferences | Cuisine, meal type |
| 4 — Budget & review | Budget (max total), additional preferences, review-and-submit |

- Visible progress indicator; inline validation; Back/Continue; state preserved between steps; review step before submission; keyboard accessible; helpful errors.
- Validated on **both** client and server. Sensible constraints (date ≥ today; guests 10–5000; budget > 0). No unnecessary personal data collected.
- A wizard draft may be saved so the customer can resume.

### 5.5 Recommendation results (signature feature)

- Requirements summary, accurate eligible count, sort controls, filters, responsive caterer cards, comparison, **Revise requirements** action, clear no-results and error states.
- Caterer card (only fields backed by real data): name, image, service area, cuisines, event types, guest capacity, indicative pricing, availability, match score, **reasons for the recommendation**, View Profile / Save / Compare / Send Enquiry actions.
- Match score must be visually distinct from any customer rating (ratings deferred → not displayed in v1).
- **Explainability:** each result lists the strongest matching factors ("Same-city service", "Within budget", "Offers North Indian & Chinese", …).

### 5.6 Recommendation engine (business rules)

Deterministic pipeline, executed **only on the server**:

1. Validate requirements.
2. Apply hard eligibility filters (all must pass): service area covers event city; supports event type; capacity range covers guest count; offers requested cuisine; offers requested meal type.
3. Score eligible caterers with the approved weighted formula (exact weights & missing-data policy in `ARCHITECTURE.md` §6).
4. Rank consistently (score desc → tie-breakers).
5. Emit the most relevant matching factors as reasons.

Rules:

- Missing data contributes **0**, never a positive score.
- Never pad results with unsuitable caterers. Empty result set → polished explanation + which requirements to relax.
- The match score expresses **relevance**, not guaranteed quality or availability.

### 5.7 Caterer discovery & profile

- Public browse of caterer profiles (Discover Caterers) with search/filter by city, cuisine, event type.
- Profile page: business introduction, services, cuisines, service area, guest capacity, indicative pricing, availability, packages/menu info where provided, supported event types. Enquiry CTA. Strong content hierarchy, no unsupported claims.

### 5.8 Customer–caterer workflow

```
Event requirements → Recommendations → Caterer selection → Enquiry
→ Quotation → Negotiation (revisions + notes) → Accepted / Declined agreement
```

#### 5.8.1 Enquiry
- Created by the customer, linked to one event + one caterer; includes event snapshot, optional message; visible status.
- Statuses: `SENT → VIEWED → QUOTED | DECLINED`; `WITHDRAWN` (by customer); `CLOSED` (terminal, either party).

#### 5.8.2 Quotation
- Prepared by the caterer for an enquiry: proposed price, menu/package details, guest count, included services, exclusions/additional charges, validity period, status.
- Traceable revisions (a revised quotation references the one it replaces).
- Statuses: `SENT → REVISED → ACCEPTED | DECLINED | EXPIRED`.
- Profile pricing is clearly labeled **indicative**; a quotation is the caterer's actual offer. UI must distinguish the two.

#### 5.8.3 Negotiation
- Enquiry-scoped structured thread (notes + quotation revisions) visible **only** to the customer and the caterer of that enquiry. No external messaging integrations.

#### 5.8.4 Agreement
- When the customer accepts a quotation, an agreement record is created capturing final terms; status `ACCEPTED`; `DECLINED`/`CANCELLED` otherwise; `PROPOSED` while quotation acceptance is pending is implicit (no separate record until acceptance).
- All status changes recorded in an append-only status history with actor and timestamp.
- The agreement is an application status record — **not** described anywhere in the UI as a legally binding contract.

### 5.9 Caterer dashboard

Business profile completion (with completion indicator), cuisines/event-types/service-areas/capacity/pricing/availability management, incoming enquiries (filterable, status badges), quotation creation & revision, negotiation tracking, agreement tracking. Tables on desktop → cards on mobile. Empty states and confirmation feedback everywhere. All data from the application's data layer.

### 5.10 Admin dashboard

Customer & caterer account management (view, deactivate), caterer **profile review & moderation** (approve changes before they appear publicly — see moderation note in `ARCHITECTURE.md` §5), platform activity from **actual records only** (counts of users, events, enquiries, quotations, agreements). Admin routes enforced **server-side**; hiding UI elements is never the authorization mechanism.

## 6. Non-functional requirements

- **Responsive:** 360 px small phones → 1440 px+ desktop; no unintended horizontal overflow; ≥ 44 px touch targets; usable forms on narrow screens.
- **Accessibility:** semantic HTML, labels + `aria` on all controls, visible keyboard focus, contrast ≥ 4.5:1 body text, `prefers-reduced-motion` respected.
- **Security:** OWASP basics — parameterized queries, hashed passwords, RBAC + ownership checks, safe errors, no secrets in code/logs, env-based config.
- **Performance:** recommendation endpoint < 1 s on seeded dataset; debounced search; images with fixed dimensions/fallbacks.
- **Honesty policy:** synthetic demo data is allowed for academic demonstration but must be **clearly labeled** in-app (e.g., "Demo data") and in the seed script; never presented as real businesses, reviews, or statistics.

## 7. Data & demo content policy

- Seed dataset: ≥ 8 caterers across ≥ 3 cities with varied cuisines/capacities/pricing so hard filters and ranking produce meaningful, explainable differences; labeled `Demo`.
- Images: locally hosted, appropriately licensed or generated placeholders with graceful fallbacks; no dependency on unreliable remote URLs at demo time.
- Ratings/reviews: not present in v1; nothing fake is displayed.

## 8. Success criteria (demo-ready definition)

- All §5 flows work live from seeded accounts without dead ends.
- The recommendation page visibly explains *why* each caterer matched.
- The full workflow (requirements → enquiry → quotation → revision → acceptance → agreement) completes against the database.
- Unauthorized access attempts (wrong role / wrong owner) fail with 401/403.
- Layout holds at 360, 768, 1024, 1440 px widths.
- `npm test`, `npm run lint`, `npm run build` pass and are reported honestly.
