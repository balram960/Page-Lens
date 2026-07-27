/*
# Create audits table (single-tenant, no auth)

1. Purpose
   Stores SEO audit reports produced by the page-audit tool. The app has no
   sign-in screen, so every row is intentionally shared/public and is written
   and read through the anon key.

2. New Tables
   - `audits`
     - `id` (uuid, primary key, auto-generated)
     - `url` (text, not null) — the audited page URL
     - `score` (integer, not null) — 0-100 SEO score derived from issues
     - `report` (jsonb, not null) — the full AuditReport payload (metrics + issues)
     - `created_at` (timestamptz, default now())

3. Indexes
   - `audits_created_at_idx` on `created_at` DESC for fast history listing.

4. Security
   - Enable RLS on `audits`.
   - Four separate CRUD policies scoped to `anon, authenticated` because the
     data is intentionally public/shared (single-tenant, no sign-in).

5. Notes
   - No `user_id` column or auth.users FK — this is a single-tenant app.
   - Policies use `USING (true)` / `WITH CHECK (true)` because all rows are
     intentionally public.
*/

CREATE TABLE IF NOT EXISTS audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL,
  score integer NOT NULL,
  report jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audits_created_at_idx ON audits (created_at DESC);

ALTER TABLE audits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_audits" ON audits;
CREATE POLICY "anon_select_audits" ON audits FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_audits" ON audits;
CREATE POLICY "anon_insert_audits" ON audits FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_audits" ON audits;
CREATE POLICY "anon_update_audits" ON audits FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_audits" ON audits;
CREATE POLICY "anon_delete_audits" ON audits FOR DELETE
  TO anon, authenticated USING (true);
