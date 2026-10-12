# DESIGN SYSTEM — CaterConnect

**Status:** Established v1.0 (2026-10-09). This is the single source of truth for visual language.
Change protocol: propose in a PR-style note, get explicit approval, then update tokens here and in `client/src/styles/tokens.css` together.

---

## 1. Design principles

1. **Editorial, not dashboard-y.** Typography, whitespace, and photography lead; chrome recedes.
2. **Rich but restrained.** Deep navy blue anchors trust; teal and amber are accents used sparingly (< 10% of any view).
3. **Honest surfaces.** Subtle borders and soft depth; no heavy glassmorphism, no rainbow palettes, no decorative noise.
4. **Motion with purpose.** 150–250 ms transitions that communicate state; nothing decorative that slows a task.
5. **Accessible by default.** Contrast, focus, labels, and reduced-motion are requirements, not polish.

## 2. Color tokens

Core palette (from the approved project palette):

| Token | Hex | Usage |
|---|---|---|
| `--color-primary` | `#2457A7` | Primary actions, links, active states |
| `--color-primary-hover` | `#1C4485` | Primary hover/pressed |
| `--color-secondary` | `#14A38B` | Success-leaning accents, "matched" signals |
| `--color-accent` | `#F4A340` | Amber highlights, match-score emphasis, rare CTAs |
| `--color-bg` | `#F7F9FC` | App background |
| `--color-surface` | `#FFFFFF` | Cards, panels, sheets |
| `--color-text` | `#17243A` | Headings & body text |
| `--color-text-muted` | `#5B6678` | Secondary text, captions |
| `--color-border` | `#DCE3ED` | Borders, dividers, input strokes |

Extended scale (tints/shades derived from the core; used for hovers, subtle fills, charts, badges):

| Token | Hex |
|---|---|
| `--color-primary-50` | `#EEF3FB` |
| `--color-primary-100` | `#D9E4F5` |
| `--color-primary-600` | `#1C4485` |
| `--color-secondary-50` | `#E7F6F2` |
| `--color-secondary-600` | `#0E8570` |
| `--color-accent-50` | `#FDF3E4` |
| `--color-accent-600` | `#D07F1F` |

Semantic & status colors:

| Token | Hex | Usage |
|---|---|---|
| `--color-success` | `#14A38B` (+ `--color-success-50: #E7F6F2`) | Accepted, completed |
| `--color-warning` | `#F4A340` (+ `--color-warning-50: #FDF3E4`) | Pending, expiring, indicative pricing |
| `--color-danger` | `#C2452D` (+ `--color-danger-50: #FBEDEA`) | Destructive actions, declined, errors |
| `--color-info` | `#2457A7` (+ `--color-info-50: #EEF3FB`) | Neutral informational states |

Status badge mapping (workflow):

| Status | Color |
|---|---|
| SENT / PROPOSED / DRAFT | info |
| VIEWED / REVISED | primary-100 fill, primary text |
| QUOTED / ACCEPTED | success |
| PENDING / EXPIRED | warning |
| DECLINED / WITHDRAWN / CANCELLED | danger |
| CLOSED | muted |

**Don't:** introduce new hues; use accent amber for large fills; place text below 4.5:1 contrast (3:1 for ≥ 24 px text).

## 3. Typography

Editorial pairing, self-hosted via `@fontsource` (no runtime CDN dependency — demo must work offline):

| Role | Font | Notes |
|---|---|---|
| Display / headlines | **Fraunces** (serif, `opsz` axis) | Weights 500–650; elegant, editorial personality |
| UI / body | **Inter** | Weights 400–600; clarity for forms and data |
| Fallbacks | `Georgia, serif` / `system-ui, sans-serif` | Always declared |

Type scale (fluid via `clamp()`):

| Token | Size (desktop → mobile) | Weight | Line height | Usage |
|---|---|---|---|---|
| `display-xl` | `clamp(2.5rem, 5vw, 3.75rem)` | 600 (Fraunces) | 1.1 | Hero headline |
| `display-lg` | `clamp(2rem, 4vw, 2.75rem)` | 600 (Fraunces) | 1.15 | Section headlines |
| `title-lg` | 1.5rem | 600 | 1.3 | Card/page titles |
| `title-sm` | 1.125rem | 600 | 1.35 | Sub-titles |
| `body-lg` | 1.0625rem | 400 | 1.65 | Hero/lede copy |
| `body` | 0.9375rem | 400 | 1.6 | Default body |
| `caption` | 0.8125rem | 500 | 1.45 | Labels, meta, badges |
| `eyebrow` | 0.75rem | 600, +8% tracking, uppercase | 1.4 | Section kickers |

Numbers in tables/scores use `font-variant-numeric: tabular-nums`.

## 4. Space, radius, elevation, borders

