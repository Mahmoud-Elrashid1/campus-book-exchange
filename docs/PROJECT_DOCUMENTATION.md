# Campus Book Exchange — Project Documentation

## 1. Purpose and scope

Campus Book Exchange is a university-focused marketplace for used course books. It supports student accounts, book submissions, administrator review, searchable public listings, student-to-student inquiries, and book/profile images.

The application has three deployed parts:

1. **Cloudflare Pages** serves the static frontend.
2. **Cloudflare Pages Functions** proxy same-origin `/api/*` requests to the API.
3. **Railway** runs the Express API, which reads and writes PostgreSQL (the documented deployment uses Supabase PostgreSQL) and requests signed image uploads from Cloudinary.

The browser never connects directly to PostgreSQL. Database access stays in the API.

## 2. User roles and core workflows

### Student

- Register and sign in; sessions persist through a secure HTTP-only cookie.
- Browse available books and filter/search the catalog.
- Submit a book listing. New or edited listing details enter administrator review.
- Maintain their own listings and profile, including an optional avatar.
- Send an inquiry about another student's available book and view only inquiries they sent or received.
- Use the contact details shown in an inquiry to arrange the exchange outside the application.

### Administrator

- Add a book directly to the available catalog, edit book details, change approved-book status, or remove a listing.
- Approve or decline student-submitted listings; provide a decline reason.
- Manage accounts: change student/admin role, suspend/restore, or delete when database references permit.
- Review and remove inquiries.

Role protection is enforced on the server. Hiding a frontend link is not considered authorization.

## 3. System architecture

```mermaid
flowchart LR
  Browser[Browser: HTML templates, CSS, JavaScript]
  Pages[Cloudflare Pages]
  Proxy[Pages Function: /api/* proxy]
  API[Express API on Railway]
  Session[(PostgreSQL session store)]
  DB[(PostgreSQL application data)]
  Cloudinary[Cloudinary image service]

  Browser -->|static assets| Pages
  Browser -->|same-origin /api requests + session cookie| Proxy
  Proxy -->|forward API request| API
  API --> Session
  API --> DB
  Browser -->|upload using server-signed parameters| Cloudinary
  API -->|create upload signature| Cloudinary
```

The frontend API client is in `frontend/js/api.js`; UI rendering and event handling are in `frontend/js/app.js`; HTML templates live in `frontend/templates/`. The Pages proxy is `functions/api/[[path]].js`. The API is assembled in `backend/src/app.js` and started by `backend/src/server.js`.

### Backend request layers

```mermaid
flowchart LR
  R[Route] --> M[Authentication / role middleware]
  M --> C[Controller]
  C --> V[Validator]
  C --> S[Service: business rules]
  S --> D[Model: parameterized SQL]
  D --> P[(PostgreSQL)]
```

The route/controller/service/model split keeps HTTP concerns, validation, business rules, and SQL access in separate modules. Configuration and shared middleware are in `backend/src/config/` and `backend/src/middleware/`.

## 4. UML class diagram

This domain-level class diagram represents the main persisted entities and their associations. `Session` is infrastructure state stored in PostgreSQL; it is not an application user entity.

```mermaid
classDiagram
  class User {
    +UUID id
    +string name
    +string email
    +string phone
    +string passwordHash
    +Role role
    +AccountStatus status
    +string avatarUrl
    +string avatarPublicId
    +datetime createdAt
    +datetime updatedAt
  }
  class Listing {
    +UUID id
    +UUID ownerId
    +string title
    +string author
    +string isbn
    +string course
    +BookCondition condition
    +string description
    +decimal price
    +ListingStatus status
    +string coverUrl
    +string coverPublicId
    +UUID reviewedBy
    +datetime reviewedAt
    +string declineReason
    +datetime createdAt
    +datetime updatedAt
  }
  class Inquiry {
    +UUID id
    +UUID listingId
    +UUID senderId
    +UUID recipientId
    +string message
    +datetime createdAt
  }
  class Session {
    +string sid
    +json sessionData
    +datetime expiresAt
  }
  class Role {
    <<enumeration>>
    student
    admin
  }
  class AccountStatus {
    <<enumeration>>
    active
    suspended
  }
  class ListingStatus {
    <<enumeration>>
    pending_approval
    available
    sold
    hidden
    declined
  }
  class BookCondition {
    <<enumeration>>
    New
    Like_new
    Good
    Fair
    Worn
  }

  User "1" --> "0..*" Listing : owns
  User "1" --> "0..*" Inquiry : sends
  User "1" --> "0..*" Inquiry : receives
  Listing "1" --> "0..*" Inquiry : is discussed in
  User "0..1" --> "0..*" Listing : reviews
  User --> Role
  User --> AccountStatus
  Listing --> ListingStatus
  Listing --> BookCondition
```

