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

ALTER TABLE songs ADD COLUMN IF NOT EXISTS prompt text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS favorite boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS trashed boolean NOT NULL DEFAULT false;
GRANT UPDATE (name, favorite, trashed) ON songs TO openmusik_songs;

CREATE TABLE IF NOT EXISTS credit_ledger (
 org_id text NOT NULL,
 event text NOT NULL,
 delta integer NOT NULL CHECK (delta <> 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (org_id,event)
);
GRANT SELECT, INSERT ON credit_ledger TO openmusik_songs;
