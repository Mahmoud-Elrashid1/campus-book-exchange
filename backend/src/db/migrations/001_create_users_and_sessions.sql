CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  email varchar(254) NOT NULL,
  phone varchar(40) NOT NULL,
  password_hash varchar(255) NOT NULL,
  role varchar(16) NOT NULL DEFAULT 'student'
    CHECK (role IN ('student', 'admin')),
  status varchar(16) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),
  avatar_url text,
  avatar_public_id varchar(255),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (lower(email));
CREATE INDEX users_status_role_idx ON users (status, role);

CREATE TABLE "session" (
  sid varchar NOT NULL COLLATE "default",
  sess json NOT NULL,
  expire timestamp(6) NOT NULL,
  CONSTRAINT session_pkey PRIMARY KEY (sid)
);

CREATE INDEX IDX_session_expire ON "session" (expire);
