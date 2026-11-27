/**
 * config/database.js
 * ---------------------------------------------------------------------------
 * Configures the MySQL connection pool using `mysql2/promise` and handles
 * automatic schema creation + one-time initial data seeding.
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || 'localhost';
const IS_CLOUD_DB = DB_HOST !== 'localhost' && DB_HOST !== '127.0.0.1';
const RAW_DB_NAME = (process.env.DB_NAME || 'taskflow_db').trim();
// TiDB Cloud's 'sys' is a restricted system schema; use 'taskflow_db' instead
const DB_NAME = IS_CLOUD_DB && RAW_DB_NAME.toLowerCase() === 'sys' ? 'taskflow_db' : RAW_DB_NAME;

const DB_CONFIG = {
  host: DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // Return DATE/DATETIME/TIMESTAMP as clean strings
  ...(IS_CLOUD_DB || process.env.DB_SSL === 'true'
    ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }
    : {})
};

// Connection pool used across all Express routes
const pool = mysql.createPool(DB_CONFIG);

/**
 * Ensures the database, tables, and initial seed records exist.
 * Safe to call on every server startup — preloaded tasks are inserted ONLY
 * when the `tasks` table is completely empty.
 */
async function initializeDatabase() {
  // 1. Connect without specifying database first so we can CREATE DATABASE IF NOT EXISTS
  const bootstrapConn = await mysql.createConnection({
    host: DB_CONFIG.host,
    port: DB_CONFIG.port,
    user: DB_CONFIG.user,
    password: DB_CONFIG.password,
    ...(DB_CONFIG.ssl ? { ssl: DB_CONFIG.ssl } : {})
  });

  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await bootstrapConn.end();
  }

  // 2. Create tables if they do not exist
  await pool.query(`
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
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_settings (
      id INT PRIMARY KEY DEFAULT 1,
      display_name VARCHAR(100) NOT NULL DEFAULT 'B.Tech Student',
      email VARCHAR(150) NOT NULL DEFAULT 'student@dseu.ac.in',
      theme VARCHAR(50) NOT NULL DEFAULT 'lavender',
      accent_color VARCHAR(20) NOT NULL DEFAULT '#7c3aed',
      daily_goal INT NOT NULL DEFAULT 3,
      xp_points INT NOT NULL DEFAULT 120,
      current_streak INT NOT NULL DEFAULT 2,
      last_completed_date DATE NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS achievements (
      id INT AUTO_INCREMENT PRIMARY KEY,
      badge_key VARCHAR(50) NOT NULL UNIQUE,
      title VARCHAR(100) NOT NULL,
      description VARCHAR(255) NOT NULL,
      icon VARCHAR(50) NOT NULL,
      unlocked BOOLEAN NOT NULL DEFAULT FALSE,
      unlocked_at TIMESTAMP NULL
    )
  `);

  // 3. Seed default user_settings row (id = 1)
  await pool.query(`
    INSERT IGNORE INTO user_settings (
      id, display_name, email, theme, accent_color, daily_goal, xp_points, current_streak, last_completed_date
    ) VALUES (
      1, 'B.Tech Student', 'student@dseu.ac.in', 'lavender', '#7c3aed', 3, 120, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY)
    )
  `);

  // 4. Seed achievements
  const defaultAchievements = [
    ['first_step', 'First Step', 'Complete your first task.', 'sparkles', true],
    ['getting_things_done', 'Getting Things Done', 'Complete 5 tasks.', 'check-circle-2', false],
    ['consistency_star', 'Consistency Star', 'Complete tasks on 3 consecutive days.', 'flame', false],
    ['productivity_champion', 'Productivity Champion', 'Complete 10 tasks.', 'trophy', false]
  ];

  for (const [badgeKey, title, description, icon, unlocked] of defaultAchievements) {
    await pool.query(
      `INSERT IGNORE INTO achievements (badge_key, title, description, icon, unlocked, unlocked_at)
       VALUES (?, ?, ?, ?, ?, ${unlocked ? 'NOW()' : 'NULL'})`,
      [badgeKey, title, description, icon, unlocked]
    );
  }

  // 5. Seed initial 7 pending + 3 completed tasks ONLY if tasks table is empty
  const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM tasks');
  if (countRows[0].total === 0) {
    const seedTasks = [
      // 7 Preloaded Pending Tasks
      {
        title: 'Work on the ML Project.',
        description: null,
        category: 'Academic',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: true,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Complete the DSA Playlist with Practice.',
        description: 'Complete the playlist and solve coding questions alongside it.',
        category: 'Learning',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: true,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Work on My New Project Idea.',
        description: 'Explore and develop the idea I have been thinking about.',
        category: 'Personal Projects',
        priority: 'Medium',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: false,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Complete the Deep Learning Playlist.',
        description: null,
        category: 'Learning',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: false,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Geek Room DSEU Event Planning.',
        description: null,
        category: 'Event Management',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: false,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Meet Juniors Regarding PR and Event Management.',
        description: null,
        category: 'Geek Room DSEU',
        priority: 'Medium',
        due_date: null,
        due_time: null,
        status: 'pending',
        is_focus: false,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      {
        title: 'Fill Internship Application Form.',
        description: null,
        category: 'Career',
        priority: 'High',
        due_date: '2026-12-20',
        due_time: null,
        status: 'pending',
        is_focus: true,
        xp_awarded: false,
        days_ago_created: 0,
        days_ago_completed: null
      },
      // 3 Preloaded Completed Tasks
      {
        title: 'CS Syllabus Completed for End-Semester Exams.',
        description: null,
        category: 'Academic',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'completed',
        is_focus: false,
        xp_awarded: true,
        days_ago_created: 3,
        days_ago_completed: 2
      },
      {
        title: 'Web Development Project Completed.',
        description: null,
        category: 'Academic',
        priority: 'High',
        due_date: null,
        due_time: null,
        status: 'completed',
        is_focus: false,
        xp_awarded: true,
        days_ago_created: 2,
        days_ago_completed: 1
      },
      {
        title: 'DL and ML Assignments Completed.',
        description: null,
        category: 'Academic',
        priority: 'Medium',
        due_date: null,
        due_time: null,
        status: 'completed',
        is_focus: false,
        xp_awarded: true,
        days_ago_created: 2,
        days_ago_completed: 1
      }
    ];

    for (const task of seedTasks) {
      await pool.query(
        `INSERT INTO tasks (
          title, description, category, priority, due_date, due_time,
          status, is_focus, xp_awarded, created_at, completed_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          DATE_SUB(NOW(), INTERVAL ? DAY),
          ${task.days_ago_completed !== null ? 'DATE_SUB(NOW(), INTERVAL ? DAY)' : 'NULL'}
        )`,
        task.days_ago_completed !== null
          ? [
              task.title,
              task.description,
              task.category,
              task.priority,
              task.due_date,
              task.due_time,
              task.status,
              task.is_focus,
              task.xp_awarded,
              task.days_ago_created,
              task.days_ago_completed
            ]
          : [
              task.title,
              task.description,
              task.category,
              task.priority,
              task.due_date,
              task.due_time,
              task.status,
              task.is_focus,
              task.xp_awarded,
              task.days_ago_created
            ]
      );
    }
    console.log('Seeded initial 7 pending and 3 completed tasks into taskflow_db.');
  }
}

module.exports = {
  pool,
  initializeDatabase
};
