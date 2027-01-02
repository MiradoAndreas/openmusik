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

CREATE TABLE IF NOT EXISTS studio_audio (
  owner_id text NOT NULL,
  id text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  deleting boolean NOT NULL DEFAULT false,
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX IF NOT EXISTS studio_audio_expiry ON studio_audio (expires_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON studio_audio TO openmusik_songs;

CREATE OR REPLACE FUNCTION studio_imports(doc jsonb) RETURNS SETOF text
LANGUAGE sql IMMUTABLE AS $$
  SELECT DISTINCT split_part(src, '=', 2)
  FROM jsonb_array_elements(doc->'tracks') t,
       jsonb_array_elements(t->'clips') c,
       LATERAL (SELECT c->>'src' AS src) s
  WHERE src LIKE '/api/projects/audio?id=%'
$$;

INSERT INTO studio_audio(owner_id,id)
SELECT owner_id, studio_imports(document) FROM studio_projects
ON CONFLICT DO NOTHING;

-- Serialize new references against cleanup. Restart the undo grace period
-- on removal, even if the original upload is years old.
CREATE OR REPLACE FUNCTION protect_studio_imports() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  imports text[] := ARRAY(SELECT studio_imports(NEW.document));
  touched integer;
BEGIN
  UPDATE studio_audio SET expires_at = now() + interval '7 days'
    WHERE owner_id = NEW.owner_id AND id = ANY(imports) AND NOT deleting;
  GET DIAGNOSTICS touched = ROW_COUNT;
  IF touched <> cardinality(imports) THEN
    RAISE EXCEPTION 'Unavailable project import' USING ERRCODE = '23503';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    UPDATE studio_audio SET expires_at = now() + interval '7 days'
      WHERE owner_id = NEW.owner_id AND id IN (SELECT studio_imports(OLD.document));
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER protect_studio_imports
AFTER INSERT OR UPDATE OF document ON studio_projects
FOR EACH ROW EXECUTE FUNCTION protect_studio_imports();
