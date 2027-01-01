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

CREATE TABLE IF NOT EXISTS workspaces (
 org_id text NOT NULL, name text NOT NULL, pinned boolean NOT NULL DEFAULT false,
 edited timestamptz DEFAULT now(), PRIMARY KEY(org_id,name)
);
GRANT SELECT,INSERT,UPDATE ON workspaces TO openmusik_songs;
ALTER TABLE songs ADD COLUMN IF NOT EXISTS workspace text NOT NULL DEFAULT 'My Workspace',
 ADD COLUMN IF NOT EXISTS family uuid,
 ADD COLUMN IF NOT EXISTS removed_at timestamptz,
 ADD COLUMN IF NOT EXISTS share_key uuid UNIQUE,
 ADD COLUMN IF NOT EXISTS downloads boolean NOT NULL DEFAULT false;
UPDATE songs SET removed_at=now() WHERE trashed AND removed_at IS NULL;
GRANT UPDATE(workspace,removed_at,share_key,downloads) ON songs TO openmusik_songs;
CREATE TABLE IF NOT EXISTS stopped_runs(org_id text NOT NULL, run_id text PRIMARY KEY);
GRANT SELECT,INSERT ON stopped_runs TO openmusik_songs;

CREATE OR REPLACE FUNCTION public.purge_expired_song(target uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
 DELETE FROM public.songs WHERE id=target AND trashed AND removed_at<=now()-interval '30 days';
$$;
REVOKE ALL ON FUNCTION public.purge_expired_song(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_expired_song(uuid) TO openmusik_songs;
