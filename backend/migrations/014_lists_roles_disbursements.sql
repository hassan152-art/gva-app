-- 014_lists_roles_disbursements.sql
--
-- 1. Orphan lists as real records (List 1, List 2 …) so a list can exist
--    before children are uploaded into it. orphans.list_name stays the link.
-- 2. Two more parties besides donors and admins:
--      orphan     — logs in with the orphan code + a PIN from the admin and
--                   sees the money that reached them, month by month
--      gaza_team  — the team in Gaza that hands the money over and uploads
--                   the receiving proof
-- 3. orphan_disbursements: the receiving proof per child per month.
-- 4. Complaints can come from orphans too.

-- 1. Lists -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orphan_lists (
  id         BIGSERIAL PRIMARY KEY,
  kind       TEXT        NOT NULL DEFAULT 'orphan' CHECK (kind IN ('orphan', 'student')),
  name       TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS orphan_lists_kind_name_uniq ON orphan_lists (kind, lower(name));

INSERT INTO orphan_lists (kind, name)
SELECT DISTINCT ON (record_kind, lower(trim(list_name))) record_kind, trim(list_name)
  FROM orphans
 WHERE NULLIF(trim(list_name), '') IS NOT NULL
ON CONFLICT DO NOTHING;

-- 2. Roles -------------------------------------------------------------------
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('sponsor', 'admin', 'orphan', 'gaza_team'));

-- An orphan login belongs to exactly one child.
ALTER TABLE users ADD COLUMN IF NOT EXISTS orphan_id BIGINT REFERENCES orphans (id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS users_orphan_id_uniq ON users (orphan_id) WHERE orphan_id IS NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_set_at TIMESTAMPTZ;

-- 3. Receiving proof from the Gaza team ---------------------------------------
CREATE TABLE IF NOT EXISTS orphan_disbursements (
  id           BIGSERIAL PRIMARY KEY,
  orphan_id    BIGINT        NOT NULL REFERENCES orphans (id) ON DELETE CASCADE,
  year         INTEGER       NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  month        INTEGER       NOT NULL CHECK (month BETWEEN 1 AND 12),
  amount       NUMERIC(12,2),
  currency     TEXT          NOT NULL DEFAULT 'USD',
  received_on  DATE          NOT NULL DEFAULT CURRENT_DATE,
  proof_url    TEXT          NOT NULL,
  note         TEXT,
  uploaded_by  BIGINT        REFERENCES users (id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orphan_disbursements_orphan_idx ON orphan_disbursements (orphan_id, year DESC, month DESC);
CREATE INDEX IF NOT EXISTS orphan_disbursements_month_idx ON orphan_disbursements (year, month);

-- 4. Complaints from orphans ----------------------------------------------------
ALTER TABLE ticket_messages DROP CONSTRAINT IF EXISTS ticket_messages_author_role_check;
ALTER TABLE ticket_messages ADD CONSTRAINT ticket_messages_author_role_check
  CHECK (author_role IN ('donor', 'admin', 'orphan', 'gaza_team'));
