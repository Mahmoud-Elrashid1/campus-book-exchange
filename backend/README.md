# Campus Book Exchange Backend

This folder contains the PostgreSQL data layer and Cloudinary upload-signature support for the Express API.

## Local setup

1. Install Node.js 20 or newer and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `SESSION_SECRET`. For Supabase, use the session pooler URI and set `DATABASE_SSL=true`; the API verifies its TLS certificate using the bundled Supabase CA.
3. Run `npm install`.
4. Run `npm run db:migrate` to create the users, sessions, listings, and inquiries tables.
5. Start the API with `npm run dev`.

## Administrator account

To create the first administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and a password of at least 12 characters in `.env`, then run `npm run db:seed:admin`. The seed stores only a bcrypt hash. Running it again updates the password for an existing admin account with the same email; it will not change a non-admin account.

To add another administrator after the first one exists, have the teammate register their own account through the website. An administrator can then open **Admin → Accounts** and change that account's role from **Student** to **Admin**. This keeps sign-in credentials private to each person. The account list also allows admins to suspend or restore accounts; deletion is blocked when related listings or inquiries still exist.


## Local demo administrator

For a local preview only, set `DEMO_ADMIN_NAME`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PHONE`, and a private `DEMO_ADMIN_PASSWORD` of at least 12 characters in your untracked `.env` file. The example email is `demo-admin@localhost.test`. Run `npm run db:seed:demo-admin` after the database migrations. This command refuses to run in production or against a non-local database. It does not create an account on a deployed site.

## Cloudinary

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_UPLOAD_PRESET` in the API environment. Configure the named Cloudinary preset as a signed image-upload preset, restrict it to JPEG, PNG, and WebP, and set the maximum file size to 2 MB. In dynamic-folder mode, the API signs server-selected book or avatar folders, unique public IDs, overwrite protection, preset, and timestamp. Never expose `CLOUDINARY_API_SECRET` to the browser.

The upload endpoint is `POST /api/uploads/signature`. It is mounted behind the shared session and authentication middleware in `src/app.js`.

In the website, administrators use **Books → Add a book** to add catalog inventory. The same form uploads an optional cover image to Cloudinary. Student submissions remain pending until an administrator approves them; admin-created books are listed immediately.

## Administrator API

Every `/api/admin` endpoint requires a valid session and the `admin` role. The current dashboard and moderation screens use these endpoints:

- `GET /api/admin/summary` — account and listing totals.
- `GET /api/admin/listings` — all listings with owner names.
- `POST /api/admin/listings` — add a book directly to the catalog as an available listing.
- `PATCH /api/admin/listings/:id` — edit book details or its Cloudinary cover photo. Editing a declined listing returns it to the review queue.
- `PATCH /api/admin/listings/:id/review` — body `{ "decision": "approve" }` or `{ "decision": "decline", "reason": "..." }` for pending listings.
- `PATCH /api/admin/listings/:id/status` — body `{ "status": "Available" | "Sold" | "Hidden" }` for approved listings.
- `DELETE /api/admin/listings/:id` — remove a listing and its inquiries.
- `GET /api/admin/accounts` — account list without password hashes.
- `PATCH /api/admin/accounts/:id/status` — body `{ "status": "active" | "suspended" }`.
- `PATCH /api/admin/accounts/:id/role` — body `{ "role": "student" | "admin" }`; the final admin cannot be demoted.
- `DELETE /api/admin/accounts/:id` — remove an account only when it has no listing or inquiry references; the final admin and the signed-in admin cannot be deleted.
- `GET /api/admin/inquiries` and `DELETE /api/admin/inquiries/:id` — review or remove inquiries.

## Student profile and inquiries

These routes require a signed-in student session. Inquiry inbox queries are scoped to the signed-in user's sender and recipient IDs in PostgreSQL; the client cannot request another user's inbox.

- `PATCH /api/users/me` — update the signed-in student's name, phone, and optional profile image.
- `POST /api/inquiries` — send a message with `{ "listingId": "<uuid>", "message": "..." }`. Only available listings owned by another student can receive inquiries.
- `GET /api/inquiries` — return the signed-in student's sent and received messages, including the book title and participant contact details needed to arrange an exchange.

## Cloudflare Pages proxy

The Pages Function defaults to the production Railway API origin. Set the Pages environment variable `API_ORIGIN` to override it for previews or when changing API hosts. Use only the HTTPS origin, without a path or credentials. The root `_routes.json` sends `/api/*` requests to `functions/api/[[path]].js` and leaves the static frontend routes outside the Function.

## Railway API deployment

For the Railway service connected to this repository, set the root directory to `/backend` so Railway uses this folder's `package.json`. The start command is `npm start`. The service requires `DATABASE_URL` and a strong random `SESSION_SECRET`; add the four Cloudinary variables listed above to enable book-photo uploads. Apply database migrations with `npm run db:migrate` from this folder before using the API. The Cloudflare Pages Function already defaults to the production Railway domain; set `API_ORIGIN` in Pages only when overriding that host.

## Database notes

- Apply schema changes only through numbered SQL migrations.
- Model functions use parameterized SQL and return camelCase objects matching the current frontend data shape.
- User deletion is restricted while the user owns listings or appears in inquiry history. The admin endpoint returns a conflict instead of deleting related records silently.
- Listing deletion removes its inquiries; account deletion does not silently erase listings or message history.
