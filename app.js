const MIN_YEAR = 2026;
const MAX_YEAR = 2030;
const STATIC_BACKEND_KEY = "calendarStaticBackend";
const STATIC_HOSTS = new Set(["github.io", "localhost", "127.0.0.1"]);

const state = {
  user: localStorage.getItem("calendarUser") || "",
  gmail: localStorage.getItem("calendarGmail") || "",
  cursor: clampToCalendarRange(new Date()),
  selectedDate: toDateKey(clampToCalendarRange(new Date())),
  events: [],
  submissions: [],
  daily: createDefaultDailyState(),
  previousProgress: 0,
  activeDailyKey: toDateKey(new Date()),
};

const els = {
  loginView: document.querySelector("#loginView"),
  heroArt: document.querySelector(".hero-art"),
  appView: document.querySelector("#appView"),
  gmailInput: document.querySelector("#gmailInput"),
  loginError: document.querySelector("#loginError"),
  activeProfile: document.querySelector("#activeProfile"),
  activeUser: document.querySelector("#activeUser"),
  activeEmail: document.querySelector("#activeEmail"),
  logoutButton: document.querySelector("#logoutButton"),
  monthLabel: document.querySelector("#monthLabel"),
  monthSelect: document.querySelector("#monthSelect"),
  yearSelect: document.querySelector("#yearSelect"),
  calendarGrid: document.querySelector("#calendarGrid"),
  selectedDateLabel: document.querySelector("#selectedDateLabel"),
  agendaForm: document.querySelector("#agendaForm"),
  eventId: document.querySelector("#eventId"),
  eventTitle: document.querySelector("#eventTitle"),
  eventTime: document.querySelector("#eventTime"),
  eventType: document.querySelector("#eventType"),
  eventNotes: document.querySelector("#eventNotes"),
  clearForm: document.querySelector("#clearForm"),
  deleteEvent: document.querySelector("#deleteEvent"),
  selectedEvents: document.querySelector("#selectedEvents"),
  backendForm: document.querySelector("#backendForm"),
  formSubject: document.querySelector("#formSubject"),
  formMood: document.querySelector("#formMood"),
  formMessage: document.querySelector("#formMessage"),
  formStatus: document.querySelector("#formStatus"),
  submissionHeading: document.querySelector("#submissionHeading"),
  submissionList: document.querySelector("#submissionList"),
  todayDate: document.querySelector("#todayDate"),
  openDailyModal: document.querySelector("#openDailyModal"),
  resetDailyTasks: document.querySelector("#resetDailyTasks"),
  dailyTaskList: document.querySelector("#dailyTaskList"),
  progressText: document.querySelector("#progressText"),
  completedCount: document.querySelector("#completedCount"),
  progressFill: document.querySelector("#progressFill"),
  progressPercent: document.querySelector("#progressPercent"),
  progressTrack: document.querySelector(".progress-track"),
  challengeCard: document.querySelector("#challengeCard"),
  challengeText: document.querySelector("#challengeText"),
  confettiLayer: document.querySelector("#confettiLayer"),
  dailyModal: document.querySelector("#dailyModal"),
  closeDailyModal: document.querySelector("#closeDailyModal"),
  cancelDailyModal: document.querySelector("#cancelDailyModal"),
  dailyForm: document.querySelector("#dailyForm"),
  dailyFormTasks: document.querySelector("#dailyFormTasks"),
  dailyChallengeInput: document.querySelector("#dailyChallengeInput"),
};

function createDefaultDailyState() {
  return {
    tasks: Array.from({ length: 5 }, () => ({
      title: "",
      description: "",
      completed: false,
    })),
    challenge: "",
  };
}

