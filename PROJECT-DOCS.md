# Project Docs

## Architecture

CareerNest is a monorepo with:

- `apps/server`: shared Express API
- `apps/web-admin`: super-admin portal
- `apps/web-college`: college/TPO portal
- `apps/web-student`: student portal
- `apps/web-company`: company portal
- `packages/shared`: shared types
- `packages/lib`: API client and auth helpers
- `packages/ui`: shared UI components

## Core Dependencies

- Appwrite: auth, database, storage
- Redis: queues, rate limiting, background jobs
- SMTP: outbound email
- Agora + Ably: interview media/signaling

## Routing Model

Each portal can run either:

- at domain root, for example `https://student.example.com/`
- under a shared base path, for example `https://example.com/student/`

`APP_BASE_PATH` controls the subpath-aware redirects used by the Remix apps.

## Upload Model

- Student profile photos and certificates upload directly from the browser to the backend API.
- Course section videos upload directly from the browser to the backend API as multipart form-data.
- Frontend server functions are no longer used as the transport path for large uploads.

This keeps the project compatible with Vercel frontend hosting and avoids request-body limits on frontend functions.

## Deployment Topologies

### Shared Host

- Nginx reverse proxy
- API at `/api`
- portals at `/admin`, `/college`, `/student`, `/company`

### Split Deployment

- Four Vercel frontend projects
- Backend API on DigitalOcean
- Redis on DigitalOcean
- Appwrite separate from the API host

## Verification Commands

```bash
npm run type-check
npm run build
npm run test --workspace=@careernest/server
```
