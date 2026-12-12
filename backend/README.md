# Campus Book Exchange API data layer

This folder contains the PostgreSQL data layer and Cloudinary upload-signature support for the Express API.

## Local setup

1. Install Node.js 20 or newer and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `SESSION_SECRET`.
3. Run `npm install`.
4. Run `npm run db:migrate` to create the users, sessions, listings, and inquiries tables.
5. Start the API after the Express app and feature routes are added with `npm run dev`.

To create the first administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and a password of at least 12 characters in `.env`, then run `npm run db:seed:admin`. The seed stores only a bcrypt hash. Running it again updates the password for an existing admin account with the same email; it will not change a non-admin account.


## Local demo administrator

For a local preview only, set `DEMO_ADMIN_NAME`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PHONE`, and a private `DEMO_ADMIN_PASSWORD` of at least 12 characters in your untracked `.env` file. The example email is `demo-admin@localhost.test`. Run `npm run db:seed:demo-admin` after the database migrations. This command refuses to run in production or against a non-local database. It does not create an account on a deployed site.

## Cloudinary

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_UPLOAD_PRESET` in the API environment. Configure the named Cloudinary preset as a signed image-upload preset, restrict it to the image formats the frontend accepts, and set the maximum file size to 2 MB. The API signs only a server-selected folder, preset, and timestamp. Never expose `CLOUDINARY_API_SECRET` to the browser.

The upload endpoint is `POST /api/uploads/signature`. It expects the session/authentication middleware to populate `req.user`; mount it behind the shared session middleware when `src/app.js` is assembled.

## Cloudflare Pages proxy

Set the Pages environment variable `API_ORIGIN` to the Railway API's HTTPS origin, for example `https://your-api.up.railway.app`. Do not add a path or credentials to this value. The root `_routes.json` sends `/api/*` requests to `functions/api/[[path]].js` and leaves the static frontend routes outside the Function.

## Database notes

- Apply schema changes only through numbered SQL migrations.
- Model functions use parameterized SQL and return camelCase objects matching the current frontend data shape.
- User deletion is restricted while the user owns listings or appears in inquiry history. Settle the product deletion policy before adding an admin delete-account endpoint.
- Listing deletion removes its inquiries; account deletion does not silently erase listings or message history.
