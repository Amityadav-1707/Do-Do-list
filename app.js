const STORAGE_KEY = "todo_list_app_tasks_v1";

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const formError = document.getElementById("form-error");
const taskListEl = document.getElementById("task-list");
const emptyStateEl = document.getElementById("empty-state");
const emptyTitleEl = document.getElementById("empty-title");
const emptyHintEl = document.getElementById("empty-hint");
const summaryTextEl = document.getElementById("summary-text");
const saveStatusEl = document.getElementById("save-status");
const saveBtn = document.getElementById("save-btn");
const clearCompletedBtn = document.getElementById("clear-completed-btn");
const filterButtons = document.querySelectorAll(".filter-btn");

const countAllEl = document.getElementById("count-all");
const countActiveEl = document.getElementById("count-active");
const countCompletedEl = document.getElementById("count-completed");

let tasks = loadTasks();
let activeFilter = "all";
let saveStatusTimer = null;

/**
 * Load saved tasks safely from LocalStorage.
 */
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to read tasks from LocalStorage:", error);
    return [];
  }
}

/**
 * Persist tasks to LocalStorage and update the save status badge.
 */
function saveTasks(label = "Saved") {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    showSaveStatus(label);
    return true;
  } catch (error) {
    console.error("Failed to save tasks to LocalStorage:", error);
    saveStatusEl.textContent = "Storage unavailable";
    return false;
  }
}

function showSaveStatus(label) {
  clearTimeout(saveStatusTimer);
  saveStatusEl.textContent = "Saving...";
  saveStatusEl.classList.add("is-saving");

  saveStatusTimer = setTimeout(() => {
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    saveStatusEl.textContent = `${label} at ${time}`;
    saveStatusEl.classList.remove("is-saving");
  }, 150);
}

function createTask(text) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    completed: false,
    createdAt: new Date().toISOString(),
  };
}

function addTask(rawText) {
  const text = rawText.trim();
  if (!text) {
    showFormError("Please enter a task before adding.");
    return;
  }

  clearFormError();
  tasks.unshift(createTask(text));
  saveTasks("Saved");
  render();
  taskInput.value = "";
  taskInput.focus();
}

function toggleTask(taskId) {
  tasks = tasks.map((task) =>
    task.id === taskId ? { ...task, completed: !task.completed } : task
  );
  saveTasks("Saved");
  render();
}

function deleteTask(taskId) {
  tasks = tasks.filter((task) => task.id !== taskId);
  saveTasks("Saved");
  render();
}

function clearCompletedTasks() {
  tasks = tasks.filter((task) => !task.completed);
  saveTasks("Saved");
  render();
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
  taskInput.setAttribute("aria-invalid", "true");
}

function clearFormError() {
  formError.textContent = "";
  formError.hidden = true;
  taskInput.removeAttribute("aria-invalid");
}

function getFilteredTasks() {
  if (activeFilter === "active") {
    return tasks.filter((task) => !task.completed);
  }
  if (activeFilter === "completed") {
    return tasks.filter((task) => task.completed);
  }
  return tasks;
}

function formatCreatedTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `Added ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item${task.completed ? " is-completed" : ""}`;
  li.dataset.id = task.id;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Mark "${task.text}" as ${task.completed ? "incomplete" : "complete"}`);

  const content = document.createElement("div");
  content.className = "task-content";

  const textEl = document.createElement("p");
  textEl.className = "task-text";
  textEl.textContent = task.text;

  const metaEl = document.createElement("span");
  metaEl.className = "task-meta";
  metaEl.textContent = task.completed ? "Completed" : formatCreatedTime(task.createdAt);

  content.append(textEl, metaEl);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "icon-btn";
  deleteBtn.dataset.action = "delete";
  deleteBtn.setAttribute("aria-label", `Delete "${task.text}"`);
  deleteBtn.title = "Delete task";
  deleteBtn.textContent = "×";

  actions.appendChild(deleteBtn);
  li.append(checkbox, content, actions);
  return li;
}

function updateEmptyState(visibleCount) {
  if (visibleCount > 0) {
    emptyStateEl.hidden = true;
    return;
  }

  emptyStateEl.hidden = false;
  if (tasks.length === 0) {
    emptyTitleEl.textContent = "No tasks yet";
    emptyHintEl.textContent = "Type a task above and press Enter or click Add Task.";
  } else if (activeFilter === "active") {
    emptyTitleEl.textContent = "All caught up";
    emptyHintEl.textContent = "Every task on your list is marked done.";
  } else {
    emptyTitleEl.textContent = "No completed tasks";
    emptyHintEl.textContent = "Check off a task to see it listed here.";
  }
}

function updateCounts() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const active = total - completed;

  countAllEl.textContent = String(total);
  countActiveEl.textContent = String(active);
  countCompletedEl.textContent = String(completed);

  summaryTextEl.textContent =
    active === 1 ? "1 task remaining" : `${active} tasks remaining`;

  clearCompletedBtn.hidden = completed === 0;
}

function render() {
  const visibleTasks = getFilteredTasks();
  taskListEl.replaceChildren(...visibleTasks.map(renderTaskItem));
  updateEmptyState(visibleTasks.length);
  updateCounts();
}

// Event Listeners
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask(taskInput.value);
});

taskInput.addEventListener("input", () => {
  if (!formError.hidden && taskInput.value.trim()) {
    clearFormError();
  }
});

taskListEl.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".task-checkbox");
  if (!checkbox) return;
  const item = checkbox.closest(".task-item");
  if (item) toggleTask(item.dataset.id);
});

taskListEl.addEventListener("click", (event) => {
  const deleteBtn = event.target.closest('[data-action="delete"]');
  if (!deleteBtn) return;
  const item = deleteBtn.closest(".task-item");
  if (item) deleteTask(item.dataset.id);
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((btn) => {
      const isSelected = btn === button;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });
    render();
  });
});

saveBtn.addEventListener("click", () => {
  saveTasks("List saved");
});

clearCompletedBtn.addEventListener("click", clearCompletedTasks);

// Initial render
render();
