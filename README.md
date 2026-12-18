# Campus Book Exchange

A student marketplace for listing, discovering, and exchanging course books. Students can manage listings, contact sellers, and track their inbox. Administrators review listings and manage accounts and messages.

## Project layout

- `frontend/` — frontend styles, JavaScript, and separate HTML page templates. The root `index.html` is only the Cloudflare Pages entry point.
- `functions/api/` — same-origin API proxy from Pages to Railway.
- `backend/src/` — Express API, PostgreSQL models and migrations, Cloudinary upload signing, and feature routes.

## Local development

1. Install Node.js 20 or newer.
2. In `backend/`, copy `.env.example` to `.env` and set a PostgreSQL `DATABASE_URL` and a strong `SESSION_SECRET`. Add the Cloudinary variables from the example to enable book and profile photos.
3. From `backend/`, run `npm install`, `npm run db:migrate`, then `npm run dev`.
4. The API defaults to `http://localhost:3000` (`PORT` in `.env.example`). Use Cloudflare Wrangler Pages dev to preview the frontend and Pages Function locally, with its `API_ORIGIN` binding pointed at `http://localhost:3000`. A static server alone does not run the `/api/*` proxy.

For production setup, API routes, and Cloudinary configuration, see [backend/README.md](backend/README.md).
