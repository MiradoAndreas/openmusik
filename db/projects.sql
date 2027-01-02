CREATE TABLE IF NOT EXISTS studio_projects (
  owner_id text NOT NULL,
  id uuid NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  document jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX IF NOT EXISTS studio_projects_recent
  ON studio_projects (owner_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE ON studio_projects TO openmusik_songs;