Passwords are persisted as bcrypt hashes. The API omits password hashes from session and administrator responses.

## 5. PostgreSQL data design

Three numbered migrations define the schema:

| Table | Purpose | Important constraints |
| --- | --- | --- |
| `users` | Student and administrator accounts | UUID primary key; case-insensitive unique email; role and status checks |
| `session` | Express session persistence | Session ID primary key; expiry index |
| `listings` | Book catalog and submissions | Owner foreign key; price non-negative; allowed condition/status; optional reviewer foreign key |
| `inquiries` | Messages about listings | Listing and participant foreign keys; sender differs from recipient; message max length validated by API |

```mermaid
erDiagram
  USERS ||--o{ LISTINGS : owns
  USERS o|--o{ LISTINGS : reviews
  USERS ||--o{ INQUIRIES : sends
  USERS ||--o{ INQUIRIES : receives
  LISTINGS ||--o{ INQUIRIES : concerns
  USERS {
    uuid id PK
    varchar name
    varchar email UK
    varchar phone
    varchar password_hash
    varchar role
    varchar status
    text avatar_url
    varchar avatar_public_id
    timestamptz created_at
    timestamptz updated_at
  }
  LISTINGS {
    uuid id PK
    uuid owner_id FK
    varchar title
    varchar author
    varchar isbn
    varchar course
    varchar condition
    text description
    numeric price
    varchar status
    text cover_url
    varchar cover_public_id
    uuid reviewed_by FK
    timestamptz reviewed_at
    varchar decline_reason
    varchar color
    timestamptz created_at
    timestamptz updated_at
  }
  INQUIRIES {
    uuid id PK
    uuid listing_id FK
    uuid sender_id FK
    uuid recipient_id FK
    varchar message
    timestamptz created_at
  }
  SESSION {
    varchar sid PK
    json sess
    timestamp expire
  }
```

Foreign-key deletion behavior is deliberate: deleting a listing removes its inquiries; users with listing or inquiry history cannot be deleted; removing a reviewer account clears `reviewed_by`. Schema updates must be made as new SQL files in `backend/src/db/migrations/` and applied with `npm run db:migrate`.

## 6. API reference

All successful API responses wrap payloads in `data`. Validation and application errors use an `error` object. Authentication uses the `connect.sid` session cookie; browser requests are same-origin and include credentials.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and database readiness |
| `POST` | `/api/auth/register` | Public | Create a student account and sign in |
| `POST` | `/api/auth/sign-in` | Public | Start a session |
| `POST` | `/api/auth/sign-out` | Public | End the current session |
| `GET` | `/api/auth/me` | Signed in | Get current account/session |
| `GET` | `/api/catalog` | Public | Search/filter/paginate available books |
| `GET` | `/api/catalog/filters` | Public | Catalog filter options |
| `GET` | `/api/catalog/:id` | Public | View an available/sold book and seller details |
| `GET` | `/api/listings` | Student | List signed-in student's books, including unavailable statuses |
| `POST` | `/api/listings` | Student | Submit a book for review |
| `GET` | `/api/listings/:id` | Owning student | View own listing |
| `PATCH` | `/api/listings/:id` | Owning student | Update own listing details or approved status |
| `DELETE` | `/api/listings/:id` | Owning student | Remove own listing |
| `PATCH` | `/api/users/me` | Student | Update name, phone, and profile image |
| `POST` | `/api/inquiries` | Student | Send inquiry about another owner's available listing |
| `GET` | `/api/inquiries` | Student | List inquiries sent and received by current account |
| `POST` | `/api/uploads/signature` | Signed in | Get a restricted Cloudinary upload signature |
| `GET` | `/api/admin/summary` | Admin | Dashboard totals |
| `GET` | `/api/admin/listings` | Admin | List all books, with owner and moderation data |
| `POST` | `/api/admin/listings` | Admin | Add book directly to available catalog |
| `PATCH` | `/api/admin/listings/:id` | Admin | Edit book details |
| `PATCH` | `/api/admin/listings/:id/review` | Admin | Approve or decline a student submission |
| `PATCH` | `/api/admin/listings/:id/status` | Admin | Change approved book status |
| `DELETE` | `/api/admin/listings/:id` | Admin | Remove book and its inquiries |
| `GET` | `/api/admin/accounts` | Admin | List accounts (without password hashes) |
| `PATCH` | `/api/admin/accounts/:id/status` | Admin | Suspend or restore account |
| `PATCH` | `/api/admin/accounts/:id/role` | Admin | Promote/demote account |
| `DELETE` | `/api/admin/accounts/:id` | Admin | Delete eligible account |
| `GET` | `/api/admin/inquiries` | Admin | List inquiries for moderation |
| `DELETE` | `/api/admin/inquiries/:id` | Admin | Remove inquiry |

### Catalog query parameters

