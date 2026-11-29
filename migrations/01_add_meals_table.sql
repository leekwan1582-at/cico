USE cico_tracker;

-- Create table only if it doesn't exist
CREATE TABLE IF NOT EXISTS meals (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
) ENGINE = INNODB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

-- Insert seed rows, skipping any that already exist (idempotent)
INSERT INTO meals (id, name) VALUES
    (1, 'N/A'),
    (2, 'Breakfast'),
    (3, 'Lunch'),
    (4, 'Dinner'),
    (5, 'Snack')
ON DUPLICATE KEY UPDATE name = VALUES(name);