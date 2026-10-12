-- CaterConnect initial schema (ARCHITECTURE.md §5)
-- MySQL 8, InnoDB, utf8mb4.

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role ENUM('CUSTOMER', 'CATERER', 'ADMIN') NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NULL,
  status ENUM('ACTIVE', 'DEACTIVATED') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE customer_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  city VARCHAR(80) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_customer_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE caterer_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  business_name VARCHAR(160) NOT NULL,
  tagline VARCHAR(200) NULL,
  intro TEXT NULL,
  image_path VARCHAR(500) NULL,
  base_city VARCHAR(80) NOT NULL,
  capacity_min INT UNSIGNED NOT NULL,
  capacity_max INT UNSIGNED NOT NULL,
  price_min_pp INT UNSIGNED NULL,
  price_max_pp INT UNSIGNED NULL,
  advance_notice_days INT UNSIGNED NULL,
  packages JSON NULL,
  moderation_status ENUM('PENDING_REVIEW', 'APPROVED', 'SUSPENDED') NOT NULL DEFAULT 'PENDING_REVIEW',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_caterer_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_capacity_range CHECK (capacity_max >= capacity_min),
  CONSTRAINT chk_price_range CHECK (
    price_max_pp IS NULL
    OR price_min_pp IS NULL
    OR price_max_pp >= price_min_pp
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE INDEX idx_caterer_moderation ON caterer_profiles (moderation_status);
CREATE INDEX idx_caterer_base_city ON caterer_profiles (base_city);

CREATE TABLE caterer_service_areas (
  caterer_id INT UNSIGNED NOT NULL,
  city VARCHAR(80) NOT NULL,
  PRIMARY KEY (caterer_id, city),
  CONSTRAINT fk_service_area_caterer FOREIGN KEY (caterer_id) REFERENCES caterer_profiles (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE caterer_cuisines (
  caterer_id INT UNSIGNED NOT NULL,
  cuisine VARCHAR(80) NOT NULL,
  PRIMARY KEY (caterer_id, cuisine),
  CONSTRAINT fk_cuisine_caterer FOREIGN KEY (caterer_id) REFERENCES caterer_profiles (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE caterer_event_types (
  caterer_id INT UNSIGNED NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  PRIMARY KEY (caterer_id, event_type),
  CONSTRAINT fk_event_type_caterer FOREIGN KEY (caterer_id) REFERENCES caterer_profiles (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE caterer_meal_types (
  caterer_id INT UNSIGNED NOT NULL,
  meal_type VARCHAR(80) NOT NULL,
  PRIMARY KEY (caterer_id, meal_type),
  CONSTRAINT fk_meal_type_caterer FOREIGN KEY (caterer_id) REFERENCES caterer_profiles (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  event_date DATE NOT NULL,
  city VARCHAR(80) NOT NULL,
  guest_count INT UNSIGNED NOT NULL,
  cuisine VARCHAR(80) NOT NULL,
  meal_type VARCHAR(80) NOT NULL,
  max_budget INT UNSIGNED NOT NULL,
  additional_notes VARCHAR(1000) NULL,
  status ENUM('DRAFT', 'ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_event_customer FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
  INDEX idx_events_customer (customer_id, status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE enquiries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  caterer_id INT UNSIGNED NOT NULL,
  message VARCHAR(2000) NULL,
  status ENUM('SENT', 'VIEWED', 'QUOTED', 'DECLINED', 'WITHDRAWN', 'CLOSED') NOT NULL DEFAULT 'SENT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_enquiry_event_caterer UNIQUE (event_id, caterer_id),
  CONSTRAINT fk_enquiry_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
  CONSTRAINT fk_enquiry_customer FOREIGN KEY (customer_id) REFERENCES users (id),
  CONSTRAINT fk_enquiry_caterer FOREIGN KEY (caterer_id) REFERENCES users (id),
  INDEX idx_enquiries_caterer (caterer_id, status),
  INDEX idx_enquiries_customer (customer_id, status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE quotations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL,
  price_total INT UNSIGNED NOT NULL,
  guest_count INT UNSIGNED NOT NULL,
  menu_details TEXT NOT NULL,
  inclusions TEXT NULL,
  exclusions TEXT NULL,
  additional_charges VARCHAR(500) NULL,
  valid_until DATE NULL,
  status ENUM('SENT', 'REVISED', 'ACCEPTED', 'DECLINED', 'EXPIRED') NOT NULL DEFAULT 'SENT',
  revises_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_quotation_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT fk_quotation_revises FOREIGN KEY (revises_id) REFERENCES quotations (id),
  INDEX idx_quotations_enquiry (enquiry_id, status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE negotiation_notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NOT NULL,
  body VARCHAR(2000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_note_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT fk_note_author FOREIGN KEY (author_id) REFERENCES users (id),
  INDEX idx_notes_enquiry (enquiry_id, created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE agreements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL UNIQUE,
  quotation_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  caterer_id INT UNSIGNED NOT NULL,
  final_price INT UNSIGNED NOT NULL,
  status ENUM('ACCEPTED', 'DECLINED', 'CANCELLED') NOT NULL,
  cancel_reason VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_agreement_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id),
  CONSTRAINT fk_agreement_quotation FOREIGN KEY (quotation_id) REFERENCES quotations (id),
  CONSTRAINT fk_agreement_customer FOREIGN KEY (customer_id) REFERENCES users (id),
  CONSTRAINT fk_agreement_caterer FOREIGN KEY (caterer_id) REFERENCES users (id),
  INDEX idx_agreements_caterer (caterer_id, status),
  INDEX idx_agreements_customer (customer_id, status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  entity_type ENUM('ENQUIRY', 'QUOTATION', 'AGREEMENT', 'CATERER_PROFILE') NOT NULL,
  entity_id INT UNSIGNED NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_actor FOREIGN KEY (actor_id) REFERENCES users (id),
  INDEX idx_history_entity (entity_type, entity_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE saved_caterers (
  customer_id INT UNSIGNED NOT NULL,
  caterer_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (customer_id, caterer_id),
  CONSTRAINT fk_saved_customer FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_caterer FOREIGN KEY (caterer_id) REFERENCES users (id) ON DELETE CASCADE,
  INDEX idx_saved_caterer (caterer_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