function updateHeroByTime() {
  const hour = new Date().getHours();
  const isNight = hour >= 18 || hour < 6;
  els.heroArt.classList.toggle("is-night", isNight);
  els.heroArt.classList.toggle("is-day", !isNight);
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function clampToCalendarRange(date) {
  if (date.getFullYear() < MIN_YEAR) return new Date(MIN_YEAR, 0, 1);
  if (date.getFullYear() > MAX_YEAR) return new Date(MAX_YEAR, 11, 31);
  return date;
}

function isAtMinMonth() {
  return (
    state.cursor.getFullYear() === MIN_YEAR && state.cursor.getMonth() === 0
  );
}

function isAtMaxMonth() {
  return (
    state.cursor.getFullYear() === MAX_YEAR && state.cursor.getMonth() === 11
  );
}

function setVisibleMonth(year, month) {
  state.cursor = clampToCalendarRange(new Date(year, month, 1));
  const selected = fromDateKey(state.selectedDate);
  if (
    selected.getFullYear() !== state.cursor.getFullYear() ||
    selected.getMonth() !== state.cursor.getMonth()
  ) {
    const lastDay = new Date(
      state.cursor.getFullYear(),
      state.cursor.getMonth() + 1,
      0,
    ).getDate();
    const day = Math.min(selected.getDate(), lastDay);
    state.selectedDate = toDateKey(
      new Date(state.cursor.getFullYear(), state.cursor.getMonth(), day),
    );
    clearAgendaForm();
  }
}

function changeMonth(direction) {
  const target = new Date(
    state.cursor.getFullYear(),
    state.cursor.getMonth() + direction,
    1,
  );
  setVisibleMonth(target.getFullYear(), target.getMonth());
  render();
}

function jumpToSelectedPeriod() {
  const year = Number(els.yearSelect.value);
  const month = Number(els.monthSelect.value);
  state.cursor = new Date(year, month, 1);
  state.selectedDate = toDateKey(new Date(year, month, 1));
  clearAgendaForm();
  render();
}

function goToToday() {
  const today = clampToCalendarRange(new Date());
  state.cursor = new Date(today.getFullYear(), today.getMonth(), 1);
  state.selectedDate = toDateKey(today);
  clearAgendaForm();
  els.eventTime.value = currentTimeValue();
  render();
}

function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatMonth(date) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDate(key) {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(fromDateKey(key));
}

function formatToday() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

function currentTimeValue() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function isStaticPageHost() {
  return (
    location.protocol === "file:" ||
    location.hostname.endsWith(".github.io") ||
    location.hostname === "github.io"
  );
}

function createId() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cleanGmail(email) {
  const value = String(email || "").trim().toLowerCase();
  return /^[^\s@]+@gmail\.com$/.test(value) ? value : "";
}

function otherUser(user) {
  return user === "Hans" ? "Elleze" : "Hans";
}

function createStaticBackend() {
  const now = new Date().toISOString();
  return {
    events: [
      {
        id: createId(),
        date: "2026-05-10",
        title: "Calendar launch",
        time: "18:00",
        type: "date",
        notes: "Plan the first week together.",
        createdBy: "Hans",
        updatedBy: "Hans",
        createdAt: now,
        updatedAt: now,
      },
    ],
    submissions: [],
    users: {
      Hans: { gmail: "" },
      Elleze: { gmail: "" },
    },
  };
}

function readStaticBackend() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATIC_BACKEND_KEY) || "null");
    if (saved && typeof saved === "object") {
      saved.events = Array.isArray(saved.events) ? saved.events : [];
      saved.submissions = Array.isArray(saved.submissions) ? saved.submissions : [];
      saved.users = saved.users && typeof saved.users === "object" ? saved.users : {};
      saved.users.Hans = saved.users.Hans && typeof saved.users.Hans === "object" ? saved.users.Hans : { gmail: "" };
      saved.users.Elleze = saved.users.Elleze && typeof saved.users.Elleze === "object" ? saved.users.Elleze : { gmail: "" };
      return saved;
    }
  } catch {
    localStorage.removeItem(STATIC_BACKEND_KEY);
  }

  const backend = createStaticBackend();
  writeStaticBackend(backend);
  return backend;
}

function writeStaticBackend(backend) {
  localStorage.setItem(STATIC_BACKEND_KEY, JSON.stringify(backend));
}

function parseRequestBody(options) {
  if (!options.body) return {};
  try {
    return JSON.parse(options.body);
  } catch {
    return {};
  }
}

function cleanEvent(input) {
  const title = String(input.title || "").trim();
  const date = String(input.date || "").trim();
  const user = String(input.user || input.createdBy || input.updatedBy || "").trim();

  if (!title || !date || date < "2026-01-01" || date > "2030-12-31" || !["Hans", "Elleze"].includes(user)) {
    return null;
  }

  return {
    date,
    title,
    time: String(input.time || "").trim(),
    type: String(input.type || "plan").trim(),
    notes: String(input.notes || "").trim(),
  };
}

