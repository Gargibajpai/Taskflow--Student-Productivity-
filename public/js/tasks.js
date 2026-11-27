/**
 * public/js/tasks.js
 * ---------------------------------------------------------------------------
 * Task management logic: Fetch CRUD operations, DOM rendering (cards & tables),
 * filtering/sorting, Add/Edit modal handling, Delete confirmation, and
 * magical task completion integration.
 */

const TaskManager = (() => {
  let currentTasks = [];
  let onTasksChangedCallback = null;
  let pendingDeleteId = null;

  /**
   * Builds a deadline badge with countdown when a due_date is present.
   */
  function renderDeadlineBadge(task) {
    if (!task.due_date) return '';
    const days = window.TaskFlowApp.getDaysRemaining(task.due_date);
    let countdownText = '';
    if (task.status === 'pending') {
      if (days > 0) countdownText = ` (${days}d left)`;
      else if (days === 0) countdownText = ' (Due Today!)';
      else countdownText = ` (${Math.abs(days)}d overdue)`;
    }
    const formatted = window.TaskFlowApp.formatDate(task.due_date);
    const timePart = task.due_time ? ` · ${String(task.due_time).slice(0, 5)}` : '';
    return `<span class="badge badge-deadline">
      <i data-lucide="calendar-clock" style="width:13px;height:13px;"></i>
      ${formatted}${timePart}${countdownText}
    </span>`;
  }

  /**
   * Creates a single task card DOM element.
   */
  function createTaskCard(task, options = {}) {
    const { escapeHtml, formatDate } = window.TaskFlowApp;
    const isCompleted = task.status === 'completed';

    const card = document.createElement('article');
    card.className = `task-card ${isCompleted ? 'completed' : ''}`;
    card.dataset.taskId = task.id;

    const priorityClass = `badge-${(task.priority || 'Medium').toLowerCase()}`;

    card.innerHTML = `
      <div class="task-left">
        <button
          type="button"
          class="task-checkbox ${isCompleted ? 'checked' : ''}"
          title="${isCompleted ? 'Mark as pending' : 'Complete task'}"
          aria-label="Toggle completion for ${escapeHtml(task.title)}"
        >
          <i data-lucide="check" style="width:15px;height:15px;"></i>
        </button>
        <div class="task-body">
          <div class="task-title">${escapeHtml(task.title)}</div>
          ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
          <div class="task-meta">
            <span class="badge badge-category">${escapeHtml(task.category)}</span>
            <span class="badge ${priorityClass}">${escapeHtml(task.priority)} Priority</span>
            ${renderDeadlineBadge(task)}
            ${task.is_focus && !isCompleted ? '<span class="badge badge-focus">⭐ Today\'s Focus</span>' : ''}
            ${
              isCompleted && task.completed_at
                ? `<span class="badge badge-completed">✓ Completed ${formatDate(task.completed_at)}</span>`
                : ''
            }
          </div>
        </div>
      </div>
      <div class="task-actions">
        ${
          !isCompleted && !options.hideFocusBtn
            ? `<button type="button" class="btn-icon focus-btn" title="${
                task.is_focus ? "Remove from Today's Focus" : "Pin to Today's Focus"
              }">
                <i data-lucide="star" style="width:16px;height:16px;${
                  task.is_focus ? 'fill:#f59e0b;color:#f59e0b;' : ''
                }"></i>
              </button>`
            : ''
        }
        <button type="button" class="btn-icon edit-btn" title="Edit task">
          <i data-lucide="pencil" style="width:15px;height:15px;"></i>
        </button>
        <button type="button" class="btn-icon delete delete-btn" title="Delete task">
          <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
        </button>
      </div>
    `;

    // Wire up interactive event listeners
    const checkboxBtn = card.querySelector('.task-checkbox');
    checkboxBtn.addEventListener('click', () => handleToggleComplete(task.id, card));

    const focusBtn = card.querySelector('.focus-btn');
    if (focusBtn) {
      focusBtn.addEventListener('click', () => handleToggleFocus(task.id));
    }

    card.querySelector('.edit-btn').addEventListener('click', () => openTaskModal(task));
    card.querySelector('.delete-btn').addEventListener('click', () => openDeleteModal(task));

    return card;
  }

  /**
   * Renders an array of tasks into a container as cards.
   */
  function renderTaskList(container, tasks, emptyMessage = 'No tasks found.') {
    if (!container) return;
    container.innerHTML = '';

    if (!tasks || tasks.length === 0) {
      container.innerHTML = `<div class="empty-state">${emptyMessage}</div>`;
      return;
    }

    tasks.forEach((task) => {
      container.appendChild(createTaskCard(task));
    });

    if (window.lucide) window.lucide.createIcons();
  }

  /**
   * Renders tasks into an HTML <table> for structured record viewing.
   */
  function renderTaskTable(tbody, tasks) {
    if (!tbody) return;
    const { escapeHtml, formatDate } = window.TaskFlowApp;
    tbody.innerHTML = '';

    if (!tasks || tasks.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">No matching tasks found.</td></tr>`;
      return;
    }

    tasks.forEach((task) => {
      const tr = document.createElement('tr');
      const isCompleted = task.status === 'completed';
      const priorityClass = `badge-${(task.priority || 'Medium').toLowerCase()}`;

      tr.innerHTML = `
        <td>
          <button type="button" class="task-checkbox ${isCompleted ? 'checked' : ''}" title="Toggle completion">
            <i data-lucide="check" style="width:14px;height:14px;"></i>
          </button>
        </td>
        <td>
          <div style="font-weight:700;${isCompleted ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
            ${escapeHtml(task.title)}
          </div>
          ${task.description ? `<div style="font-size:0.78rem;color:var(--text-secondary);">${escapeHtml(task.description)}</div>` : ''}
        </td>
        <td><span class="badge badge-category">${escapeHtml(task.category)}</span></td>
        <td><span class="badge ${priorityClass}">${escapeHtml(task.priority)}</span></td>
        <td>${task.due_date ? formatDate(task.due_date) : '<span style="color:var(--text-muted);">—</span>'}</td>
        <td>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-icon edit-btn" title="Edit"><i data-lucide="pencil" style="width:14px;height:14px;"></i></button>
            <button type="button" class="btn-icon delete delete-btn" title="Delete"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>
          </div>
        </td>
      `;

      tr.querySelector('.task-checkbox').addEventListener('click', () => handleToggleComplete(task.id, tr));
      tr.querySelector('.edit-btn').addEventListener('click', () => openTaskModal(task));
      tr.querySelector('.delete-btn').addEventListener('click', () => openDeleteModal(task));
      tbody.appendChild(tr);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  /**
   * Fetches tasks from the backend with optional query filters.
   */
  async function fetchTasks(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        params.append(key, val);
      }
    });
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await window.TaskFlowApp.apiRequest(`/api/tasks${query}`);
    currentTasks = res.data || [];
    return currentTasks;
  }

  /**
   * Handles completing or un-completing a task via PATCH /api/tasks/:id/complete.
   * Triggers the signature magical animation ONLY when pending -> completed.
   */
  async function handleToggleComplete(taskId, element) {
    try {
      const res = await window.TaskFlowApp.apiRequest(`/api/tasks/${taskId}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({})
      });

      if (res.transitionedToCompleted && window.TaskFlowAnimations) {
        window.TaskFlowAnimations.celebrateTaskCompletion(
          element,
          res.xpGained,
          res.newlyUnlockedAchievements,
          res.allTasksCompleted
        );
      } else if (window.TaskFlowAnimations) {
        window.TaskFlowAnimations.showToast('Task moved back to pending.', 'Keep organizing at your own pace!');
      }

      await window.TaskFlowApp.syncUserHeaderAndTheme();

      // Small delay when celebrating so the user enjoys the card animation before list refresh
      const delay = res.transitionedToCompleted ? 650 : 120;
      setTimeout(() => {
        if (typeof onTasksChangedCallback === 'function') {
          onTasksChangedCallback();
        }
      }, delay);
    } catch (err) {
      alert(`Error updating task: ${err.message}`);
    }
  }

  /**
   * Toggles Today's Focus status for a task.
   */
  async function handleToggleFocus(taskId) {
    try {
      await window.TaskFlowApp.apiRequest(`/api/tasks/${taskId}/focus`, {
        method: 'PATCH'
      });
      if (typeof onTasksChangedCallback === 'function') {
        onTasksChangedCallback();
      }
    } catch (err) {
      alert(`Error updating focus: ${err.message}`);
    }
  }

  /**
   * Opens the Add / Edit Task Modal.
   */
  function openTaskModal(task = null) {
    const modal = document.getElementById('taskModal');
    if (!modal) return;

    const form = document.getElementById('taskForm');
    const titleEl = document.getElementById('taskModalTitle');
    const submitBtn = document.getElementById('taskSubmitBtn');

    form.reset();
    document.getElementById('taskIdInput').value = task ? task.id : '';

    if (task) {
      titleEl.textContent = 'Edit Task';
      submitBtn.textContent = 'Save Changes';
      document.getElementById('taskTitleInput').value = task.title || '';
      document.getElementById('taskDescInput').value = task.description || '';
      document.getElementById('taskCategoryInput').value = task.category || 'Academic';
      document.getElementById('taskPriorityInput').value = task.priority || 'Medium';
      document.getElementById('taskDueDateInput').value = task.due_date ? String(task.due_date).slice(0, 10) : '';
      document.getElementById('taskDueTimeInput').value = task.due_time ? String(task.due_time).slice(0, 5) : '';
      const focusCheckbox = document.getElementById('taskFocusInput');
      if (focusCheckbox) focusCheckbox.checked = Boolean(task.is_focus);
    } else {
      titleEl.textContent = 'Add New Task';
      submitBtn.textContent = 'Add Task';
    }

    modal.classList.add('open');
  }

  function closeTaskModal() {
    const modal = document.getElementById('taskModal');
    if (modal) modal.classList.remove('open');
  }

  /**
   * Opens the Delete Confirmation Modal.
   */
  function openDeleteModal(task) {
    pendingDeleteId = task.id;
    const modal = document.getElementById('deleteModal');
    const nameSpan = document.getElementById('deleteTaskTitle');
    if (nameSpan) nameSpan.textContent = task.title;
    if (modal) modal.classList.add('open');
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    const modal = document.getElementById('deleteModal');
    if (modal) modal.classList.remove('open');
  }

  /**
   * Wires up modal form submission and delete confirmation buttons.
   */
  function initModals(onChange) {
    onTasksChangedCallback = onChange;

    const taskForm = document.getElementById('taskForm');
    if (taskForm) {
      taskForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!taskForm.checkValidity()) {
          taskForm.reportValidity();
          return;
        }

        const id = document.getElementById('taskIdInput').value;
        const payload = {
          title: document.getElementById('taskTitleInput').value.trim(),
          description: document.getElementById('taskDescInput').value.trim(),
          category: document.getElementById('taskCategoryInput').value,
          priority: document.getElementById('taskPriorityInput').value,
          due_date: document.getElementById('taskDueDateInput').value || null,
          due_time: document.getElementById('taskDueTimeInput').value || null,
          is_focus: document.getElementById('taskFocusInput')?.checked || false
        };

        try {
          if (id) {
            await window.TaskFlowApp.apiRequest(`/api/tasks/${id}`, {
              method: 'PUT',
              body: JSON.stringify(payload)
            });
            window.TaskFlowAnimations?.showToast('Task updated! ✏️', payload.title);
          } else {
            await window.TaskFlowApp.apiRequest('/api/tasks', {
              method: 'POST',
              body: JSON.stringify(payload)
            });
            window.TaskFlowAnimations?.showToast('New task added! ✨', payload.title);
          }

          closeTaskModal();
          if (typeof onTasksChangedCallback === 'function') {
            onTasksChangedCallback();
          }
        } catch (err) {
          alert(`Could not save task: ${err.message}`);
        }
      });
    }

    // Close buttons
    document.querySelectorAll('[data-close-task-modal]').forEach((btn) => {
      btn.addEventListener('click', closeTaskModal);
    });

    document.querySelectorAll('[data-close-delete-modal]').forEach((btn) => {
      btn.addEventListener('click', closeDeleteModal);
    });

    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async () => {
        if (!pendingDeleteId) return;
        try {
          await window.TaskFlowApp.apiRequest(`/api/tasks/${pendingDeleteId}`, {
            method: 'DELETE'
          });
          closeDeleteModal();
          window.TaskFlowAnimations?.showToast('Task deleted.', 'Database updated.');
          if (typeof onTasksChangedCallback === 'function') {
            onTasksChangedCallback();
          }
        } catch (err) {
          alert(`Could not delete task: ${err.message}`);
        }
      });
    }

    // Global "Add New Task" triggers
    document.querySelectorAll('[data-open-add-task]').forEach((btn) => {
      btn.addEventListener('click', () => openTaskModal(null));
    });
  }

  return {
    fetchTasks,
    renderTaskList,
    renderTaskTable,
    openTaskModal,
    initModals,
    getCurrentTasks: () => currentTasks
  };
})();

window.TaskManager = TaskManager;