- **Space scale (4 px base):** `4, 8, 12, 16, 24, 32, 48, 64, 96` as `--space-*`. Section padding: 96 desktop / 64 mobile.
- **Container:** max-width 1200 px, 24 px gutters (16 px mobile).
- **Radii:** `--radius-sm: 8px` (inputs, badges) · `--radius-md: 12px` (cards) · `--radius-lg: 16px` (modals, hero panels) · `--radius-full: 9999px` (pills, avatars). **Avoid** pill-shaped giant cards; one radius per element class.
- **Borders:** 1 px `--color-border`; inputs get `#B9C4D4` stroke, focus ring 2 px `--color-primary` at 40% offset 2 px.
- **Elevation (soft, warm-gray tinted, never black):**
  - `--shadow-sm: 0 1px 2px rgba(23,36,58,.06)`
  - `--shadow-md: 0 2px 8px rgba(23,36,58,.08), 0 1px 2px rgba(23,36,58,.04)`
  - `--shadow-lg: 0 8px 24px rgba(23,36,58,.12)` (modals, dropdowns only)

## 5. Motion

| Token | Value | Usage |
|---|---|---|
| `--dur-fast` | 150 ms | Hovers, presses |
| `--dur-base` | 200 ms | Panels, tooltips |
| `--dur-slow` | 250 ms | Wizard step transitions, page enters |
| Easing | `cubic-bezier(.2,.6,.2,1)` | Default |

- Hover: background/_border color shifts + `translateY(-1px)` on cards max.
- Wizard steps: fade+slide 250 ms; skeleton loaders for async data; button spinners for submits.
- **All animation wrapped in `@media (prefers-reduced-motion: no-preference)`** or disabled via the motion utility.

## 6. Iconography & imagery

- **Icons:** Lucide (`lucide-react`), 20 px inline / 24 px standalone, stroke 1.75, `currentColor`. Never emoji as UI icons.
- **Imagery:** locally hosted in `client/src/assets/`; warm, natural-light catering/event photography; consistent crop ratio (4:3 cards, 16:9 hero); `alt` text mandatory; every `<img>` has a designed fallback (branded gradient block + icon). No remote hotlinks.

## 7. Core components (specs)

**Button** — variants `primary | secondary | ghost | danger`; sizes `sm 36px | md 44px | lg 52px` height; radius `sm`; 600 weight; primary uses `--color-primary` → hover `--color-primary-hover`; focus ring always visible; disabled 50% opacity, `cursor: not-allowed`; loading state replaces label with spinner + "Working…".

**Input / Select / Textarea** — 44 px min height, radius `sm`, label above (600, caption size), optional helper text below, error text in `--color-danger` with `role="alert"` and `aria-describedby`; invalid stroke `--color-danger`.

**Card** — surface + `--radius-md` + border + `--shadow-sm`; hover raises to `--shadow-md` (interactive cards only); padding 24 (16 mobile).

**Badge (status)** — pill, caption size, 600; tinted background (color-50) + solid text color of the same family; icon optional (12 px).

**Match score chip** — visually distinct from any rating: amber `--color-accent-50` fill, `--color-accent-600` text, tabular numerals, small gauge/bar; label "Match" always. (Ratings don't exist in v1 — reserve "star" visuals exclusively for ratings, never for match.)

**Table (desktop) / Card list (mobile)** — header caption uppercase muted; row hover `--color-primary-50`; sticky header in scrollable areas; below 768 px switch to stacked cards.

**Empty state** — Lucide icon in tinted circle, one-line title, one-line explanation, single clear action.

**Modal / Drawer** — focus-trapped, Esc closes, `--radius-lg`, overlay `rgba(23,36,58,.4)`; drawer slides from right (mobile filters/menu).

**Toast** — bottom-center (mobile) / bottom-right (desktop), auto-dismiss 4 s, semantic tint left border, `aria-live="polite"`.

**Nav header** — surface background, bottom border; sticky; height 64 px; mobile: drawer menu ≥ 44 px targets.

**Footer** — `--color-text` on white or inverted `#17243A` background; 3-column link groups + legal line; collapses on mobile.

## 8. Accessibility standards

- Semantic landmarks (`header/nav/main/section/footer`), one `h1` per page, logical heading order.
- Every input labeled; icon-only buttons get `aria-label`.
- Focus visible everywhere (`:focus-visible` ring); focus moves sensibly in wizards, modals, drawers.
- Contrast ≥ 4.5:1 (text), ≥ 3:1 (UI strokes/large text).
- Forms validate inline with error summary on submit; errors announced (`role="alert"`).
- Touch targets ≥ 44×44 px; spacing between targets ≥ 8 px.
- Respect `prefers-reduced-motion`; no information conveyed by color alone (status badges include text labels).

## 9. Responsive breakpoints

| Token | Width | Layout notes |
|---|---|---|
| `xs` | 360 px | Single column; 16 px gutters; stacked cards |
| `sm` | 640 px | 2-col card grids begin |
| `md` | 768 px | Tables allowed; drawer → inline panels |
| `lg` | 1024 px | Sidebar dashboards; 3-col grids |
| `xl` | 1280 px+ | 1200 px container centered |

Test matrix for sign-off: **360, 768, 1024, 1440**.

## 10. Voice & content

- Warm-professional, concise; sentence case everywhere except eyebrows/wordmark.
- Buttons are verbs ("Find My Caterer", "Send Enquiry"); never "Click here".
- Errors say what happened + what to do next ("Enter a guest count between 10 and 5,000.").
- Match score always described as relevance ("Why this match"), never as quality guarantee.
- Synthetic/demo data labeled "Demo" wherever displayed.
