CREATE TABLE listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title varchar(200) NOT NULL,
  author varchar(160),
  isbn varchar(32),
  course varchar(80),
  condition varchar(24) NOT NULL
    CHECK (condition IN ('New', 'Like new', 'Good', 'Fair', 'Worn')),
  description text NOT NULL,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  status varchar(24) NOT NULL DEFAULT 'pending_approval'
    CHECK (status IN ('pending_approval', 'available', 'sold', 'hidden', 'declined')),
  cover_url text,
  cover_public_id varchar(255),
  color varchar(7) NOT NULL DEFAULT '#E4472B'
    CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  decline_reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX listings_public_created_idx ON listings (created_at DESC)
  WHERE status = 'available';
CREATE INDEX listings_owner_created_idx ON listings (owner_id, created_at DESC);
CREATE INDEX listings_status_created_idx ON listings (status, created_at DESC);
CREATE INDEX listings_course_idx ON listings (lower(course));
CREATE INDEX listings_condition_idx ON listings (condition);
