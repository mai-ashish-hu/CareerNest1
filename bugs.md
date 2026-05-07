# CareerNest Audit

Audit date: 2026-04-03
Scope: full monorepo review, local verification, and production-readiness audit
Overall verdict: not production-ready yet

## Checks run

- `npm run type-check` — passed
- `npm run build` — passed
- `npm run test --workspace=@careernest/server` — passed (3 files, 7 tests)
- `npm run lint --workspace=@careernest/server` — failed (`eslint: command not found`)
- `npm audit --omit=dev --json` — failed (2 high-severity findings)
- `npm audit --json` — failed (14 total findings)
- `npm ls express express-rate-limit @remix-run/dev vite --all` — failed with invalid dependency graph (`@remix-run/dev@2.17.4` vs `vite@8.0.3`)

## Fixed in this pass

### 1. Browser bearer token leak in company interview room

Status: fixed

What changed:

- Removed the JWT from the Remix loader payload in `apps/web-company/app/routes/interview.$roomId.tsx`
- Switched browser-side interview actions and Ably auth back to the same-origin `/api` proxy flow

Why it mattered:

- The raw API token was being serialized into client-visible loader data
- Any future XSS or compromised browser extension could have stolen full API access

### 2. Browser bearer token leak in college course video upload flow

Status: fixed

What changed:

- Removed `token` and `apiOrigin` from the create-course action response in `apps/web-college/app/routes/_app.courses.tsx`
- Switched lecture uploads to the same-origin `/api/v1/courses/:id/sections` proxy

Why it mattered:

- The previous flow returned the JWT to the browser and then used it in `Authorization` headers for uploads

### 3. Split-deployment browser API routing was fragile

Status: fixed

What changed:

- Updated `packages/lib/src/api.ts` so browser calls always use same-origin `/api/v1`
- Updated `.env.example` to keep `VITE_API_URL` empty

Why it mattered:

- The previous browser client preferred `VITE_API_URL`, which pushed requests directly to the backend and bypassed the safer portal proxy model
- That could break cookie-authenticated flows on Vercel-style split deployments

### 4. Global per-user rate limiting did not work for cookie-authenticated traffic

Status: fixed

What changed:

- Updated `apps/server/src/middleware/rateLimit.middleware.ts` to resolve auth from bearer tokens and portal session cookies

Why it mattered:

- Normal portal traffic uses httpOnly session cookies
- Before this fix, the global authenticated/write limiters effectively skipped those users and mostly fell back to IP-based behavior

### 5. Student profile internal file references were not ownership-checked on save

Status: fixed for new/updated profile data

What changed:

- Added storage ownership validation in `apps/server/src/services/student-profile.service.ts`
- Added a reusable storage target helper in `apps/server/src/utils/media-access.ts`

Why it mattered:

- A student could previously submit another internal Appwrite file path in profile fields and have the server persist it
- New profile updates now reject internal storage references unless the file belongs to that student

Note:

- Existing already-saved bad data, if any, is not automatically cleaned by this patch

## Open production blockers

### 1. Linting is broken

Severity: medium

Evidence:

- `npm run lint --workspace=@careernest/server` fails because `eslint` is not installed/configured

Impact:

- No working static-analysis gate for the server
- CI cannot reliably enforce code quality or catch common mistakes before deploy

Recommended fix:

- Add a real ESLint setup or remove the broken script until one exists

### 2. Frontend toolchain versions are unsupported together

Severity: high

Evidence:

- `npm ls express express-rate-limit @remix-run/dev vite --all` reports `vite@8.0.3` as invalid for `@remix-run/dev@2.17.4`
- Current Remix package expects Vite `^5.1.0 || ^6.0.0`

Impact:

- Builds happen to pass locally, but this is an unsupported combination
- Future installs, CI, plugin behavior, and upgrades are risky

Recommended fix:

- Either downgrade Vite to a supported version or upgrade Remix to a version that officially supports the installed Vite range

### 3. Dependency vulnerabilities remain

Severity: high

Evidence:

- `npm audit --omit=dev --json` reports 2 high-severity findings
- `npm audit --json` reports 14 total findings

Notable packages:

- `path-to-regexp` via `express-rate-limit -> express@4.22.1`
- `picomatch` in the current shipped dependency tree
- Additional dev/build-chain findings through Remix tooling

Impact:

- Security debt remains in the resolved dependency graph
- Runtime and build images should be refreshed before production launch

Recommended fix:

- Refresh lockfile and upgrade/remove affected chains
- Re-run both prod-only and full audit after dependency changes

### 4. Test coverage is too small for a production launch

Severity: high

Evidence:

- Only 3 server test files / 7 tests exist
- No frontend tests
- No end-to-end tests

Impact:

- Core flows are unverified: auth, CRUD permissions, uploads, interview lifecycle, proxy auth, deployment config

Recommended fix:

- Add API integration tests first
- Add at least one end-to-end smoke suite for each portal’s login + critical happy path

### 5. Interview bundles are very large

Severity: medium

Evidence:

- Production builds still emit Agora chunks around `1,474 kB` minified in the interview routes

Impact:

- Slow first load on average/mobile networks
- Higher memory and CPU cost in browsers during interview route startup

Recommended fix:

- Split the interview route more aggressively
- Load optional IDE/screen-share pieces lazily

### 6. HTTPS is not enabled by default in the shipped Nginx config

Severity: high

Evidence:

- `nginx.conf` serves HTTP by default and leaves the HTTPS block commented out

Impact:

- Unsafe default for any real deployment
- Session cookies and auth traffic are not production-safe without TLS

Recommended fix:

- Enable TLS before launch
- Add redirect-to-HTTPS and keep HSTS only on the HTTPS host

### 7. Orphaned file cleanup is only a placeholder

Severity: medium

Evidence:

- `apps/server/src/jobs/cleanupJob.ts` registers `cleanup-orphaned-files` as a no-op

Impact:

- Uploaded-but-unreferenced files can accumulate over time
- Storage costs and cleanup burden will grow

Recommended fix:

- Implement real orphan detection and cleanup, or remove the placeholder scheduler until it exists

## Readiness summary

Today, on 2026-04-03:

- The codebase builds and type-checks
- The small existing server test suite passes
- Several security and deployment issues were fixed in this pass
- The project is still not ready for production because toolchain support, vulnerability cleanup, testing depth, and deployment hardening are not finished
