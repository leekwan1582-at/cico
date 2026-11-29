USE cico_tracker;

-- Add meal_id column only if it doesn't already exist
SET @col_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = 'food_entries'
      AND COLUMN_NAME  = 'meal_id'
);

SET @sql := IF(@col_exists = 0,
    'ALTER TABLE food_entries
        ADD COLUMN meal_id INT UNSIGNED NULL DEFAULT NULL',
    'SELECT ''meal_id column already exists'' AS message'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add foreign key only if it doesn't already exist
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
            ON DELETE SET NULL
            ON UPDATE CASCADE',
    'SELECT ''fk_food_entries_meals already exists'' AS message'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;