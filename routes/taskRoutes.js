/**
 * routes/taskRoutes.js
 * ---------------------------------------------------------------------------
 * Express REST API routes for TaskFlow:
 * - Full CRUD for tasks (parameterized SQL queries)
 * - Task completion toggle with XP, streak, and achievement gamification
 * - Today's focus toggle
 * - Real-time analytics calculated from MySQL records
 * - User settings & preferences
 */

const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');

const VALID_PRIORITIES = ['High', 'Medium', 'Low'];
const VALID_STATUSES = ['pending', 'completed'];

// XP reward by priority level
const XP_BY_PRIORITY = {
  High: 50,
  Medium: 30,
  Low: 20
};

/**
 * Helper: Recalculate and unlock achievements based on current database state.
 * Returns an array of newly unlocked achievement objects.
 */
async function evaluateAchievements() {
  const [[{ completedCount }]] = await pool.query(
    "SELECT COUNT(*) AS completedCount FROM tasks WHERE status = 'completed'"
  );
  const [[settings]] = await pool.query('SELECT current_streak FROM user_settings WHERE id = 1');
  const streak = settings ? settings.current_streak : 0;

  const unlockConditions = [
    { key: 'first_step', met: completedCount >= 1 },
    { key: 'getting_things_done', met: completedCount >= 5 },
    { key: 'consistency_star', met: streak >= 3 },
    { key: 'productivity_champion', met: completedCount >= 10 }
  ];

  const newlyUnlocked = [];

  for (const condition of unlockConditions) {
    if (!condition.met) continue;

    const [rows] = await pool.query(
      'SELECT * FROM achievements WHERE badge_key = ? AND unlocked = FALSE',
      [condition.key]
    );

    if (rows.length > 0) {
      await pool.query(
        'UPDATE achievements SET unlocked = TRUE, unlocked_at = NOW() WHERE badge_key = ?',
        [condition.key]
      );
      newlyUnlocked.push({ ...rows[0], unlocked: true });
    }
  }

  return newlyUnlocked;
}

/**
 * GET /api/tasks
 * Retrieve all tasks with optional filtering and sorting.
 */