function cleanSubmission(input) {
  const user = String(input.user || "").trim();
  const subject = String(input.subject || "").trim();
  const message = String(input.message || "").trim();

  if (!["Hans", "Elleze"].includes(user) || !subject || !message) {
    return null;
  }

  return {
    subject,
    message,
    mood: String(input.mood || "sweet").trim(),
  };
}

async function staticApi(path, options = {}) {
  const url = new URL(path, location.origin);
  const method = options.method || "GET";
  const body = parseRequestBody(options);
  const backend = readStaticBackend();

  if (url.pathname === "/api/login" && method === "POST") {
    const name = String(body.name || "").trim();
    const gmail = cleanGmail(body.gmail);
    if (!["Hans", "Elleze"].includes(name)) {
      throw new Error("Choose Hans or Elleze to enter.");
    }
    if (!gmail) {
      throw new Error("Enter a valid Gmail account before logging in.");
    }
    backend.users[name].gmail = gmail;
    writeStaticBackend(backend);
    return { user: name, gmail };
  }

  if (url.pathname === "/api/events" && method === "GET") {
    return { events: backend.events };
  }

  if (url.pathname === "/api/events" && method === "POST") {
    const event = cleanEvent(body);
    if (!event) throw new Error("A date, title, and Hans/Elleze login are required.");
    const now = new Date().toISOString();
    const saved = {
      id: createId(),
      ...event,
      createdBy: body.user,
      updatedBy: body.user,
      createdAt: now,
      updatedAt: now,
    };
    backend.events.push(saved);
    writeStaticBackend(backend);
    return { event: saved };
  }

  if (url.pathname.startsWith("/api/events/") && method === "PUT") {
    const id = decodeURIComponent(url.pathname.replace("/api/events/", ""));
    const event = cleanEvent(body);
    const index = backend.events.findIndex((item) => item.id === id);
    if (!event || index === -1) throw new Error("Event was not found or is incomplete.");
    backend.events[index] = {
      ...backend.events[index],
      ...event,
      updatedBy: body.user,
      updatedAt: new Date().toISOString(),
    };
    writeStaticBackend(backend);
    return { event: backend.events[index] };
  }

  if (url.pathname.startsWith("/api/events/") && method === "DELETE") {
    const id = decodeURIComponent(url.pathname.replace("/api/events/", ""));
    const before = backend.events.length;
    backend.events = backend.events.filter((item) => item.id !== id);
    if (backend.events.length === before) throw new Error("Event was not found.");
    writeStaticBackend(backend);
    return { ok: true };
  }

  if (url.pathname === "/api/forms" && method === "GET") {
    const user = String(url.searchParams.get("user") || "").trim();
    const submissions = ["Hans", "Elleze"].includes(user)
      ? backend.submissions.filter((item) => item.recipient === user)
      : backend.submissions;
    return { submissions };
  }

  if (url.pathname === "/api/forms" && method === "POST") {
    const submission = cleanSubmission(body);
    if (!submission) throw new Error("Subject, message, and Hans/Elleze login are required.");
    const recipient = otherUser(body.user);
    const saved = {
      id: createId(),
      ...submission,
      submittedBy: body.user,
      senderEmail: cleanGmail(body.gmail),
      recipient,
      recipientEmail: backend.users[recipient].gmail || "",
      submittedAt: new Date().toISOString(),
      status: "unread",
    };
    backend.submissions.unshift(saved);
    writeStaticBackend(backend);
    return { submission: saved };
  }

  throw new Error("API route not found.");
}

function api(path, options = {}) {
  if (isStaticPageHost()) {
    return staticApi(path, options);
  }

  return fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  }).then(async (response) => {
    const text = await response.text();
    let payload;
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      if (!STATIC_HOSTS.has(location.hostname)) {
        throw new Error("The server returned HTML instead of JSON. Make sure the Node server is running.");
      }
      return staticApi(path, options);
    }
    if (!response.ok) {
      throw new Error(payload.error || "Request failed.");
    }
    return payload;
  });
}

function showApp() {
  els.loginView.classList.add("hidden");
  els.appView.classList.remove("hidden");
  els.activeProfile.src = state.user === "Elle" ? "elleze-profile.svg" : "hans-profile.svg";
  els.activeProfile.alt = `${state.user === "Elle" ? "Elleze" : "Hans"} profile`;
  els.activeUser.textContent = state.user === "Elle" ? "Elleze" : state.user;
  els.activeEmail.textContent = state.gmail;
  loadDailyState();
  renderDailyBoard();
}

