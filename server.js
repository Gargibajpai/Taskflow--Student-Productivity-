/**
 * server.js
 * ---------------------------------------------------------------------------
 * Main Node.js + Express server for TaskFlow.
 * Initializes MySQL database & tables, mounts REST API routes, and serves
 * the multi-page HTML5/CSS3/Vanilla JS frontend from /public.
 */

const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initializeDatabase } = require('./config/database');
const taskRoutes = require('./routes/taskRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================================
// Express Middleware
// ============================================================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files (HTML, CSS, JS, assets)
app.use(express.static(path.join(__dirname, 'public')));

// Ensure MySQL database & tables are initialized before handling API requests
// (Works cleanly on both local server and Vercel serverless cold starts)
let dbInitPromise = null;
function ensureDbInitialized() {
  if (!dbInitPromise) {
    dbInitPromise = initializeDatabase().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await ensureDbInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// REST API Routes
// ============================================================================
app.use('/api', taskRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'TaskFlow', timestamp: new Date().toISOString() });
});

// Handle unknown API routes with 404 JSON
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Global error-handling middleware
app.use((err, req, res, next) => {
  console.error('[Server Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error.'
  });
});

// ============================================================================
// Initialize MySQL and Start Server (Local) / Export App (Vercel)
// ============================================================================
if (!process.env.VERCEL && require.main === module) {
  ensureDbInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`TaskFlow server is running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize MySQL database:', err.message);
      console.error('Please verify your .env MySQL credentials and ensure MySQL is running.');
      process.exit(1);
    });
}

module.exports = app;
