# Phase II readiness review

This checklist maps the current repository to the Phase II rubric. It records code evidence separately from presentation and team evidence that must come from the project team.

| Rubric item | Repository evidence | Status / remaining work |
| --- | --- | --- |
| Diagrams (15) | [Project documentation](PROJECT_DOCUMENTATION.md) includes a domain UML class diagram, layered architecture diagrams, and a PostgreSQL ER diagram based on the migrations. | Review the diagrams against the final code and export them to the format requested by the course if Markdown diagrams are not accepted. |
| Data design (5) | Numbered PostgreSQL migrations define users, sessions, listings, inquiries, constraints, and indexes. | Implemented in code. |
| UI (5) | Root `index.html` loads assets from `frontend/`; `frontend/templates/` stores page markup, while `frontend/js/` handles behavior and API calls. | Implemented in code; verify the deployed Cloudflare Pages site during the demo. |
| Implementation (10) | Express API, PostgreSQL models, Cloudinary signing, Cloudflare Pages proxy, and Railway setup notes. | Implemented in code. Production credentials and deployment settings are external to this repository. |
| Validation (5) | Request validators cover auth, catalog, listings, users, inquiries, uploads, and admin actions. | Implemented; validator unit tests now cover the principal input boundaries. |
| CRUD operations (5) | Student listing/profile/inquiry operations and admin moderation/account operations are routed through services and models. | Implemented in code. |
| Design pattern (5) | Routes, controllers, services, models, validators, middleware, and config are separated by responsibility. | Implemented as a layered MVC/service structure. |
| Authentication (5) | Password hashing, PostgreSQL-backed sessions, role middleware, and protected upload/student/admin routes. | Implemented in code. Verify login, logout, session persistence, and role denial on the deployed environment before presentation. |
| Clean code (5) | Feature code uses dedicated modules and parameterized database queries. | Structure is in place. Keep migrations and feature logic in their existing folders as teammates contribute. |
| Test (10) | `backend/test/` includes catalog/admin service-validator tests and auth/listing/profile/inquiry/upload validator tests. | 28 automated tests pass. Database-backed end-to-end tests and browser acceptance checks are not included; perform the demo checklist below. |
| Plan & task distribution (5) | Git history records contributions, but the repository has no approved work plan or teammate assignment record. | Add the actual team plan and task split used by your group; do not submit this checklist as a substitute for your agreed distribution. |
| GitHub (5) | The repository is on `main` and has a shared commit history. | Keep the final reviewed changes committed and pushed; confirm the expected branch and latest commit before submission. |
| Individual discussion (20) | Cannot be evidenced by source files. | Each member should be ready to explain their own contribution, key code paths, database flow, and design decisions. |

## Demo checks

Run these against the deployed project before presenting:

1. Register a student, sign in, refresh the page, and sign out.
2. Create a book listing and verify that it appears as pending until an administrator approves it.
3. As a student, browse an approved book and send an inquiry; verify sender and recipient inboxes only show their own messages.
4. Update the profile and upload a book or avatar image; verify the image loads after refresh.
5. As an administrator, approve/decline a listing, change an account status, and confirm that a student cannot access admin routes.
6. Open `/api/health`; a healthy response should include both `status: "ok"` and `database: "ok"`.

Do not put database passwords, session secrets, or Cloudinary API secrets in this document or in GitHub.