function showLogin() {
  els.loginView.classList.remove("hidden");
  els.appView.classList.add("hidden");
  els.gmailInput.value = state.gmail;
}

async function loadData() {
  const [eventData, formData] = await Promise.all([
    api("/api/events"),
    api(`/api/forms?user=${encodeURIComponent(state.user)}`),
  ]);
  state.events = eventData.events;
  state.submissions = formData.submissions;
  render();
}

function render() {
  renderCalendar();
  renderSelectedDate();
  renderSubmissions();
  renderDailyBoard();
}

function dailyStorageKey() {
  return `dailyTaskChallenge:${state.user || "guest"}:${state.activeDailyKey}`;
}

function normalizeDailyState(value) {
  const fallback = createDefaultDailyState();
  const incomingTasks = Array.isArray(value?.tasks) ? value.tasks : [];
  const tasks = fallback.tasks.map((task, index) => {
    const incoming = incomingTasks[index] || {};
    const title = String(incoming.title || "").trim();
    return {
      title,
      description: String(incoming.description || "").trim(),
      completed: title ? Boolean(incoming.completed) : false,
    };
  });

  return {
    tasks,
    challenge: String(value?.challenge || "").trim(),
  };
}

function loadDailyState() {
  state.activeDailyKey = toDateKey(new Date());
  try {
    const saved = JSON.parse(localStorage.getItem(dailyStorageKey()) || "null");
    state.daily = normalizeDailyState(saved);
  } catch {
    state.daily = createDefaultDailyState();
  }
  state.previousProgress = calculateProgress();
}

function saveDailyState() {
  localStorage.setItem(dailyStorageKey(), JSON.stringify(state.daily));
}

function calculateCompletedTasks() {
  return state.daily.tasks.filter((task) => task.title && task.completed).length;
}

function calculateProgress() {
  return calculateCompletedTasks() * 20;
}

function renderDailyBoard() {
  if (!els.dailyTaskList) return;

  const completed = calculateCompletedTasks();
  const progress = calculateProgress();
  els.todayDate.textContent = formatToday();
  els.progressText.textContent = `Today's Progress: ${progress}%`;
  els.completedCount.textContent = `Completed: ${completed} / 5`;
  els.progressFill.style.width = `${progress}%`;
  els.progressPercent.textContent = `${progress}%`;
  els.progressTrack.setAttribute("aria-valuenow", String(progress));

  els.dailyTaskList.innerHTML = "";
  state.daily.tasks.forEach((task, index) => {
    const item = document.createElement("article");
    item.className = "task-item";
    if (!task.title) item.classList.add("is-empty");
    if (task.completed) item.classList.add("is-complete");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.disabled = !task.title;
    checkbox.setAttribute("aria-label", task.title || `Empty task slot ${index + 1}`);
    checkbox.addEventListener("change", () => {
      state.daily.tasks[index].completed = checkbox.checked;
      saveDailyState();
      const nextProgress = calculateProgress();
      renderDailyBoard();
      if (nextProgress === 100 && state.previousProgress < 100) {
        launchConfetti();
      }
      state.previousProgress = nextProgress;
    });

    const checkboxLabel = document.createElement("label");
    checkboxLabel.className = "task-check";
    checkboxLabel.appendChild(checkbox);

    const content = document.createElement("span");
    content.className = "task-content";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title || "No task yet";
    content.appendChild(title);

    if (task.description) {
      const description = document.createElement("p");
      description.className = "task-description";
      description.textContent = task.description;
      content.appendChild(description);
    }

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editButton = document.createElement("button");
    editButton.className = "task-action";
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => {
      openDailyModal(index);
    });

    const removeButton = document.createElement("button");
    removeButton.className = "task-action is-danger";
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.disabled = !task.title && !task.description;
    removeButton.addEventListener("click", () => {
      removeDailyTask(index);
    });

    actions.append(editButton, removeButton);
    item.append(checkboxLabel, content, actions);
    els.dailyTaskList.appendChild(item);
  });

  els.challengeCard.classList.toggle("is-clear", progress > 75);
  window.setTimeout(() => renderDailyChallengeText(progress), 0);
  els.challengeText.textContent =
    progress > 75
      ? "🎉 Great job Lovie! No challenge for today."
      : state.daily.challenge;
}

