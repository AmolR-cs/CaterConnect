-- CaterConnect forward-only migration: Add reason column to status_history
-- Supports admin moderation justification notes and audit tracking

ALTER TABLE status_history
  ADD COLUMN reason VARCHAR(500) NULL AFTER actor_id;
