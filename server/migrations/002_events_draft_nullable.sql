-- 002_events_draft_nullable.sql
-- Forward-only. Do not edit after it has been applied.
--
-- Wizard drafts are persisted as DRAFT events (ARCHITECTURE.md §4: wizard state is
-- saved via the API so it can be resumed). A draft may be partially filled, so the
-- seven requirement columns must accept NULL. The service layer enforces that all
-- requirements are present before an event may become ACTIVE.

ALTER TABLE events
  MODIFY event_type VARCHAR(80) NULL,
  MODIFY event_date DATE NULL,
  MODIFY city VARCHAR(80) NULL,
  MODIFY guest_count INT UNSIGNED NULL,
  MODIFY cuisine VARCHAR(80) NULL,
  MODIFY meal_type VARCHAR(80) NULL,
  MODIFY max_budget INT UNSIGNED NULL;