function openDailyModal(focusIndex = 0) {
  els.dailyFormTasks.innerHTML = "";
  state.daily.tasks.forEach((task, index) => {
    const row = document.createElement("div");
    row.className = "task-form-row";

    const titleLabel = document.createElement("label");
    titleLabel.textContent = `Task ${index + 1}`;
    const titleInput = document.createElement("input");
    titleInput.value = task.title;
    titleInput.maxLength = 90;
    titleInput.dataset.taskTitle = String(index);
    titleInput.placeholder = "Task title";
    titleLabel.appendChild(titleInput);

    const descriptionLabel = document.createElement("label");
    descriptionLabel.textContent = "Optional description";
    const descriptionInput = document.createElement("input");
    descriptionInput.value = task.description || "";
    descriptionInput.maxLength = 140;
    descriptionInput.dataset.taskDescription = String(index);
    descriptionInput.placeholder = "Small note or detail";
    descriptionLabel.appendChild(descriptionInput);

    row.append(titleLabel, descriptionLabel);
    els.dailyFormTasks.appendChild(row);
  });

  els.dailyChallengeInput.value = state.daily.challenge;
  els.dailyModal.classList.remove("hidden");
  const focusTarget = els.dailyFormTasks.querySelector(
    `[data-task-title="${focusIndex}"]`,
  );
  (focusTarget || els.dailyFormTasks.querySelector("input"))?.focus();
}

function closeDailyModal() {
  els.dailyModal.classList.add("hidden");
}

function saveDailyForm(event) {
  event.preventDefault();
  const titles = [...els.dailyFormTasks.querySelectorAll("[data-task-title]")];
  const descriptions = [
    ...els.dailyFormTasks.querySelectorAll("[data-task-description]"),
  ];

  state.daily.tasks = titles.slice(0, 5).map((input, index) => ({
    title: input.value.trim(),
    description: descriptions[index]?.value.trim() || "",
    completed: input.value.trim()
      ? state.daily.tasks[index]?.completed || false
      : false,
  }));
  state.daily = normalizeDailyState(state.daily);
  state.daily.challenge = els.dailyChallengeInput.value.trim();
  saveDailyState();
  closeDailyModal();
  renderDailyBoard();
}

function resetDailyTasks() {
  const shouldReset = window.confirm(
    "Reset today's tasks, challenge, and completed checkboxes?",
  );
  if (!shouldReset) return;
  state.daily = createDefaultDailyState();
  state.previousProgress = 0;
  saveDailyState();
  renderDailyBoard();
}

function renderDailyChallengeText(progress) {
  if (progress > 75) {
    els.challengeText.textContent = "\u{1F389} Great job Lovie! No challenge for today.";
    return;
  }

  els.challengeText.textContent =
    state.daily.challenge || "No challenge set for today.";
}

function refreshDailyBoardForNewDate() {
  const todayKey = toDateKey(new Date());
  if (todayKey === state.activeDailyKey) return;

  state.activeDailyKey = todayKey;
  state.daily = createDefaultDailyState();
  state.previousProgress = 0;
  renderDailyBoard();
}

function removeDailyTask(index) {
  const task = state.daily.tasks[index];
  const shouldRemove = window.confirm(`Remove "${task.title}" from today's tasks?`);
  if (!shouldRemove) return;

  state.daily.tasks[index] = {
    title: "",
    description: "",
    completed: false,
  };
  state.previousProgress = calculateProgress();
  saveDailyState();
  renderDailyBoard();
}

