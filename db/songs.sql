CREATE TABLE IF NOT EXISTS songs (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  name text NOT NULL,
  seconds integer NOT NULL,
  instrumental boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS songs_by_owner ON songs (owner_id, created_at DESC);
GRANT SELECT, INSERT ON songs TO openmusik_songs;
