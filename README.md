# WorkSphere Frontend (Assessment 01 - Frontend architecture)

Responsive Next.js (App Router) + TypeScript + Tailwind CSS frontend with role-specific layouts for
**platform administrators, organization owners, project managers and team members**.

> **Honest status (read this):** the login is a **mock**. Users live in `src/lib/demo-users.ts`.
> The real PostgreSQL database and Express API come in later assessments. Everything else
> (cookie sessions, server-side route protection, validation, tests) is real and enforced on the server.

## Quick start

```bash
npm install
cp .env.example .env.local     # Windows PowerShell: copy .env.example .env.local
# open .env.local and set AUTH_SECRET to a long random string (see comment inside the file)
npm run dev                    # http://localhost:3000
```

Demo accounts (password = `DEMO_PASSWORD` from your `.env.local`, default `ChangeMe123!`):

| Email | Role | Lands on |
|---|---|---|
| admin@worksphere.test | Platform administrator | /admin |
| owner@worksphere.test | Organization owner | /owner |
| manager@worksphere.test | Project manager | /manager |
| member@worksphere.test | Team member | /member |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm test` | Run all 41 automated tests |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` / `npm start` | Production build / run it |

## Design decisions

| Decision | Why |
|---|---|
| `src/lib/roles.ts` is the single source of truth for roles, URL areas and navigation | Middleware, layouts and sidebar cannot disagree |
| Each role owns a URL area (`/admin`, `/owner`, `/manager`, `/member`) with its own `layout.tsx` | Role-specific layouts with simple, auditable access rules |
| **Two locks**: `middleware.ts` blocks the request, and each layout calls `requireRole()` again | Defence in depth: one mistake does not open a hole |
| Layouts and pages are **Server Components**; only `LoginForm`, `Sidebar`, `LogoutButton` are **Client Components** | Client JS only where the browser needs state or `usePathname` |
| Session = signed JWT (HS256, `jose`) in an `httpOnly`, `SameSite=Lax`, `Secure`(prod) cookie, 8h expiry | JavaScript cannot steal it; basic CSRF protection |
| Forms use react-hook-form + Zod; **the API route re-validates with the same schema** | Browser checks are only for convenience; the server is the authority |
| Login errors are generic ("Email or password is incorrect") and always run a hash compare | No account enumeration |
| `safeNextPath()` only follows local paths the role may open | Prevents open-redirect attacks |
| Consistent error format `{error:{code,message,requestId,details?}}` | Matches the brief's API-format expectation |
| Next.js route handlers are used for `/api/auth/*` for now | Express does not exist yet; swap `authenticate()` for an Express call later |
| Plain `useForm` + Tailwind instead of a UI library | Fewer dependencies, easier to explain in the review |

## Folder map

```
src/
  middleware.ts              route protection (runs before pages render)
  app/
    login/ forbidden/        public pages
    api/auth/login|logout/   server endpoints
    admin|owner|manager|member/   one folder per role: layout.tsx (guard + shell) + pages
  components/                FormField, LoginForm, Sidebar, DashboardShell, LogoutButton, PageParts
  lib/                       roles, session, schemas, demo-users, api, auth-server
tests/                       41 tests (unit, component, API route, middleware)
docs/STEP_BY_STEP_GUIDE.md   beginner walkthrough + submission checklist
```

## Test coverage

Success path, invalid input, authorization boundaries (member cannot open `/admin`, look-alike
paths, forged/expired/tampered tokens, unknown roles), open-redirect attempts, and failure paths
(network failure, malformed JSON, internal error hidden behind a safe 500).

## Known limitations / next steps

- Mock users (see above). No Playwright end-to-end test yet (listed in the brief's tooling; add before final submission).
- No auditor layout yet (the brief lists the role; Assessment 01 names four layouts). Add it by extending `roles.ts`.
- Dashboard numbers are labelled "sample data" until the API exists.