function launchConfetti() {
  const colors = ["#2878e8", "#248a57", "#f27b35", "#dc6677", "#f3b84d"];
  els.confettiLayer.innerHTML = "";
  for (let index = 0; index < 46; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 160}ms`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    els.confettiLayer.appendChild(piece);
  }
  window.setTimeout(() => {
    els.confettiLayer.innerHTML = "";
  }, 1500);
}

function renderCalendar() {
  els.monthLabel.textContent = formatMonth(state.cursor);
  els.monthSelect.value = String(state.cursor.getMonth());
  els.yearSelect.value = String(state.cursor.getFullYear());
  document.querySelector("#prevMonth").disabled = isAtMinMonth();
  document.querySelector("#nextMonth").disabled = isAtMaxMonth();
  els.calendarGrid.innerHTML = "";

  const year = state.cursor.getFullYear();
  const month = state.cursor.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const todayKey = toDateKey(new Date());

  for (let index = 0; index < 42; index += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + index);

    const dateKey = toDateKey(day);
    const cell = document.createElement("button");
    cell.className = "day-cell";
    cell.type = "button";
    cell.dataset.date = dateKey;

    if (day.getMonth() !== month) cell.classList.add("is-muted");
    if (dateKey === todayKey) cell.classList.add("is-today");
    if (dateKey === state.selectedDate) cell.classList.add("is-selected");

    const number = document.createElement("span");
    number.className = "day-number";
    number.textContent = day.getDate();

    const stack = document.createElement("span");
    stack.className = "pill-stack";

    state.events
      .filter((event) => event.date === dateKey)
      .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"))
      .slice(0, 3)
      .forEach((event) => {
        const pill = document.createElement("span");
        pill.className = "event-pill";
        pill.dataset.type = event.type;
        pill.textContent = `${event.time ? `${event.time} ` : ""}${event.title}`;
        stack.appendChild(pill);
      });

    const extraCount =
      state.events.filter((event) => event.date === dateKey).length - 3;
    if (extraCount > 0) {
      const more = document.createElement("span");
      more.className = "event-pill";
      more.textContent = `+${extraCount} more`;
      stack.appendChild(more);
    }

    cell.append(number, stack);
    cell.addEventListener("click", () => {
      state.selectedDate = dateKey;
      clearAgendaForm();
      render();
    });
    els.calendarGrid.appendChild(cell);
  }
}

function renderSelectedDate() {
  els.selectedDateLabel.textContent = formatDate(state.selectedDate);
  els.selectedEvents.innerHTML = "";

  const selectedEvents = state.events
    .filter((event) => event.date === state.selectedDate)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));

  if (!selectedEvents.length) {
    const empty = document.createElement("p");
    empty.textContent = "No agenda saved for this day.";
    els.selectedEvents.appendChild(empty);
    return;
  }

  selectedEvents.forEach((event) => {
    const button = document.createElement("button");
    button.className = "agenda-item";
    button.type = "button";
    button.dataset.type = event.type;
    button.innerHTML = "<strong></strong><span></span>";
    button.querySelector("strong").textContent = event.title;
    button.querySelector("span").textContent =
      `${event.time || "Anytime"} / ${event.createdBy}`;
    button.addEventListener("click", () => editEvent(event.id));
    els.selectedEvents.appendChild(button);
  });
}

function renderSubmissions() {
  els.submissionList.innerHTML = "";
  els.submissionHeading.textContent = `${state.user}'s inbox`;

  if (!state.submissions.length) {
    const empty = document.createElement("p");
    empty.textContent = "No notifications from the other user yet.";
    els.submissionList.appendChild(empty);
    return;
  }

  state.submissions.forEach((item) => {
    const card = document.createElement("article");
    card.className = "submission";
    if (item.status === "unread") card.classList.add("is-unread");
    const submittedDate = new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(item.submittedAt));

    card.innerHTML = `
      <header>
        <h3></h3>
        <span class="tag"></span>
      </header>
      <p class="submission-message"></p>
      <p class="submission-meta"></p>
    `;

    card.querySelector("h3").textContent = item.subject;
    card.querySelector(".tag").textContent =
      `${item.mood} / ${item.status || "new"}`;
    card.querySelector(".submission-message").textContent = item.message;
    card.querySelector(".submission-meta").textContent =
      `From ${item.submittedBy} (${item.senderEmail || "no Gmail saved"}) to ${item.recipientEmail || item.recipient} / ${submittedDate}`;
    els.submissionList.appendChild(card);
  });
}

function clearAgendaForm() {
  els.eventId.value = "";
  els.eventTitle.value = "";
  els.eventTime.value = "";
  els.eventType.value = "date";
  els.eventNotes.value = "";
  els.deleteEvent.classList.add("hidden");
}

function editEvent(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;

  state.selectedDate = event.date;
  state.cursor = clampToCalendarRange(fromDateKey(event.date));
  els.eventId.value = event.id;
  els.eventTitle.value = event.title;
  els.eventTime.value = event.time || "";
  els.eventType.value = event.type || "date";
  els.eventNotes.value = event.notes || "";
  els.deleteEvent.classList.remove("hidden");
  render();
}

