-- Create database only if it doesn't exist
CREATE DATABASE IF NOT EXISTS cico_tracker
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE cico_tracker;

-- Create table only if it doesn't exist
CREATE TABLE IF NOT EXISTS food_entries (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    dateTime DATETIME NOT NULL,
    foodName VARCHAR(255) NOT NULL,
    calories INT NOT NULL,
    servingSize INT NOT NULL,
    unit VARCHAR(50) NOT NULL
) ENGINE = INNODB;