-- ============================================================================
-- TaskFlow - Gamified Student Productivity & Task Manager
-- Database Schema & Initial Seed Script
-- ============================================================================

CREATE DATABASE IF NOT EXISTS taskflow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE taskflow_db;

-- 1. Tasks Table
CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Academic',
  priority ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
  due_date DATE NULL,
  due_time TIME NULL,
  status ENUM('pending', 'completed') NOT NULL DEFAULT 'pending',
  is_focus BOOLEAN NOT NULL DEFAULT FALSE,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL
);

-- 2. User Settings & Gamification Profile Table
CREATE TABLE IF NOT EXISTS user_settings (
  id INT PRIMARY KEY DEFAULT 1,
  display_name VARCHAR(100) NOT NULL DEFAULT 'Student',
  email VARCHAR(150) NOT NULL DEFAULT 'student@dseu.ac.in',
  theme VARCHAR(50) NOT NULL DEFAULT 'lavender',
  accent_color VARCHAR(20) NOT NULL DEFAULT '#7c3aed',
  daily_goal INT NOT NULL DEFAULT 3,
  xp_points INT NOT NULL DEFAULT 120,
  current_streak INT NOT NULL DEFAULT 2,
  last_completed_date DATE NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 3. Achievements Table
CREATE TABLE IF NOT EXISTS achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  badge_key VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(100) NOT NULL,
  description VARCHAR(255) NOT NULL,
  icon VARCHAR(50) NOT NULL,
  unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  unlocked_at TIMESTAMP NULL
);

-- ============================================================================
-- Seed Default User Settings (Only if empty)
-- ============================================================================
INSERT IGNORE INTO user_settings (
  id, display_name, email, theme, accent_color, daily_goal, xp_points, current_streak, last_completed_date
) VALUES (
  1, 'B.Tech Student', 'student@dseu.ac.in', 'lavender', '#7c3aed', 3, 120, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY)
);

-- ============================================================================
-- Seed Achievements (Only if not already present)
-- ============================================================================
INSERT IGNORE INTO achievements (badge_key, title, description, icon, unlocked, unlocked_at) VALUES
  ('first_step', 'First Step', 'Complete your first task.', 'sparkles', TRUE, NOW()),
  ('getting_things_done', 'Getting Things Done', 'Complete 5 tasks.', 'check-circle-2', FALSE, NULL),
  ('consistency_star', 'Consistency Star', 'Complete tasks on 3 consecutive days.', 'flame', FALSE, NULL),
  ('productivity_champion', 'Productivity Champion', 'Complete 10 tasks.', 'trophy', FALSE, NULL);

-- ============================================================================
-- Seed Initial 7 Pending Tasks + 3 Completed Tasks (Run only on fresh DB)
-- ============================================================================
INSERT INTO tasks (title, description, category, priority, due_date, due_time, status, is_focus, xp_awarded, created_at, completed_at)
SELECT * FROM (
  SELECT 'Work on the ML Project.' AS title,
         NULL AS description,
         'Academic' AS category,
         'High' AS priority,
         NULL AS due_date,
         NULL AS due_time,
         'pending' AS status,
         TRUE AS is_focus,
         FALSE AS xp_awarded,
         NOW() AS created_at,
         NULL AS completed_at
  UNION ALL
  SELECT 'Complete the DSA Playlist with Practice.',
         'Complete the playlist and solve coding questions alongside it.',
         'Learning',
         'High',
         NULL,
         NULL,
         'pending',
         TRUE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'Work on My New Project Idea.',
         'Explore and develop the idea I have been thinking about.',
         'Personal Projects',
         'Medium',
         NULL,
         NULL,
         'pending',
         FALSE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'Complete the Deep Learning Playlist.',
         NULL,
         'Learning',
         'High',
         NULL,
         NULL,
         'pending',
         FALSE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'Geek Room DSEU Event Planning.',
         NULL,
         'Event Management',
         'High',
         NULL,
         NULL,
         'pending',
         FALSE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'Meet Juniors Regarding PR and Event Management.',
         NULL,
         'Geek Room DSEU',
         'Medium',
         NULL,
         NULL,
         'pending',
         FALSE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'Fill Internship Application Form.',
         NULL,
         'Career',
         'High',
         '2026-12-20',
         NULL,
         'pending',
         TRUE,
         FALSE,
         NOW(),
         NULL
  UNION ALL
  SELECT 'CS Syllabus Completed for End-Semester Exams.',
         NULL,
         'Academic',
         'High',
         NULL,
         NULL,
         'completed',
         FALSE,
         TRUE,
         DATE_SUB(NOW(), INTERVAL 3 DAY),
         DATE_SUB(NOW(), INTERVAL 2 DAY)
  UNION ALL
  SELECT 'Web Development Project Completed.',
         NULL,
         'Academic',
         'High',
         NULL,
         NULL,
         'completed',
         FALSE,
         TRUE,
         DATE_SUB(NOW(), INTERVAL 2 DAY),
         DATE_SUB(NOW(), INTERVAL 1 DAY)
  UNION ALL
  SELECT 'DL and ML Assignments Completed.',
         NULL,
         'Academic',
         'Medium',
         NULL,
         NULL,
         'completed',
         FALSE,
         TRUE,
         DATE_SUB(NOW(), INTERVAL 2 DAY),
         DATE_SUB(NOW(), INTERVAL 1 DAY)
) AS seed_data
WHERE NOT EXISTS (SELECT 1 FROM tasks LIMIT 1);
