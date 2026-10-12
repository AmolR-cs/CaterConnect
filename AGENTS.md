# AGENTS.md — CaterConnect

Working rules for AI agents and human contributors on this repository.

## 1. Source-of-truth documents

Read before working: `PRD.md` (what & why), `ARCHITECTURE.md` (how), `DESIGN_SYSTEM.md` (visual rules). If code contradicts these documents, fix the code or propose a documented change — never drift silently.

## 2. Commands (run from repo root)

| Command | Purpose |
|---|---|
| `npm install` | Install all workspaces |
| `npm run dev` | Client (Vite :5173) + server (:4000) concurrently |
| `npm run migrate` | Apply pending SQL migrations |
| `npm run seed` | Load dev-only demo data (never in production) |
| `npm test` | All unit + API + component tests |
| `npm run lint` | ESLint + Prettier check across workspaces |
| `npm run build` | Type-check + production builds |

Phase "done" requires: lint clean, tests green, build passing, feature verified in the browser at mobile + desktop widths.

## 3. Hard rules (violations block merge)

1. **No fake data in UI.** No invented reviews, statistics, verified badges, or prices presented as real. Synthetic demo data exists only via `npm run seed` and is labeled "Demo" where visible.
2. **No secrets in code.** Configuration only via env; `.env` never committed; `.env.example` holds placeholders only. Never log passwords, tokens, or private records.
3. **Parameterized SQL only** (`mysql2.execute` with placeholders). No string-built queries.
4. **Server-side authorization on every private route** (`requireAuth` + `requireRole` + ownership check). Client-side guards are UX only.
5. **Recommendation logic lives only in `server/src/services/recommendation/`.** Never reimplement scoring in the client.
6. **Server-side validation with shared zod schemas** on every endpoint; client mirrors them for UX.
7. **Status transitions** only through service-layer rules in `ARCHITECTURE.md` §8; illegal transitions → 409; every change appended to `status_history`.
8. **Design tokens from `client/src/styles/tokens.css` only** — no raw hex values in components; follow DESIGN_SYSTEM.md for spacing/type/motion.
9. **Accessibility floor:** labeled inputs, visible focus, ≥44 px targets, semantic HTML, `prefers-reduced-motion` respected, alt text on images.

## 4. Coding conventions

- TypeScript strict mode; no `any` (use `unknown` + narrowing); exported functions carry explicit return types.
- Backend layering per ARCHITECTURE.md §3 — controllers thin, services hold rules, repositories hold SQL.
- Components < ~200 lines; extract subcomponents rather than growing monsters. Feature code lives in `client/src/features/<feature>/`.
- Naming: `PascalCase` components/types, `camelCase` functions/vars, `SCREAMING_SNAKE` enum values, kebab-case files in client, camelCase files in server.
- Commit style: conventional commits (`feat: …`, `fix: …`, `test: …`, `docs: …`, `chore: …`) — imperative, ≤ 72 chars.
- Migrations: numbered `NNN_description.sql`, forward-only, never edit an applied migration.
- Dependencies: adding any new package requires justification (PRD discourages unnecessary dependencies). No paid APIs, no services needing accounts.

## 5. Verification etiquette

- Run the affected flows in the browser before claiming completion; report failures honestly.
- Tests must assert behavior, not implementation details; every engine rule in ARCHITECTURE.md §6 has at least one test.
- Never mark a phase complete with known red tests.

## 6. Workflow

Work in small increments per the phases in PRD §17/development plan; update this repo's docs in the same change when behavior contracts change. Ask the product owner before: changing the stack, altering the scoring weights/formula, adding external integrations, or any destructive operation (drops, resets, force-pushes).
