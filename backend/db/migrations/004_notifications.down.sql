DROP TABLE notifications;

ALTER TABLE users
  DROP COLUMN notify_report_reviewed,
  DROP COLUMN notify_report_confirmed;
