-- NeuroSense / brainactivity database
-- Run with: "D:\xamppp\mysql\bin\mysql.exe" -u root < schema.sql

CREATE DATABASE IF NOT EXISTS brainactivity CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE brainactivity;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  role ENUM('admin','assistant') NOT NULL DEFAULT 'assistant',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- default login: admin / admin123  (change the password after first login)
INSERT INTO users (username, password_hash, name, role, active)
VALUES ('admin', '$2y$10$ZIiJ/ik4R5JvNCiSFJOdd.pqCCZRYqVXBJlN3GZKOmfTSa9peGQCK', 'Administrator', 'admin', 1)
ON DUPLICATE KEY UPDATE username = username;

CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO settings (id, data)
VALUES (1, JSON_OBJECT('settings', JSON_OBJECT('name', 'Neuroscience Immersion Retreat', 'fac', '', 'notch', 50)))
ON DUPLICATE KEY UPDATE id = id;

-- Each of the following stores one JSON document per row, keyed by the
-- client-generated id (e.g. "p1700000000000"), mirroring exactly what the
-- browser used to keep in localStorage. api/data.php upserts/deletes rows;
-- api/load.php reads them back as plain arrays for the frontend to consume.

CREATE TABLE IF NOT EXISTS participants (
  id VARCHAR(64) PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(64) PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS snapshots (
  id VARCHAR(64) PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS questionnaires (
  id VARCHAR(64) PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notes (
  id VARCHAR(64) PRIMARY KEY,
  data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