router.get('/tasks', async (req, res, next) => {
  try {
    const { status, category, priority, search, sort, focus } = req.query;

    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params = [];

    if (status && VALID_STATUSES.includes(status)) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (priority && VALID_PRIORITIES.includes(priority)) {
      sql += ' AND priority = ?';
      params.push(priority);
    }

    if (focus === 'true' || focus === '1') {
      sql += ' AND is_focus = TRUE';
    }

    if (search && search.trim() !== '') {
      sql += ' AND (title LIKE ? OR description LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }

    // Sorting options
    if (sort === 'deadline_asc') {
      sql += ' ORDER BY (due_date IS NULL) ASC, due_date ASC, due_time ASC, id DESC';
    } else if (sort === 'deadline_desc') {
      sql += ' ORDER BY (due_date IS NULL) ASC, due_date DESC, id DESC';
    } else if (sort === 'priority') {
      sql += " ORDER BY FIELD(priority, 'High', 'Medium', 'Low'), id DESC";
    } else {
      sql += ' ORDER BY created_at DESC, id DESC';
    }

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/tasks/:id
 * Retrieve a single task by ID.
 */
router.get('/tasks/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    }

    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/tasks
 * Create a new task with server-side input validation.
 */
router.post('/tasks', async (req, res, next) => {
  try {
    const { title, description, category, priority, due_date, due_time, is_focus } = req.body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const cleanTitle = title.trim().slice(0, 255);
    const cleanDesc = description && description.trim() !== '' ? description.trim() : null;
    const cleanCategory = category && category.trim() !== '' ? category.trim().slice(0, 100) : 'Academic';
    const cleanPriority = VALID_PRIORITIES.includes(priority) ? priority : 'Medium';
    const cleanDueDate = due_date && due_date.trim() !== '' ? due_date.trim() : null;
    const cleanDueTime = due_time && due_time.trim() !== '' ? due_time.trim() : null;
    const cleanFocus = Boolean(is_focus);

    const [result] = await pool.query(
      `INSERT INTO tasks (title, description, category, priority, due_date, due_time, status, is_focus)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [cleanTitle, cleanDesc, cleanCategory, cleanPriority, cleanDueDate, cleanDueTime, cleanFocus]
    );

    const [createdRows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: createdRows[0]
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/tasks/:id
 * Update an existing task's details.
 */
router.put('/tasks/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    }

    const [existingRows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const existing = existingRows[0];
    const { title, description, category, priority, due_date, due_time, status, is_focus } = req.body;

    if (title !== undefined && (typeof title !== 'string' || title.trim().length === 0)) {
      return res.status(400).json({ success: false, message: 'Task title cannot be empty.' });
    }

    const updatedTitle = title !== undefined ? title.trim().slice(0, 255) : existing.title;
    const updatedDesc =
      description !== undefined ? (description && description.trim() !== '' ? description.trim() : null) : existing.description;
    const updatedCategory =
      category !== undefined && category.trim() !== '' ? category.trim().slice(0, 100) : existing.category;
    const updatedPriority = priority !== undefined && VALID_PRIORITIES.includes(priority) ? priority : existing.priority;
    const updatedDueDate =
      due_date !== undefined ? (due_date && due_date.trim() !== '' ? due_date.trim() : null) : existing.due_date;
    const updatedDueTime =
      due_time !== undefined ? (due_time && due_time.trim() !== '' ? due_time.trim() : null) : existing.due_time;
    const updatedStatus = status !== undefined && VALID_STATUSES.includes(status) ? status : existing.status;
    const updatedFocus = is_focus !== undefined ? Boolean(is_focus) : Boolean(existing.is_focus);

    let completedAtSql = 'completed_at';
    if (updatedStatus === 'completed' && existing.status === 'pending') {
      completedAtSql = 'NOW()';
    } else if (updatedStatus === 'pending') {
      completedAtSql = 'NULL';
    }

    await pool.query(
      `UPDATE tasks
       SET title = ?, description = ?, category = ?, priority = ?,
           due_date = ?, due_time = ?, status = ?, is_focus = ?,
           completed_at = ${completedAtSql}
       WHERE id = ?`,
      [
        updatedTitle,
        updatedDesc,
        updatedCategory,
        updatedPriority,
        updatedDueDate,
        updatedDueTime,
        updatedStatus,
        updatedFocus,
        taskId
      ]
    );

    const [updatedRows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    res.json({
      success: true,
      message: 'Task updated successfully.',
      data: updatedRows[0]
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/tasks/:id/complete
 * Toggle or explicitly set task completion status.
 * Awards XP only once per task (prevents XP farming on repeated toggles).
 */
router.patch('/tasks/:id/complete', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    }

    const [existingRows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const task = existingRows[0];
    const requestedStatus = req.body && VALID_STATUSES.includes(req.body.status) ? req.body.status : null;
    const nextStatus = requestedStatus || (task.status === 'pending' ? 'completed' : 'pending');

    const transitionedToCompleted = task.status === 'pending' && nextStatus === 'completed';

    let xpGained = 0;

    if (nextStatus === 'completed') {
      // Mark completed; if XP hasn't been awarded yet, award it now
      if (!task.xp_awarded) {
        xpGained = XP_BY_PRIORITY[task.priority] || 30;
        await pool.query(
          "UPDATE tasks SET status = 'completed', completed_at = NOW(), xp_awarded = TRUE WHERE id = ?",
          [taskId]
        );
        await pool.query('UPDATE user_settings SET xp_points = xp_points + ? WHERE id = 1', [xpGained]);
      } else {
        await pool.query("UPDATE tasks SET status = 'completed', completed_at = NOW() WHERE id = ?", [taskId]);
      }

      // Update daily completion streak if last_completed_date is not today
      const [[settings]] = await pool.query(
        'SELECT current_streak, last_completed_date, CURDATE() AS today, DATE_SUB(CURDATE(), INTERVAL 1 DAY) AS yesterday FROM user_settings WHERE id = 1'
      );

      if (settings) {
        const lastDate = settings.last_completed_date ? String(settings.last_completed_date).slice(0, 10) : null;
        const today = String(settings.today).slice(0, 10);
        const yesterday = String(settings.yesterday).slice(0, 10);

        if (lastDate !== today) {
          const newStreak = lastDate === yesterday ? settings.current_streak + 1 : 1;
          await pool.query(
            'UPDATE user_settings SET current_streak = ?, last_completed_date = CURDATE() WHERE id = 1',
            [newStreak]
          );
        }
      }
    } else {
      // Revert to pending (keep xp_awarded flag so XP cannot be farmed repeatedly)
      await pool.query("UPDATE tasks SET status = 'pending', completed_at = NULL WHERE id = ?", [taskId]);
    }

    const newlyUnlockedAchievements = await evaluateAchievements();

    // Check if ALL tasks are now completed
    const [[{ pendingCount }]] = await pool.query(
      "SELECT COUNT(*) AS pendingCount FROM tasks WHERE status = 'pending'"
    );
    const [[{ totalCount }]] = await pool.query('SELECT COUNT(*) AS totalCount FROM tasks');

    const [updatedRows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);

    res.json({
      success: true,
      message:
        nextStatus === 'completed' ? 'Task marked as completed!' : 'Task moved back to pending.',
      data: updatedRows[0],
      transitionedToCompleted,
      xpGained,
      newlyUnlockedAchievements,
      allTasksCompleted: totalCount > 0 && pendingCount === 0
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/tasks/:id/focus
 * Toggle a task's "Today's Focus" status.
 */
router.patch('/tasks/:id/focus', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    }

    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const nextFocus = !Boolean(rows[0].is_focus);
    await pool.query('UPDATE tasks SET is_focus = ? WHERE id = ?', [nextFocus, taskId]);
    const [updated] = await pool.query('SELECT * FROM tasks WHERE id = ?', [taskId]);

    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/tasks/:id
 * Permanently delete a task from MySQL.
 */
router.delete('/tasks/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    }

    const [result] = await pool.query('DELETE FROM tasks WHERE id = ?', [taskId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    res.json({ success: true, message: 'Task deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/analytics
 * Compute dashboard & analytics statistics directly from MySQL records.
 */
router.get('/analytics', async (req, res, next) => {
  try {
    const [[counts]] = await pool.query(`
      SELECT
        COUNT(*) AS totalTasks,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingTasks,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedTasks,
        SUM(CASE WHEN status = 'pending' AND due_date IS NOT NULL AND due_date < CURDATE() THEN 1 ELSE 0 END) AS overdueTasks,
        SUM(CASE WHEN status = 'completed' AND DATE(completed_at) = CURDATE() THEN 1 ELSE 0 END) AS todayCompleted
      FROM tasks
    `);

    const total = Number(counts.totalTasks) || 0;
    const pending = Number(counts.pendingTasks) || 0;
    const completed = Number(counts.completedTasks) || 0;
    const overdue = Number(counts.overdueTasks) || 0;
    const todayCompleted = Number(counts.todayCompleted) || 0;
    const completionPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Priority breakdown (all tasks & pending tasks)
    const [priorityRows] = await pool.query(`
      SELECT priority,
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
             SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending
      FROM tasks
      GROUP BY priority
    `);

    // Category breakdown
    const [categoryRows] = await pool.query(`
      SELECT category,
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
      FROM tasks
      GROUP BY category
      ORDER BY total DESC
    `);

    // Weekly productivity (last 7 days including today)
    const [weeklyRows] = await pool.query(`
      SELECT DATE(completed_at) AS day, COUNT(*) AS count
      FROM tasks
      WHERE status = 'completed'
        AND completed_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY DATE(completed_at)
      ORDER BY day ASC
    `);

    // Recent activity (latest 5 completed or created tasks)
    const [recentActivity] = await pool.query(`
      SELECT id, title, category, priority, status, created_at, completed_at
      FROM tasks
      ORDER BY COALESCE(completed_at, created_at) DESC
      LIMIT 5
    `);

    // Upcoming deadlines (pending tasks with a due_date)
    const [upcomingDeadlines] = await pool.query(`
      SELECT id, title, category, priority, due_date, due_time
      FROM tasks
      WHERE status = 'pending' AND due_date IS NOT NULL
      ORDER BY due_date ASC, due_time ASC
      LIMIT 5
    `);

    // Today's focus tasks (up to 3 pending focus tasks)
    const [focusTasks] = await pool.query(`
      SELECT *
      FROM tasks
      WHERE status = 'pending' AND is_focus = TRUE
      ORDER BY FIELD(priority, 'High', 'Medium', 'Low'), id ASC
      LIMIT 3
    `);

    // User settings & gamification profile
    const [[settings]] = await pool.query('SELECT * FROM user_settings WHERE id = 1');
    const [achievements] = await pool.query('SELECT * FROM achievements ORDER BY id ASC');

    // Weekly productivity score (0 - 100 based on completion % + streak bonus)
    const weeklyCompletions = weeklyRows.reduce((sum, r) => sum + Number(r.count), 0);
    const streakBonus = Math.min((settings?.current_streak || 0) * 5, 25);
    const weeklyScore = Math.min(100, Math.round(completionPercentage * 0.75 + streakBonus));

    res.json({
      success: true,
      data: {
        summary: {
          totalTasks: total,
          pendingTasks: pending,
          completedTasks: completed,
          overdueTasks: overdue,
          todayCompleted,
          completionPercentage,
          weeklyCompletions,
          weeklyScore
        },
        priorityBreakdown: priorityRows,
        categoryBreakdown: categoryRows,
        weeklyProductivity: weeklyRows,
        recentActivity,
        upcomingDeadlines,
        focusTasks,
        gamification: {
          xpPoints: settings ? settings.xp_points : 0,
          currentStreak: settings ? settings.current_streak : 0,
          dailyGoal: settings ? settings.daily_goal : 3,
          achievements
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/settings
 * Retrieve user settings & profile.
 */
router.get('/settings', async (req, res, next) => {
  try {
    const [[settings]] = await pool.query('SELECT * FROM user_settings WHERE id = 1');
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/settings
 * Update user settings (display name, email, theme, accent color, daily goal).
 */
router.put('/settings', async (req, res, next) => {
  try {
    const { display_name, email, theme, accent_color, daily_goal } = req.body;

    if (!display_name || display_name.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Display name is required.' });
    }

    const goal = Number(daily_goal);
    if (!Number.isInteger(goal) || goal < 1 || goal > 20) {
      return res.status(400).json({ success: false, message: 'Daily goal must be between 1 and 20.' });
    }

    await pool.query(
      `UPDATE user_settings
       SET display_name = ?, email = ?, theme = ?, accent_color = ?, daily_goal = ?
       WHERE id = 1`,
      [
        display_name.trim().slice(0, 100),
        (email || 'student@dseu.ac.in').trim().slice(0, 150),
        (theme || 'lavender').trim().slice(0, 50),
        (accent_color || '#7c3aed').trim().slice(0, 20),
        goal
      ]
    );

    const [[updated]] = await pool.query('SELECT * FROM user_settings WHERE id = 1');
    res.json({ success: true, message: 'Settings saved successfully.', data: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
