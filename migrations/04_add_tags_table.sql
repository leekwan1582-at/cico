USE cico_tracker;

-- Create tags table only if it doesn't exist
CREATE TABLE IF NOT EXISTS tags (
    id   INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    UNIQUE KEY uq_tags_name (name)
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

-- Seed tags idempotently: INSERT ... SELECT with a LEFT JOIN guard
-- (works because tags.name is now UNIQUE)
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

-- Create junction table only if it doesn't exist
CREATE TABLE IF NOT EXISTS food_entries_tags (
    food_entry_id INT UNSIGNED NOT NULL,
    tag_id        INT UNSIGNED NOT NULL,
    PRIMARY KEY (food_entry_id, tag_id),
    KEY idx_food_entries_tags_tag (tag_id),
    CONSTRAINT fk_food_entries_tags_entry
        FOREIGN KEY (food_entry_id) REFERENCES food_entries(id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_food_entries_tags_tag
        FOREIGN KEY (tag_id) REFERENCES tags(id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;