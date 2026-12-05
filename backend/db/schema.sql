CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  username text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  password_hash text,
  firebase_uid text UNIQUE,
  avatar_url text,
  is_active boolean NOT NULL DEFAULT true,
  token_version integer NOT NULL DEFAULT 0,
  notify_report_reviewed boolean NOT NULL DEFAULT true,
  notify_report_confirmed boolean NOT NULL DEFAULT true,
  terms_version text,
  terms_accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE potholes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  location geography(Point, 4326) NOT NULL,
  confidence real NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  detection_count integer NOT NULL DEFAULT 1 CHECK (detection_count > 0),
  verified boolean NOT NULL DEFAULT false,
  reported_by integer REFERENCES users (id) ON DELETE SET NULL,
  image_urls text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_detected_at timestamptz NOT NULL DEFAULT now(),
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'verified', 'rejected')),
  reviewed_by integer REFERENCES users (id) ON DELETE SET NULL,
  reviewed_at timestamptz
);

CREATE INDEX potholes_location_idx ON potholes USING gist (location);
CREATE INDEX potholes_review_queue_idx ON potholes (review_status, last_detected_at DESC);

CREATE TABLE detections (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pothole_id integer NOT NULL REFERENCES potholes (id) ON DELETE CASCADE,
  location geography(Point, 4326) NOT NULL,
  confidence real NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  model_version text NOT NULL,
  gps_accuracy real CHECK (gps_accuracy >= 0),
  image_path text,
  captured_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id integer REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX detections_pothole_id_idx ON detections (pothole_id);
CREATE INDEX detections_user_id_idx ON detections (user_id);

CREATE TABLE confirmations (
  pothole_id integer NOT NULL REFERENCES potholes (id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  still_there boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pothole_id, user_id)
);

CREATE TABLE notifications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('report_reviewed', 'report_confirmed', 'role_changed')),
  pothole_id integer REFERENCES potholes (id) ON DELETE CASCADE,
  message text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE role_changes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer REFERENCES users (id) ON DELETE SET NULL,
  changed_by integer REFERENCES users (id) ON DELETE SET NULL,
  old_role text NOT NULL CHECK (old_role IN ('user', 'admin')),
  new_role text NOT NULL CHECK (new_role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX role_changes_created_idx ON role_changes (created_at DESC);
