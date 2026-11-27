# TaskFlow – Gamified Student Productivity & Task Manager

> **"Plan it. Do it. Celebrate it. ✨"**  
> *"Small Steps. Big Dreams. Magical Progress. ✨"*

**Live Demo:** https://taskflow-student-productivity.vercel.app/index.html

TaskFlow is a full-stack web application built for a B.Tech Web Development practical project using **HTML5**, **CSS3**, **Vanilla JavaScript**, **Node.js**, **Express.js**, and **MySQL (`mysql2`)**.

---

## Key Features

- **Modern Pastel SaaS Dashboard**: Real-time statistics (Total, Pending, Completed, Overdue), circular completion progress ring, weekly productivity bar chart, priority breakdown, upcoming deadlines, and recent activity.
- **Signature Magical Task Completion Animation**: Completing a pending task triggers an animated tick, sparkling stars, colorful confetti, smooth card glow, XP reward, achievement checks, and motivational toast messages.
- **Today's Focus**: Pin 2–3 priority tasks directly to the home dashboard.
- **Internship Countdown**: Live countdown to `20 December 2026`.
- **Full CRUD Task Management**: Create, read, update, delete (with confirmation dialog), filter, search, sort by deadline, and switch between Card View and HTML Table View.
- **7 Complete Pages**: Dashboard, My Tasks, Pending Tasks, Completed Tasks, Calendar, Productivity Analytics, and Settings.
- **Gamification**: XP points (with anti-farming guard), daily completion streak, level progress bar, and unlockable achievement badges.

---

## Project Structure

```
TaskFlow/
├── public/
│   ├── index.html          # Dashboard
│   ├── tasks.html          # All Tasks (Card + HTML Table View, Filters, Search)
│   ├── pending.html        # Pending Tasks
│   ├── completed.html      # Completed Tasks
│   ├── calendar.html       # Monthly Calendar & Deadlines
│   ├── analytics.html      # Productivity Analytics & Achievements
│   ├── settings.html       # User Preferences & Theme Settings
│   ├── css/
│   │   └── style.css       # Pastel SaaS styles, responsive grid, animations
│   └── js/
│       ├── app.js          # Fetch API wrapper, theme sync, quotes, countdown
│       ├── tasks.js        # Task CRUD, DOM rendering, modals, filters
│       └── animations.js   # Sparkles, confetti, motivational toasts
├── config/
│   └── database.js         # MySQL2 pool & one-time auto-seeding
├── routes/
│   └── taskRoutes.js       # Express REST API endpoints
├── database/
│   └── taskflow.sql        # Standalone MySQL schema & seed SQL
├── server.js               # Express server entry point
├── package.json
├── .env.example
└── .gitignore
```

---

## Setup & Installation

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure MySQL Credentials
Copy `.env.example` to `.env` and update `DB_PASSWORD` with your local MySQL root password:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=taskflow_db
```

### 3. Initialize the Database
You have two options:
- **Automatic (Recommended)**: Simply start the server (`npm start`). `config/database.js` automatically creates `taskflow_db`, all tables (`tasks`, `user_settings`, `achievements`), and seeds the 7 pending + 3 completed tasks once if the `tasks` table is empty.
- **Manual via MySQL CLI / Workbench**: Run `database/taskflow.sql`.

### 4. Run the Application
```bash
npm start
```
Then open **http://localhost:3000** in your browser.

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/tasks` | Retrieve all tasks (supports `status`, `category`, `priority`, `search`, `sort`) |
| `GET` | `/api/tasks/:id` | Retrieve a single task by ID |
| `POST` | `/api/tasks` | Create a new task |
| `PUT` | `/api/tasks/:id` | Update an existing task |
| `PATCH` | `/api/tasks/:id/complete` | Toggle completion status + award XP/streak/achievements |
| `PATCH` | `/api/tasks/:id/focus` | Toggle Today's Focus pin |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/analytics` | Get real-time dashboard & analytics statistics |
| `GET` | `/api/settings` | Get user profile & theme settings |
| `PUT` | `/api/settings` | Update user profile & theme settings |
