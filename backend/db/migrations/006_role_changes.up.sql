CREATE TABLE role_changes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer REFERENCES users (id) ON DELETE SET NULL,
  changed_by integer REFERENCES users (id) ON DELETE SET NULL,
  old_role text NOT NULL CHECK (old_role IN ('user', 'admin')),
  new_role text NOT NULL CHECK (new_role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX role_changes_created_idx ON role_changes (created_at DESC);

ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('report_reviewed', 'report_confirmed', 'role_changed'));