`GET /api/catalog` accepts `query`, `course`, `condition`, `min`, `max`, `sort`, `availability`, `page`, and `limit`. The backend validates and normalizes input; supported sort/availability values are defined in `backend/src/validators/catalog.validation.js`. The public default contains available books. Private and pending books are not returned by public catalog routes.

### Example requests

Register a student (registration creates a student role; it cannot create an administrator):

```http
POST /api/auth/register
Content-Type: application/json

{"name":"Sam Student","email":"sam@example.edu","phone":"01012345678","password":"a-long-private-password"}
```

Create a listing:

```http
POST /api/listings
Content-Type: application/json

{"title":"Database System Concepts","author":"A. Silberschatz","course":"CS-322","isbn":"9780078022159","condition":"Good","price":250,"description":"A few notes in the first chapter.","cover":"https://res.cloudinary.com/example/image/upload/book.jpg","coverPublicId":"campus-book-exchange/books/example"}
```

Send an inquiry:

```http
POST /api/inquiries
Content-Type: application/json

{"listingId":"00000000-0000-4000-8000-000000000000","message":"Hi, is this book still available?"}
```

Admin review:

```http
PATCH /api/admin/listings/00000000-0000-4000-8000-000000000000/review
Content-Type: application/json

{"decision":"decline","reason":"Please add a clearer cover photo."}
```

The examples use illustrative UUIDs and values. Use the real IDs returned by the API. Never include passwords, session cookies, or Cloudinary secrets in shared examples.

## 7. Image upload flow

1. The signed-in browser requests `/api/uploads/signature` with a purpose of `book` or `avatar`.
2. The API validates the purpose and signs a narrowly scoped Cloudinary upload using server-only credentials.
3. The browser uploads the file to Cloudinary and receives a secure URL and public ID.
4. The browser submits the returned image reference as part of a listing or profile update.

Allowed image types and size are enforced by the upload flow/configuration. Keep `CLOUDINARY_API_SECRET` exclusively in the backend environment; never add it to frontend code or commit it.

## 8. Local development

1. Install Node.js 20+ and PostgreSQL.
2. Copy `backend/.env.example` to `backend/.env`; set `DATABASE_URL` and a random `SESSION_SECRET`. For Supabase, use its PostgreSQL connection string and follow `DATABASE_SSL` guidance in `backend/README.md`.
3. From `backend/`, run `npm install`, `npm run db:migrate`, and `npm run dev`.
4. Run Cloudflare Pages/Wrangler dev with `API_ORIGIN` pointing to the local API. A plain static server will not proxy API requests.
5. Visit `GET http://localhost:3000/api/health` to check the API and database.

For the first administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` in the local environment and run `npm run db:seed:admin` from `backend/`. The seed stores a bcrypt password hash. Do not put a real password in source control or documentation.

## 9. Production deployment

### Railway (API)

- Connect the repository and set the service root directory to `/backend`.
- Use `npm start` as the start command and Node.js 20 or newer.
- Configure `DATABASE_URL`, `DATABASE_SSL` as appropriate for the PostgreSQL provider, and a long random `SESSION_SECRET`.
- Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_UPLOAD_PRESET` for uploads.
- Apply migrations from the backend service environment using `npm run db:migrate` before first use or after schema changes.
- Create the first administrator using the secure seed process described in `backend/README.md`; never add a seeded admin password to Git.
- Confirm `/api/health` reports database status `ok`.

### Cloudflare Pages (frontend and proxy)

- Connect the repository root to Pages; the entry point is `index.html` and the proxy lives in `functions/api/[[path]].js`.
- `_routes.json` sends `/api/*` to the proxy function.
- The function uses its configured/default Railway API origin. Set `API_ORIGIN` to the HTTPS API origin when overriding it, without credentials or an extra path.
- After deploy, test registration/sign-in, browse, listing moderation, inquiry inbox, profile update, and image upload in the actual deployment.

Never commit `.env`, database URLs with passwords, API secrets, session secrets, private certificates other than the provider's public CA certificate, or real account credentials. Rotate any credential that has been exposed in chat, screenshots, or Git history.

## 10. Test and verify

Run unit tests from the repository root:

```sh
npm test --prefix backend
```

The current test suite covers catalog behavior, admin input validation, and validation boundaries for authentication, listings, profiles, inquiries, and uploads. It does not replace live database, browser, image upload, or deployed-role acceptance checks. Use the [Phase II readiness checklist](PHASE_II_READINESS.md) for a presentation run-through.

## 11. Known project boundary

The application implements student/admin marketplace flows and technical deployment integration. Contact between students is facilitated by private inquiries and displayed contact details; the platform does not currently provide live chat, email delivery, payment processing, shipping, or automated identity verification. UML diagrams in this document should be cross-checked with the final code before submission and may be rendered/exported as required by the course.
