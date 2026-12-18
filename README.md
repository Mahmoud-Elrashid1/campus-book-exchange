# Campus Book Exchange

Campus Book Exchange is a web application where students list course books, browse approved listings, and contact one another through private inquiries. Administrators manage the catalog, review student submissions, and manage accounts.

## Documentation

- [Project documentation](docs/PROJECT_DOCUMENTATION.md) — architecture, UML class and database diagrams, API reference, data model, security, and deployment.
- [User guide](docs/USER_GUIDE.md) — instructions for students and administrators.
- [Phase II readiness checklist](docs/PHASE_II_READINESS.md) — rubric mapping and presentation checks.
- [Backend setup and operations](backend/README.md) — environment variables, migrations, admin setup, Cloudinary, and Railway.

## Repository structure

```text
index.html                  Cloudflare Pages entry point
frontend/
  js/                       Browser application and API client
  templates/                HTML templates, separate from JavaScript
  styles.css                Site styles
functions/api/[[path]].js   Cloudflare Pages API proxy
backend/src/
  config/                   Database, session, environment, Cloudinary
  controllers/              HTTP request handlers
  db/migrations/            Versioned PostgreSQL schema
  middleware/               Session and role checks
  models/                   SQL access
  routes/                   REST endpoint definitions
  services/                 Application rules
  validators/               Request validation
docs/                       Project and user documentation
```

## Quick start

Requirements: Node.js 20+, PostgreSQL, and (for local frontend/API integration) Cloudflare Wrangler.

1. In `backend/`, copy `.env.example` to `.env` and set `DATABASE_URL` and a unique, strong `SESSION_SECRET`. Add Cloudinary values if image uploads are needed.
2. In a terminal opened in `backend/`, run:

   ```sh
   npm install
   npm run db:migrate
   npm run dev
   ```

3. Preview the frontend through Cloudflare Pages/Wrangler so `/api/*` requests reach the Pages Function. Point its `API_ORIGIN` binding to the local API (`http://localhost:3000`). A static file server alone does not provide the API proxy.
4. Follow [backend admin setup](backend/README.md#administrator-account) to create the first administrator.

The health endpoint is `GET /api/health`; a healthy API and database return `{ "data": { "status": "ok", "database": "ok" } }`.

## Checks

Run backend tests from the repository root:

```sh
npm test --prefix backend
```

See the [project documentation](docs/PROJECT_DOCUMENTATION.md) for system diagrams, API details, and production deployment instructions.
