ALTER TABLE users
  ADD COLUMN notify_report_reviewed boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_report_confirmed boolean NOT NULL DEFAULT true;

CREATE TABLE notifications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('report_reviewed', 'report_confirmed')),
  pothole_id integer REFERENCES potholes (id) ON DELETE CASCADE,
  message text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
