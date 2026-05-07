# Sentry Deployment Readiness

Checked on: 2026-04-04

Current status: the runtime and build integration are production-ready, but deployment is not ready until the external secrets and CI envs below are configured.

## Required before final deployment

- Set `MONITORING_TOKEN` in DigitalOcean so `/api/v1/metrics` and `/debug-sentry` stay protected in production.
- Set `SENTRY_DSN` in all four Vercel projects so each Remix portal can report browser and server-side errors.
- Set `SENTRY_RELEASE` for DigitalOcean deployments if you are not injecting a commit SHA at runtime. Vercel can rely on `VERCEL_GIT_COMMIT_SHA`.
- Set source map upload envs in each production build environment:
  `SENTRY_AUTH_TOKEN`
  `SENTRY_ORG`
  `SENTRY_PROJECT` or the portal-specific overrides `SENTRY_PROJECT_ADMIN`, `SENTRY_PROJECT_COLLEGE`, `SENTRY_PROJECT_STUDENT`, `SENTRY_PROJECT_COMPANY`
- Move production secrets out of the committed `.env` file and into DigitalOcean/Vercel secret management, then rotate any values that were already committed.

## Recommended before public launch

- Validate one event from each surface after env setup:
  API `/debug-sentry`
  one client-side portal error
  one Remix server-side portal error

## Ready after these are done

- Backend error tracking and tracing will report from Express with source-mapped server traces.
- Frontend error tracking and tracing will report from Remix client and server entry points.
- Production builds will upload and remove portal source maps when the Sentry CI envs are present.
- Events will include `portal`, `tenantId`, `role`, `user.id`, `environment`, and `release`.