async function saveAgenda(event) {
  event.preventDefault();
  const payload = {
    user: state.user,
    date: state.selectedDate,
    title: els.eventTitle.value,
    time: els.eventTime.value,
    type: els.eventType.value,
    notes: els.eventNotes.value,
  };

  if (els.eventId.value) {
    await api(`/api/events/${encodeURIComponent(els.eventId.value)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await api("/api/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  clearAgendaForm();
  await loadData();
}

async function deleteAgenda() {
  if (!els.eventId.value) return;
  await api(`/api/events/${encodeURIComponent(els.eventId.value)}`, {
    method: "DELETE",
  });
  clearAgendaForm();
  await loadData();
}

async function submitBackendForm(event) {
  event.preventDefault();
  const recipient = state.user === "Hans" ? "Elleze" : "Hans";
  await api("/api/forms", {
    method: "POST",
    body: JSON.stringify({
      user: state.user,
      gmail: state.gmail,
      subject: els.formSubject.value,
      mood: els.formMood.value,
      message: els.formMessage.value,
    }),
  });
  els.backendForm.reset();
  els.formStatus.textContent = `Submitted to ${recipient}'s notifications.`;
  await loadData();
}

document.querySelectorAll("[data-login]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      const gmail = els.gmailInput.value.trim();
      const { user, gmail: savedGmail } = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ name: button.dataset.login, gmail }),
      });
      state.user = user;
      state.gmail = savedGmail;
      localStorage.setItem("calendarUser", user);
      localStorage.setItem("calendarGmail", savedGmail);
      els.loginError.textContent = "";
      showApp();
      await loadData();
    } catch (error) {
      els.loginError.textContent = error.message;
    }
  });
});

els.logoutButton.addEventListener("click", () => {
  state.user = "";
  state.gmail = "";
  localStorage.removeItem("calendarUser");
  localStorage.removeItem("calendarGmail");
  showLogin();
});

document.querySelector("#prevMonth").addEventListener("click", () => {
  if (isAtMinMonth()) return;
  changeMonth(-1);
});

document.querySelector("#nextMonth").addEventListener("click", () => {
  if (isAtMaxMonth()) return;
  changeMonth(1);
});

els.yearSelect.addEventListener("change", () => {
  jumpToSelectedPeriod();
});

els.monthSelect.addEventListener("change", () => {
  jumpToSelectedPeriod();
});

els.monthSelect.addEventListener("input", () => {
  jumpToSelectedPeriod();
});

document.querySelector("#todayButton").addEventListener("click", () => {
  goToToday();
});

els.calendarGrid.addEventListener("dblclick", (event) => {
  const pill = event.target.closest(".event-pill");
  const cell = event.target.closest(".day-cell");
  if (!pill || !cell) return;

  const matching = state.events
    .filter((item) => item.date === cell.dataset.date)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  const index = Array.from(cell.querySelectorAll(".event-pill")).indexOf(pill);
  if (matching[index]) editEvent(matching[index].id);
});

els.agendaForm.addEventListener("submit", saveAgenda);
els.backendForm.addEventListener("submit", submitBackendForm);
els.clearForm.addEventListener("click", clearAgendaForm);
els.deleteEvent.addEventListener("click", deleteAgenda);
els.openDailyModal.addEventListener("click", openDailyModal);
els.closeDailyModal.addEventListener("click", closeDailyModal);
els.cancelDailyModal.addEventListener("click", closeDailyModal);
els.dailyForm.addEventListener("submit", saveDailyForm);
els.resetDailyTasks.addEventListener("click", resetDailyTasks);
els.dailyModal.addEventListener("click", (event) => {
  if (event.target === els.dailyModal) closeDailyModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.dailyModal.classList.contains("hidden")) {
    closeDailyModal();
  }
});

updateHeroByTime();
setInterval(updateHeroByTime, 60_000);
setInterval(refreshDailyBoardForNewDate, 60_000);

if (state.user && state.gmail) {
  showApp();
  loadData().catch(() => {
    localStorage.removeItem("calendarUser");
    localStorage.removeItem("calendarGmail");
    showLogin();
  });
} else {
  state.user = "";
  showLogin();
}
