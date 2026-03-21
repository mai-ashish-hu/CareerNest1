# Deployment Readiness Audit

Audit date: 2026-03-21
Fixed: 2026-03-21
Target: Frontend → Vercel, Backend + Redis → DigitalOcean (2 vCPU / 4 GB RAM / 120 GB NVMe)

## Verdict

**All code-level issues resolved.** Two manual steps remain (SSL cert + commit untracked files)
before the first production deploy. See the checklist at the bottom.

---

## Resolved Issues

### 1. Remix apps had no Vercel adapter config — FIXED

Created `vercel.json` in each web app with the correct monorepo build command, output
directory, and `APP_BASE_PATH=/` for subdomain deployment.

Files: `apps/web-admin/vercel.json`, `apps/web-college/vercel.json`,
`apps/web-student/vercel.json`, `apps/web-company/vercel.json`

**Vercel project setup (do once per app):**
- Create a new Vercel project and set **Root Directory** → e.g. `apps/web-admin`
- Add environment variables in Vercel dashboard:
  - `API_URL` = `https://api.yourdomain.com` (public DO server URL, used by SSR)
  - `VITE_API_URL` = `https://api.yourdomain.com` (same, used by browser-side code)
  - `SESSION_SECRET` = (your strong secret)
  - `APP_BASE_PATH` = `/` (already set in vercel.json build env, but add as runtime env too)

---

### 2. docker-compose ran all 4 web portals on DO — FIXED

Created `docker-compose.backend.yml` with only `server` + `redis` for the DO droplet.

**For DO (Vercel+DO split):**
```bash
docker compose -f docker-compose.backend.yml up -d
```

**For full Docker deployment (everything on one server):**
```bash
docker compose up -d
```

Files: `docker-compose.backend.yml`

---

### 3. `API_URL` was a Docker-internal address — FIXED

Updated `packages/lib/src/api.ts` and `.env.example` to document that `API_URL` must be
set to the public DO server URL when deploying on Vercel.

Files: `packages/lib/src/api.ts`, `.env.example`

---

### 4. Browser-side uploads had no public backend URL — FIXED

`packages/lib/src/api.ts` now uses `import.meta.env.VITE_API_URL` for browser-side code
instead of falling back to a relative `/api/v1` path (which doesn't exist on Vercel).

Files: `packages/lib/src/api.ts`

---

### 5. Redis had no volume — all data lost on restart — FIXED

Added `redis-data` named volume to both `docker-compose.yml` and `docker-compose.backend.yml`.
Also enabled AOF persistence (`--appendonly yes --appendfsync everysec`) so the job queue
and cache survive container restarts.

Files: `docker-compose.yml`, `docker-compose.backend.yml`

---

### 6. nginx.conf only served HTTP; HSTS was misleading — FIXED

- Removed `Strict-Transport-Security` from the HTTP block (it belongs only on HTTPS responses).
- Added Let's Encrypt ACME challenge location for cert renewal.
- Added commented-out HTTPS server block template — uncomment after running certbot.
- Added redirect stub (uncomment once cert is in place).
- Added `proxy_read_timeout 600s`, `proxy_send_timeout 600s`, and
  `proxy_request_buffering off` to the `/api/` location for large video uploads.
- Added `proxy_read_timeout 3600s` to the `/ws/` location for long-lived WebSockets.

**SSL setup steps (on the DO droplet):**
```bash
apt install certbot
certbot certonly --standalone -d yourdomain.com
# Then uncomment the HTTPS block in nginx.conf and the redirect in the HTTP block
docker compose exec nginx nginx -s reload
```

Files: `nginx.conf`

---

### 7. Untracked files not committed — ACTION REQUIRED

Multiple new files are still untracked in git. They will not deploy until committed:

```bash
git add \
  apps/server/src/middleware/course-section-upload.middleware.ts \
  apps/server/tests/course-section.schema.test.ts \
  apps/server/tests/media-access.test.ts \
  apps/web-student/app/routes/api.auth-token.ts \
  apps/web-college/app/routes/_app.applicants.tsx \
  apps/web-college/app/routes/_app.view-courses.tsx \
  apps/web-college/app/routes/_app.view-courses.\$id.tsx \
  apps/web-college/app/routes/_app.viewprofile.tsx \
  apps/web-company/app/routes/_app.applicants.tsx \
  apps/web-company/app/components/InlineCertificateViewer.tsx \
  apps/web-admin/vercel.json \
  apps/web-college/vercel.json \
  apps/web-student/vercel.json \
  apps/web-company/vercel.json \
  docker-compose.backend.yml \
  bugs.md MANUAL-SETUP.md PROJECT-DOCS.md
git commit -m "fix: deployment readiness — Vercel adapter, Redis persistence, route naming"
```

---

### 8. `.env` gitignore — already correct

`.gitignore` already contains `.env`. No action needed.

---

### 9. CORS / APP_URLS — ACTION REQUIRED

Set `APP_URLS` in the DO `.env` (or `docker-compose.backend.yml` environment) to your
actual Vercel / custom domain URLs before starting the server. Example:

```
APP_URLS=https://admin.yourdomain.com,https://college.yourdomain.com,https://student.yourdomain.com,https://company.yourdomain.com
```

Without this, the DO backend will reject browser requests from Vercel with a CORS error.

---

### 10. Route naming conflict in web-college — FIXED

`_app.view-courses_.$id.tsx` (trailing underscore = pathless layout, wrong URL) was renamed
to `_app.view-courses.$id.tsx` (correct — maps to `/view-courses/:id`).

Files: `apps/web-college/app/routes/_app.view-courses.$id.tsx`

---

### 11. No memory limits in docker-compose — FIXED

Added `deploy.resources.limits` to both `server` (1 GB) and `redis` (256 MB) in both
compose files.

Files: `docker-compose.yml`, `docker-compose.backend.yml`

---

### 12. nginx upload timeouts — FIXED

See issue #6 above.

---

### 13. Redis AOF persistence — FIXED

See issue #5 above.

---

### 14. Sharp native bindings on Alpine — FIXED

Added `apk add --no-cache python3 make g++ vips-dev fftw-dev` to the builder stage of the
server Dockerfile so sharp's native module compiles correctly on Alpine Linux.

Files: `apps/server/Dockerfile`

---

### 15. Redis cleanup interval: 24 h → 1 h — FIXED

`startPeriodicJobScheduler` in `apps/server/src/index.ts` now schedules
`cleanup-orphaned-files` every 1 hour instead of every 24 hours.

Files: `apps/server/src/index.ts`

---

## Pre-Deploy Checklist

- [ ] Commit all untracked files (see issue #7 command above)
- [ ] Push to git remote / trigger CI
- [ ] On DO droplet: create `.env` with real values; set `APP_URLS` to Vercel domains
- [ ] On DO droplet: `docker compose -f docker-compose.backend.yml up -d`
- [ ] Verify health: `curl http://<DO-IP>:4000/api/v1/health`
- [ ] In Vercel: create 4 projects (one per portal), set Root Directory, add env vars
- [ ] Set custom domains in Vercel; point DNS to Vercel
- [ ] Add custom domains to `APP_URLS` in DO `.env` and restart server container
- [ ] Obtain TLS cert on DO droplet with certbot; enable HTTPS in nginx.conf (issue #6)
- [ ] Re-test auth flow end-to-end (login → dashboard → upload)

## Remaining Non-Blocking Items

- Agora SDK chunk (~1.5 MB) on interview pages — consider lazy-loading post-launch
- No health checks on web-portal Docker containers — add post-launch if staying on Docker
