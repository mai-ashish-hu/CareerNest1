# CareerNest Production Plan

Prepared on: 2026-04-03
Target: 200-400 active users
Target server: DigitalOcean, 2 vCPU / 4 GB RAM / 120 GB NVMe

## Recommendation

Use the split deployment:

- Frontends on Vercel or another separate platform
- Only API + Redis on the DigitalOcean droplet
- Appwrite hosted separately (Appwrite Cloud or a different larger server)

Do not run Appwrite, Redis, the API, Nginx, and all 4 web portals on the same 2 vCPU / 4 GB droplet if you want safe production headroom.

## Why

Your current small droplet is reasonable for:

- the Express API
- Redis
- low-to-moderate background jobs
- 200-400 active users when most traffic is normal dashboard/API usage

It is not a comfortable fit for:

- full Docker Compose with 4 Remix SSR apps + API + Redis + Nginx
- self-hosted Appwrite on the same machine
- heavy concurrent uploads
- large numbers of simultaneous interview-room openings

Media itself is offloaded to Agora and signaling to Ably, which helps a lot, but the app server still handles auth, DB calls, uploads, and SSR.

## Minimum changes before go-live

### 1. Fix the blockers in `bugs.md`

Especially:

- unsupported Remix + Vite version mix
- broken lint command
- remaining `npm audit` findings
- missing test coverage

### 2. Deploy only the backend stack on the droplet

Use `docker-compose.backend.yml`, not the full `docker-compose.yml`, unless you upgrade the server.

### 3. Keep Appwrite off this droplet

Best options:

- Appwrite Cloud
- separate VPS with more RAM/CPU

If Appwrite shares this same 4 GB box, memory pressure will become your main production risk.

### 4. Enable HTTPS before any public launch

Required:

- TLS certificate
- redirect HTTP to HTTPS
- HSTS on the HTTPS host only

### 5. Keep browser traffic on the portal proxy

Current safe setup:

- browser requests go to same-origin `/api`
- portal cookies stay `httpOnly`
- `VITE_API_URL` should stay empty

### 6. Keep dangerous feature flags off

These should stay disabled in production:

- `ENABLE_SERVER_CODE_EXECUTION=false`

Also ensure:

- strong `JWT_SECRET`
- strong `SESSION_SECRET`
- exact `APP_URLS` values for your deployed origins

### 7. Add monitoring and alerts

Minimum:

- uptime checks for `/api/v1/health`
- error tracking like Sentry
- CPU, RAM, disk, and restart alerts
- log rotation

### 8. Add swap and OS hardening

Recommended on this droplet:

- 2 GB swap
- UFW/firewall
- automatic security updates
- non-root deployment user

### 9. Back up the real data systems

Needed:

- Redis persistence/backups
- Appwrite backups
- environment/secrets backup

Course videos and profile files should live in Appwrite/object storage, not on local droplet disk.

### 10. Load test before launch

Run at least:

- login bursts
- dashboard page loads
- drive listing + application flows
- student profile save/upload flow
- course section upload flow

## Capacity expectation for your server

### Safe enough on 2 vCPU / 4 GB

- API + Redis only
- external Appwrite
- frontends hosted elsewhere
- moderate portal usage
- low-to-medium concurrent uploads

### Risky on 2 vCPU / 4 GB

- full monorepo stack on one host
- self-hosted Appwrite on same host
- many concurrent interview route loads
- frequent large video uploads

### Better upgrade point

Move to at least 4 vCPU / 8 GB if you want:

- the full stack on one VM
- self-hosted Appwrite nearby
- more comfortable peak-hour headroom

## Final readiness call

For your exact target:

- `2 vCPU / 4 GB` is acceptable for backend-only deployment with external Appwrite
- `2 vCPU / 4 GB` is not the setup I’d recommend for the full current compose stack

Launch recommendation:

1. Fix the blockers in `bugs.md`
2. Use backend-only deployment on DigitalOcean
3. Keep Appwrite separate
4. Add TLS, monitoring, backups, and load testing before public release
