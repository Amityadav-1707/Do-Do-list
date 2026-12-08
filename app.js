const STORAGE_KEY = "todo_list_app_tasks_v1";

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskDateInput = document.getElementById("task-date-input");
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

const dateNavEl = document.querySelector(".date-nav");
const prevDayBtn = document.getElementById("prev-day-btn");
const nextDayBtn = document.getElementById("next-day-btn");
const datePickerEl = document.getElementById("date-picker");
const selectedDateLabelEl = document.getElementById("selected-date-label");
const todayBtn = document.getElementById("today-btn");
const allDatesBtn = document.getElementById("all-dates-btn");
const overdueBtn = document.getElementById("overdue-btn");

const countAllEl = document.getElementById("count-all");
const countActiveEl = document.getElementById("count-active");
const countCompletedEl = document.getElementById("count-completed");

let tasks = loadTasks();
let selectedDate = toLocalDateString();
let viewMode = "day"; // "day" | "all"
let activeFilter = "all"; // "all" | "active" | "completed"
let saveStatusTimer = null;

/**
 * Format a Date object as local YYYY-MM-DD without UTC offset shifts.
 */
function toLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string into a local Date, or return null if invalid.
 */
function parseLocalDate(dateStr) {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Shift a YYYY-MM-DD string by deltaDays and return a local YYYY-MM-DD string.
 */
function shiftDate(dateStr, deltaDays) {
  const baseDate = parseLocalDate(dateStr) || new Date();
  baseDate.setDate(baseDate.getDate() + deltaDays);
  return toLocalDateString(baseDate);
}

/**
 * Format a YYYY-MM-DD string into a readable label relative to todayStr.
 */
function formatDateLabel(dateStr, todayStr) {
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;

  const todayDate = parseLocalDate(todayStr) || new Date();
  const sameYear = date.getFullYear() === todayDate.getFullYear();
  const formatted = date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });

  if (dateStr === todayStr) return `Today • ${formatted}`;
  if (dateStr === shiftDate(todayStr, -1)) return `Yesterday • ${formatted}`;
  if (dateStr === shiftDate(todayStr, 1)) return `Tomorrow • ${formatted}`;
  return formatted;
}

/**
 * Ensure loaded tasks have a valid YYYY-MM-DD dueDate for backward compatibility.
 */
function normalizeTask(rawTask, fallbackDate) {
  if (!rawTask || typeof rawTask !== "object") return null;

  let dueDate = parseLocalDate(rawTask.dueDate) ? rawTask.dueDate : null;
  if (!dueDate && rawTask.createdAt) {
    const created = new Date(rawTask.createdAt);
    if (!Number.isNaN(created.getTime())) {
      dueDate = toLocalDateString(created);
    }
  }

  return {
    id: String(rawTask.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    text: String(rawTask.text || ""),
    completed: Boolean(rawTask.completed),
    createdAt: rawTask.createdAt || new Date().toISOString(),
    dueDate: dueDate || fallbackDate,
  };
}

/**
 * Load saved tasks safely from LocalStorage.
 */
function loadTasks() {
  const todayStr = toLocalDateString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeTask(item, todayStr))
      .filter((item) => item && item.text.trim().length > 0);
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

function createTask(text, dueDate) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    completed: false,
    createdAt: new Date().toISOString(),
    dueDate,
  };
}

