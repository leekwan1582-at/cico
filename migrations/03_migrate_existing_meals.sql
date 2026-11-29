USE cico_tracker;

-- 1. Backfill any rows that still have no meal assigned
--    (only NULLs are touched, so this is safe to re-run)
UPDATE food_entries SET meal_id = 1 WHERE meal_id IS NULL;

-- 2. Drop the old FK only if it exists
SET @fk_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME        = 'food_entries'
      AND CONSTRAINT_NAME   = 'fk_food_entries_meals'
      AND CONSTRAINT_TYPE   = 'FOREIGN KEY'
);
SET @sql := IF(@fk_exists > 0,
    'ALTER TABLE food_entries DROP FOREIGN KEY fk_food_entries_meals',
    'SELECT ''fk_food_entries_meals not present'' AS message'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Make the column mandatory, only if it is still nullable
SET @col_nullable := (
    SELECT IS_NULLABLE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = 'food_entries'
      AND COLUMN_NAME  = 'meal_id'
);
SET @sql := IF(@col_nullable = 'YES',
    'ALTER TABLE food_entries
        MODIFY COLUMN meal_id INT UNSIGNED NOT NULL DEFAULT 1',
    'SELECT ''meal_id already NOT NULL'' AS message'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4. Re-add the FK with ON DELETE RESTRICT, only if missing
SET @fk_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME        = 'food_entries'
      AND CONSTRAINT_NAME   = 'fk_food_entries_meals'
      AND CONSTRAINT_TYPE   = 'FOREIGN KEY'
);
SET @sql := IF(@fk_exists = 0,
    'ALTER TABLE food_entries
        ADD CONSTRAINT fk_food_entries_meals
            FOREIGN KEY (meal_id) REFERENCES meals(id)
            ON DELETE RESTRICT
            ON UPDATE CASCADE',
    'SELECT ''fk_food_entries_meals already exists'' AS message'
);