-- MySQL initialization script
-- This runs automatically when the MySQL container starts for the first time

CREATE DATABASE IF NOT EXISTS restaurant_pos
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Grant privileges to the application user (created via env vars, but ensure access)
GRANT ALL PRIVILEGES ON restaurant_pos.* TO 'posuser'@'%';
FLUSH PRIVILEGES;

SET GLOBAL time_zone = '+07:00';
