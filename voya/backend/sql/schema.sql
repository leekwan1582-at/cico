-- =========================================================
-- schema.sql
-- Creates database, tables, and reference data scaffolding
-- for the SG–Yunnan 2026/27 trip itinerary.
-- Run:  mysql -u root -p < schema.sql
-- =========================================================

CREATE DATABASE IF NOT EXISTS yunnan_trip
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE yunnan_trip;

-- ---------------------------------------------------------
-- Reference tables
-- ---------------------------------------------------------
DROP TABLE IF EXISTS links;
DROP TABLE IF EXISTS activities;
DROP TABLE IF EXISTS itinerary_days;
DROP TABLE IF EXISTS accommodations;
DROP TABLE IF EXISTS transport_legs;
DROP TABLE IF EXISTS trips;
DROP TABLE IF EXISTS places;
DROP TABLE IF EXISTS cities;

CREATE TABLE cities (
    city_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    country        VARCHAR(100) NOT NULL DEFAULT 'China',
    UNIQUE KEY uq_city (name, country)
) ENGINE=InnoDB;

CREATE TABLE places (
    place_id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    city_id        INT UNSIGNED NOT NULL,
    name           VARCHAR(255) NOT NULL,
    name_cn        VARCHAR(255) NULL,
    category       ENUM('hotel','restaurant','cafe','attraction',
                        'village','station','airport','other')
                   NOT NULL DEFAULT 'other',
    address        VARCHAR(500) NULL,
    notes          TEXT NULL,
    FOREIGN KEY (city_id) REFERENCES cities(city_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Trips
-- ---------------------------------------------------------
CREATE TABLE trips (
    trip_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(200) NOT NULL,
    start_date     DATE NOT NULL,
    end_date       DATE NOT NULL,
    travellers     SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    notes          TEXT NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Transport legs
-- ---------------------------------------------------------
CREATE TABLE transport_legs (
    leg_id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    trip_id          INT UNSIGNED NOT NULL,
    leg_date         DATE NOT NULL,
    mode             ENUM('flight','train','taxi','charter',
                          'bus','ferry','other') NOT NULL,
    operator         VARCHAR(150) NULL,
    service_ref      VARCHAR(100) NULL,
    origin_place_id  INT UNSIGNED NULL,
    dest_place_id    INT UNSIGNED NULL,
    depart_at        DATETIME NULL,
    arrive_at        DATETIME NULL,
    duration_min     SMALLINT UNSIGNED NULL,
    seats            SMALLINT UNSIGNED NULL,
    cost             DECIMAL(10,2) NULL,
    currency         CHAR(3) NULL DEFAULT 'CNY',
    booking_status   ENUM('planned','booked','paid','cancelled')
                     NOT NULL DEFAULT 'planned',
    notes            TEXT NULL,
    FOREIGN KEY (trip_id)         REFERENCES trips(trip_id)         ON DELETE CASCADE,
    FOREIGN KEY (origin_place_id) REFERENCES places(place_id),
    FOREIGN KEY (dest_place_id)   REFERENCES places(place_id),
    INDEX ix_leg_date (trip_id, leg_date)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Accommodations
-- ---------------------------------------------------------
CREATE TABLE accommodations (
    stay_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    trip_id          INT UNSIGNED NOT NULL,
    place_id         INT UNSIGNED NOT NULL,
    check_in_date    DATE NOT NULL,
    check_out_date   DATE NOT NULL,
    nights           SMALLINT UNSIGNED
                     GENERATED ALWAYS AS (DATEDIFF(check_out_date, check_in_date)) STORED,
    room_type        VARCHAR(150) NULL,
    guests           SMALLINT UNSIGNED NULL,
    cost             DECIMAL(10,2) NULL,
    currency         CHAR(3) NULL DEFAULT 'CNY',
    booking_status   ENUM('candidate','booked','paid','cancelled')
                     NOT NULL DEFAULT 'candidate',
    booking_ref      VARCHAR(100) NULL,
    notes            TEXT NULL,
    FOREIGN KEY (trip_id)  REFERENCES trips(trip_id)  ON DELETE CASCADE,
    FOREIGN KEY (place_id) REFERENCES places(place_id),
    INDEX ix_stay_dates (trip_id, check_in_date, check_out_date)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Itinerary days + activities
-- ---------------------------------------------------------
CREATE TABLE itinerary_days (
    day_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    trip_id         INT UNSIGNED NOT NULL,
    day_date        DATE NOT NULL,
    base_city_id    INT UNSIGNED NULL,
    title           VARCHAR(200) NULL,
    notes           TEXT NULL,
    UNIQUE KEY uq_trip_day (trip_id, day_date),
    FOREIGN KEY (trip_id)      REFERENCES trips(trip_id)      ON DELETE CASCADE,
    FOREIGN KEY (base_city_id) REFERENCES cities(city_id)
) ENGINE=InnoDB;

CREATE TABLE activities (
    activity_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    day_id          INT UNSIGNED NOT NULL,
    place_id        INT UNSIGNED NULL,
    title           VARCHAR(200) NOT NULL,
    kind            ENUM('sightseeing','food','cafe','photo',
                         'hike','shopping','transfer','rest','other')
                    NOT NULL DEFAULT 'other',
    start_time      TIME NULL,
    end_time        TIME NULL,
    cost            DECIMAL(10,2) NULL,
    currency        CHAR(3) NULL DEFAULT 'CNY',
    notes           TEXT NULL,
    FOREIGN KEY (day_id)   REFERENCES itinerary_days(day_id) ON DELETE CASCADE,
    FOREIGN KEY (place_id) REFERENCES places(place_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Optional: candidate hotel links
-- ---------------------------------------------------------
CREATE TABLE links (
    link_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    entity_type    ENUM('trip','place','stay','activity','transport') NOT NULL,
    entity_id      INT UNSIGNED NOT NULL,
    url            VARCHAR(1000) NOT NULL,
    label          VARCHAR(200) NULL
) ENGINE=InnoDB;