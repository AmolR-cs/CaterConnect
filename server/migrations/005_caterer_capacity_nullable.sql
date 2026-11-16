-- Forward-only migration: Make capacity_min and capacity_max nullable for newly registered caterer profiles
-- Supports honest incomplete profile states on caterer self-registration

ALTER TABLE caterer_profiles
  MODIFY COLUMN capacity_min INT UNSIGNED NULL,
  MODIFY COLUMN capacity_max INT UNSIGNED NULL;
