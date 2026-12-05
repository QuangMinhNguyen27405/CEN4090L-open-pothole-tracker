DELETE FROM notifications WHERE type = 'role_changed';
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('report_reviewed', 'report_confirmed'));

DROP TABLE role_changes;
