-- Create database only if it doesn't exist
CREATE DATABASE IF NOT EXISTS cico_tracker
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE cico_tracker;

-- ============================================================================
-- 1. Meals Table & Seed Data
-- ============================================================================
CREATE TABLE IF NOT EXISTS meals (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

INSERT INTO meals (id, name) VALUES
    (1, 'N/A'),
    (2, 'Breakfast'),
    (3, 'Lunch'),
    (4, 'Dinner'),
    (5, 'Snack')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- ============================================================================
-- 2. Food Entries Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS food_entries (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    dateTime DATETIME NOT NULL,
    foodName VARCHAR(255) NOT NULL,
    calories INT NOT NULL,
    servingSize INT NOT NULL,
    unit VARCHAR(50) NOT NULL,
    meal_id INT UNSIGNED NOT NULL DEFAULT 1,
    CONSTRAINT fk_food_entries_meals
        FOREIGN KEY (meal_id) REFERENCES meals(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

-- ============================================================================
-- 3. Tags Table & Seed Data
-- ============================================================================
CREATE TABLE IF NOT EXISTS tags (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    UNIQUE KEY uq_tags_name (name)
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

INSERT INTO tags (name)
SELECT t.name
FROM (
    SELECT 'Vegan'       AS name UNION ALL
    SELECT 'Vegetarian'  UNION ALL
    SELECT 'Gluten-Free' UNION ALL
    SELECT 'Low Carb'    UNION ALL
    SELECT 'Low Fat'
) AS t
LEFT JOIN tags existing ON existing.name = t.name
WHERE existing.id IS NULL;

-- ============================================================================
-- 4. Food Entries - Tags Junction Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS food_entries_tags (
    food_entry_id INT UNSIGNED NOT NULL,
    tag_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (food_entry_id, tag_id),
    KEY idx_food_entries_tags_tag (tag_id),
    CONSTRAINT fk_food_entries_tags_entry
        FOREIGN KEY (food_entry_id) REFERENCES food_entries(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_food_entries_tags_tag
        FOREIGN KEY (tag_id) REFERENCES tags(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
