# Beginner step-by-step guide (Assessment 01)

Follow in order. Every step says what to do and why.

## Part A - Install the tools (one time)
1. **Node.js 20 LTS** from nodejs.org. Check: open a terminal, run `node -v` (should show v20 or higher).
2. **Git** from git-scm.com. Check: `git --version`.
3. **VS Code** from code.visualstudio.com (your editor).
4. A free **GitHub account** at github.com.

## Part B - Run the project
5. Unzip `worksphere-frontend.zip`. Open the folder in VS Code (File > Open Folder).
6. Open the terminal in VS Code (Terminal > New Terminal).
7. `npm install` - downloads all libraries into `node_modules` (takes 1-3 minutes).
8. Copy the settings file: `cp .env.example .env.local` (Windows PowerShell: `copy .env.example .env.local`).
9. Open `.env.local`. Replace `AUTH_SECRET` with a random string. Generate one with
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the output.
   *Why:* this secret signs login cookies. Never share it or commit it.
10. `npm run dev`, then open http://localhost:3000 in your browser.
11. Sign in as each of the 4 demo users (see README). Notice the sidebar colour and menu change per role.
12. **Try to break it:** signed in as the member, type `http://localhost:3000/admin` in the address bar.
    You should land on "You don't have access". That is the main thing this assessment proves.

## Part C - Run the tests and capture evidence
13. `npm test` - expect 7 files, 41 tests passed. **Take a screenshot** (evidence).
14. `npm run typecheck` and `npm run lint` - both should print no errors. Screenshot.
15. Take screenshots of: login page, each role's dashboard (4), the validation errors on the login form,
    the "no access" page, and the page on a phone-sized window (browser DevTools > device toolbar).
16. Optional: record a 1-2 minute screen video walking through the above.

## Part D - Put it on GitHub (required evidence: "meaningful commit history")
17. On github.com click New repository, name it `worksphere`, keep it **empty** (no README), create it.
18. In your project terminal:
    ```
    git init
    git add .
    git commit -m "Initial Next.js project with role-based layouts"
    git branch -M main
    git remote add origin https://github.com/YOUR-NAME/worksphere.git
    git push -u origin main
    ```
    `.gitignore` already keeps `node_modules` and `.env.local` out. **Check `.env.local` is NOT on GitHub.**
19. Make **several small commits** rather than one big one. Example order you can replay by changing something
    small and committing each time: `feat: add role config`, `feat: add session cookie`, `feat: login form`,
    `feat: role layouts`, `test: add middleware tests`, `docs: add README`.

## Part E - Understand it (the review asks you to explain and change it)
Read the files in this order, about 10 minutes each:
1. `src/lib/roles.ts` - the roles and who may open which URLs.
2. `src/lib/session.ts` - how a login becomes a signed cookie.
3. `src/middleware.ts` - the bouncer that checks the cookie before any page loads.
4. `src/app/api/auth/login/route.ts` - the server endpoint: validate, check password, set cookie.
5. `src/components/LoginForm.tsx` - the form: browser validation, then calls the endpoint.
6. `src/app/manager/layout.tsx` + `DashboardShell.tsx` - how a role gets its own layout.

Questions to rehearse answers for:
- *Why check roles on the server and not just hide menu links?* Anyone can type a URL; only the server can refuse.
- *Why two checks (middleware and layout)?* If one is misconfigured, the other still protects.
- *Server vs Client Component?* Server = runs on the server, no JS shipped. Client = needs browser state/events.
- *Why httpOnly cookie?* Scripts in the page (including attackers') cannot read it.
- *Why is login mocked?* Backend comes in later assessments; it is declared honestly in the README.

## Part F - Small changes the reviewer may ask for (practice these)
- **Add a new nav link:** add `{ label: "Reports", href: "/manager/reports" }` in `roles.ts`, create
  `src/app/manager/reports/page.tsx` (copy `projects/page.tsx`).
- **Change a role colour:** edit the colour in `tailwind.config.ts`.
- **Add a 5th role (auditor):** add it to `ROLES` and `ROLE_CONFIG` in `roles.ts`, add a demo user, copy
  the `member` folder to `auditor` and change the role name in its `layout.tsx`. TypeScript will point out
  anything you forgot.
- **Make password rules stricter:** change `loginSchema` in `src/lib/schemas.ts`, then run `npm test`.

## Part G - Submit
Repo link, README, test screenshots, role screenshots/recording. Keep the "mock login" note visible.
