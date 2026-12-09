-- 015_orphan_tasks.sql
--
-- Tasks ("assignments") the team gives a child, e.g. a thank-you letter for the
-- sponsor, a school result or a photo. The child answers in the app with a note
-- and a photo/file. Admin approves it; approved answers marked "share with
-- sponsor" show under that child in the sponsor's app.

CREATE TABLE IF NOT EXISTS orphan_tasks (
  id                 BIGSERIAL PRIMARY KEY,
  orphan_id          BIGINT      NOT NULL REFERENCES orphans (id) ON DELETE CASCADE,
  title              TEXT        NOT NULL,
  details            TEXT,
  due_date           DATE,
  share_with_sponsor BOOLEAN     NOT NULL DEFAULT TRUE,
  status             TEXT        NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'submitted', 'approved', 'returned')),
  answer_text        TEXT,
  answer_url         TEXT,
  submitted_at       TIMESTAMPTZ,
  admin_note         TEXT,
  reviewed_by        BIGINT      REFERENCES users (id) ON DELETE SET NULL,
  reviewed_at        TIMESTAMPTZ,
  created_by         BIGINT      REFERENCES users (id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orphan_tasks_orphan_idx ON orphan_tasks (orphan_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orphan_tasks_status_idx ON orphan_tasks (status, created_at DESC);