function addTask(rawText, rawDate) {
  const text = rawText.trim();
  if (!text) {
    showFormError("Please enter a task before adding.");
    taskInput.focus();
    return;
  }

  if (!parseLocalDate(rawDate)) {
    showFormError("Please choose a valid date for this task.");
    taskDateInput.focus();
    return;
  }

  clearFormError();
  tasks.unshift(createTask(text, rawDate));

  if (viewMode === "day" && rawDate !== selectedDate) {
    selectedDate = rawDate;
  }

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

function rescheduleTask(taskId, newDate) {
  if (!parseLocalDate(newDate)) {
    render();
    return;
  }

  const target = tasks.find((task) => task.id === taskId);
  if (!target || target.dueDate === newDate) return;

  tasks = tasks.map((task) =>
    task.id === taskId ? { ...task, dueDate: newDate } : task
  );
  saveTasks("Rescheduled");
  render();
}

function deleteTask(taskId) {
  tasks = tasks.filter((task) => task.id !== taskId);
  saveTasks("Saved");
  render();
}

function clearCompletedTasks() {
  if (viewMode === "all") {
    tasks = tasks.filter((task) => !task.completed);
  } else {
    tasks = tasks.filter(
      (task) => !(task.dueDate === selectedDate && task.completed)
    );
  }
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

function setActiveFilter(filter) {
  activeFilter = filter;
  filterButtons.forEach((btn) => {
    const isSelected = btn.dataset.filter === filter;
    btn.classList.toggle("is-active", isSelected);
    btn.setAttribute("aria-selected", String(isSelected));
  });
}

function setSelectedDate(dateStr) {
  if (!parseLocalDate(dateStr)) return;
  selectedDate = dateStr;
  viewMode = "day";
  taskDateInput.value = selectedDate;
  render();
}

function getScopedTasks() {
  if (viewMode === "all") {
    return tasks;
  }
  return tasks.filter((task) => task.dueDate === selectedDate);
}

function filterTasksByStatus(taskList) {
  if (activeFilter === "active") {
    return taskList.filter((task) => !task.completed);
  }
  if (activeFilter === "completed") {
    return taskList.filter((task) => task.completed);
  }
  return taskList;
}

function formatCreatedTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `Added ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

function renderTaskItem(task, todayStr) {
  const isOverdue = !task.completed && task.dueDate < todayStr;
  const li = document.createElement("li");
  li.className = `task-item${task.completed ? " is-completed" : ""}${
    isOverdue ? " is-overdue" : ""
  }`;
  li.dataset.id = task.id;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute(
    "aria-label",
    `Mark "${task.text}" as ${task.completed ? "incomplete" : "complete"}`
  );

  const content = document.createElement("div");
  content.className = "task-content";

  const textEl = document.createElement("p");
  textEl.className = "task-text";
  textEl.textContent = task.text;

  const metaEl = document.createElement("div");
  metaEl.className = "task-meta";

  if (isOverdue) {
    const overduePill = document.createElement("span");
    overduePill.className = "task-status-pill";
    overduePill.textContent = "Overdue";
    metaEl.appendChild(overduePill);
  }

  const inlineDateInput = document.createElement("input");
  inlineDateInput.type = "date";
  inlineDateInput.className = "task-date-inline";
  inlineDateInput.dataset.action = "reschedule";
  inlineDateInput.value = task.dueDate;
  inlineDateInput.title = "Change task date";
  inlineDateInput.setAttribute("aria-label", `Change date for "${task.text}"`);
  metaEl.appendChild(inlineDateInput);

  const timeEl = document.createElement("span");
  timeEl.textContent = task.completed
    ? "Completed"
    : formatCreatedTime(task.createdAt);
  metaEl.appendChild(timeEl);

  content.append(textEl, metaEl);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  if (!task.completed && task.dueDate !== todayStr) {
    const moveTodayBtn = document.createElement("button");
    moveTodayBtn.type = "button";
    moveTodayBtn.className = "btn-move-today";
    moveTodayBtn.dataset.action = "move-today";
    moveTodayBtn.title = "Move task to Today";
    moveTodayBtn.setAttribute("aria-label", `Move "${task.text}" to Today`);
    moveTodayBtn.textContent = "To Today";
    actions.appendChild(moveTodayBtn);
  }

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

function renderDateNav(todayStr) {
  dateNavEl.classList.toggle("is-all-dates", viewMode === "all");
  datePickerEl.value = selectedDate;

  if (viewMode === "all") {
    selectedDateLabelEl.textContent = "All Scheduled Dates";
  } else {
    selectedDateLabelEl.textContent = formatDateLabel(selectedDate, todayStr);
  }

  todayBtn.disabled = viewMode === "day" && selectedDate === todayStr;
  allDatesBtn.classList.toggle("is-active", viewMode === "all");
  allDatesBtn.setAttribute("aria-pressed", String(viewMode === "all"));

  const overdueCount = tasks.filter(
    (task) => !task.completed && task.dueDate < todayStr
  ).length;
  overdueBtn.hidden = overdueCount === 0;
  overdueBtn.textContent =
    overdueCount === 1 ? "1 overdue" : `${overdueCount} overdue`;
}

function renderGroupedTaskList(visibleTasks, todayStr) {
  const groups = new Map();
  visibleTasks.forEach((task) => {
    if (!groups.has(task.dueDate)) {
      groups.set(task.dueDate, []);
    }
    groups.get(task.dueDate).push(task);
  });

  const sortedDates = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
  const fragment = document.createDocumentFragment();

  sortedDates.forEach((dateKey) => {
    const groupTasks = groups.get(dateKey);
    const section = document.createElement("section");
    section.className = "date-group";

    const header = document.createElement("div");
    header.className = "date-group-header";

    const hasOverdue = groupTasks.some(
      (task) => !task.completed && task.dueDate < todayStr
    );

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = `date-group-jump${
      dateKey === todayStr ? " is-today" : ""
    }${hasOverdue ? " is-overdue" : ""}`;
    jumpBtn.dataset.date = dateKey;
    jumpBtn.title = `Open ${dateKey} view`;
    jumpBtn.textContent = formatDateLabel(dateKey, todayStr);

    const countEl = document.createElement("span");
    countEl.className = "date-group-count";
    const doneCount = groupTasks.filter((task) => task.completed).length;
    countEl.textContent = `${doneCount}/${groupTasks.length} done`;

    header.append(jumpBtn, countEl);

    const ul = document.createElement("ul");
    ul.className = "task-list";
    ul.replaceChildren(...groupTasks.map((task) => renderTaskItem(task, todayStr)));

    section.append(header, ul);
    fragment.appendChild(section);
  });

  taskListEl.replaceChildren(fragment);
}

function updateEmptyState(scopedCount, visibleCount, todayStr) {
  if (visibleCount > 0) {
    emptyStateEl.hidden = true;
    return;
  }

  emptyStateEl.hidden = false;
  if (scopedCount === 0) {
    if (viewMode === "all") {
      emptyTitleEl.textContent = "No tasks yet";
      emptyHintEl.textContent =
        "Pick a date above, enter a task, and press Enter or click Add Task.";
    } else {
      const label = formatDateLabel(selectedDate, todayStr);
      emptyTitleEl.textContent = `No tasks for ${label}`;
      emptyHintEl.textContent =
        "Add a task above to schedule it for this date, or switch dates.";
    }
  } else if (activeFilter === "active") {
    emptyTitleEl.textContent = "All caught up";
    emptyHintEl.textContent = "Every task in this view is marked done.";
  } else {
    emptyTitleEl.textContent = "No completed tasks";
    emptyHintEl.textContent = "Check off a task to see it listed here.";
  }
}

function updateCounts(scopedTasks, todayStr) {
  const total = scopedTasks.length;
  const completed = scopedTasks.filter((task) => task.completed).length;
  const active = total - completed;

  countAllEl.textContent = String(total);
  countActiveEl.textContent = String(active);
  countCompletedEl.textContent = String(completed);

  const scopeSuffix =
    viewMode === "all"
      ? "across all dates"
      : selectedDate === todayStr
        ? "for today"
        : `for ${formatDateLabel(selectedDate, todayStr)}`;

  summaryTextEl.textContent =
    active === 1
      ? `1 task remaining ${scopeSuffix}`
      : `${active} tasks remaining ${scopeSuffix}`;

  clearCompletedBtn.hidden = completed === 0;
}

function render() {
  const todayStr = toLocalDateString();
  renderDateNav(todayStr);

  const scopedTasks = getScopedTasks();
  const visibleTasks = filterTasksByStatus(scopedTasks);

  if (visibleTasks.length === 0) {
    taskListEl.replaceChildren();
  } else if (viewMode === "all") {
    renderGroupedTaskList(visibleTasks, todayStr);
  } else {
    const ul = document.createElement("ul");
    ul.className = "task-list";
    ul.replaceChildren(
      ...visibleTasks.map((task) => renderTaskItem(task, todayStr))
    );
    taskListEl.replaceChildren(ul);
  }

  updateEmptyState(scopedTasks.length, visibleTasks.length, todayStr);
  updateCounts(scopedTasks, todayStr);
}

// Event Listeners
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask(taskInput.value, taskDateInput.value);
});

taskInput.addEventListener("input", () => {
  if (!formError.hidden && taskInput.value.trim()) {
    clearFormError();
  }
});

taskDateInput.addEventListener("change", () => {
  if (!formError.hidden && parseLocalDate(taskDateInput.value)) {
    clearFormError();
  }
});

prevDayBtn.addEventListener("click", () => {
  setSelectedDate(shiftDate(selectedDate, -1));
});

nextDayBtn.addEventListener("click", () => {
  setSelectedDate(shiftDate(selectedDate, 1));
});

datePickerEl.addEventListener("change", () => {
  if (parseLocalDate(datePickerEl.value)) {
    setSelectedDate(datePickerEl.value);
  } else {
    datePickerEl.value = selectedDate;
  }
});

todayBtn.addEventListener("click", () => {
  setSelectedDate(toLocalDateString());
});

allDatesBtn.addEventListener("click", () => {
  viewMode = viewMode === "all" ? "day" : "all";
  if (viewMode === "all") {
    taskDateInput.value = toLocalDateString();
  } else {
    taskDateInput.value = selectedDate;
  }
  render();
});

overdueBtn.addEventListener("click", () => {
  viewMode = "all";
  if (activeFilter === "completed") {
    setActiveFilter("active");
  }
  render();
});

taskListEl.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".task-checkbox");
  if (checkbox) {
    const item = checkbox.closest(".task-item");
    if (item) toggleTask(item.dataset.id);
    return;
  }

  const rescheduleInput = event.target.closest('[data-action="reschedule"]');
  if (rescheduleInput) {
    const item = rescheduleInput.closest(".task-item");
    if (item) rescheduleTask(item.dataset.id, rescheduleInput.value);
  }
});

taskListEl.addEventListener("click", (event) => {
  const jumpBtn = event.target.closest(".date-group-jump");
  if (jumpBtn && jumpBtn.dataset.date) {
    setSelectedDate(jumpBtn.dataset.date);
    return;
  }

  const moveTodayBtn = event.target.closest('[data-action="move-today"]');
  if (moveTodayBtn) {
    const item = moveTodayBtn.closest(".task-item");
    if (item) rescheduleTask(item.dataset.id, toLocalDateString());
    return;
  }

  const deleteBtn = event.target.closest('[data-action="delete"]');
  if (deleteBtn) {
    const item = deleteBtn.closest(".task-item");
    if (item) deleteTask(item.dataset.id);
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setActiveFilter(button.dataset.filter);
    render();
  });
});

saveBtn.addEventListener("click", () => {
  saveTasks("List saved");
});

clearCompletedBtn.addEventListener("click", clearCompletedTasks);

// Initialize form date and render
taskDateInput.value = selectedDate;
render();
