# Manual Setup

This project depends on Appwrite. Backend + Redis alone is not enough.

## Required Services

- Appwrite project
- Appwrite database
- Appwrite storage buckets
- Redis
- SMTP credentials

## Required Appwrite Collections

Create collections for:

- tenants
- users
- students
- student_profiles
- student_profile_achievements
- student_profile_education
- student_profile_experience
- student_profile_projects
- student_profile_skills
- companies
- drives
- applications
- courses
- course_sections
- departments
- announcements
- application_projects
- application_achievements
- application_experiences
- placement_records
- audit_logs
- campus_chat_channels
- campus_chat_messages
- interviews
- stream_sessions
- course_chat_messages

Use the collection IDs from [.env.example](/home/ashish/Projects/CareerNest/.env.example).

## Required Storage Buckets

- resumes
- profilePhoto
- certificates
- course_videos

Use the bucket IDs from [.env.example](/home/ashish/Projects/CareerNest/.env.example).

## Environment Notes

- `API_URL` must point each frontend to the public backend base URL.
- `APP_URLS` must contain every allowed frontend origin for backend CORS.
- `APP_BASE_PATH` is only needed when a portal is mounted under a subpath like `/student`.
- `SESSION_SECRET` and `JWT_SECRET` are mandatory.

## Deployment Notes

- Vercel frontends should be deployed as four separate projects in the monorepo.
- Large uploads should go directly to the backend API, not through frontend server functions.
- If you run the backend directly with `npm run start --workspace=@careernest/server`, provide env vars explicitly or place a valid `.env` at repo root.
