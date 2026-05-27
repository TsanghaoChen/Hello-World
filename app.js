const STORAGE_KEY = "daily-reminders-v1";

const form = document.querySelector("#reminder-form");
const titleInput = document.querySelector("#title-input");
const timeInput = document.querySelector("#time-input");
const priorityInput = document.querySelector("#priority-input");
const notesInput = document.querySelector("#notes-input");
const list = document.querySelector("#reminder-list");
const emptyState = document.querySelector("#empty-state");
const template = document.querySelector("#reminder-template");
const dateLabel = document.querySelector("#date-label");
const progressCount = document.querySelector("#progress-count");
const progressPercent = document.querySelector("#progress-percent");
const progressFill = document.querySelector("#progress-fill");
const notifyButton = document.querySelector("#notify-button");
const filterButtons = document.querySelectorAll(".filter");

let reminders = loadReminders();
let activeFilter = "all";
let notifiedKeys = new Set();

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadReminders() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveReminders() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
}

function createReminder({ title, time, priority, notes }) {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    time,
    priority,
    notes: notes.trim(),
    doneDates: [],
    createdAt: new Date().toISOString()
  };
}

function isDoneToday(reminder) {
  return reminder.doneDates.includes(todayKey());
}

function formatDate() {
  const formatter = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  dateLabel.textContent = formatter.format(new Date());
}

function formatTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function reminderMatchesFilter(reminder) {
  const done = isDoneToday(reminder);
  if (activeFilter === "open") return !done;
  if (activeFilter === "done") return done;
  return true;
}

function sortedReminders() {
  const priorityRank = { high: 0, normal: 1, low: 2 };
  return [...reminders].sort((first, second) => {
    if (first.time !== second.time) return first.time.localeCompare(second.time);
    return priorityRank[first.priority] - priorityRank[second.priority];
  });
}

function updateProgress() {
  const total = reminders.length;
  const done = reminders.filter(isDoneToday).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  progressCount.textContent = `${done} of ${total} done`;
  progressPercent.textContent = `${percent}%`;
  progressFill.style.width = `${percent}%`;
}

function renderReminders() {
  list.replaceChildren();

  const visibleReminders = sortedReminders().filter(reminderMatchesFilter);

  visibleReminders.forEach((reminder) => {
    const item = template.content.firstElementChild.cloneNode(true);
    const done = isDoneToday(reminder);

    item.classList.toggle("done", done);
    item.querySelector(".check-button").setAttribute("aria-label", done ? "Mark open" : "Mark complete");
    item.querySelector(".reminder-title").textContent = reminder.title;
    item.querySelector(".reminder-notes").textContent = reminder.notes;
    item.querySelector(".reminder-time").textContent = formatTime(reminder.time);

    const pill = item.querySelector(".priority-pill");
    pill.textContent = reminder.priority;
    pill.classList.add(reminder.priority);

    item.querySelector(".check-button").addEventListener("click", () => toggleReminder(reminder.id));
    item.querySelector(".delete-button").addEventListener("click", () => deleteReminder(reminder.id));
    list.append(item);
  });

  emptyState.classList.toggle("visible", visibleReminders.length === 0);
  updateProgress();
}

function toggleReminder(id) {
  reminders = reminders.map((reminder) => {
    if (reminder.id !== id) return reminder;

    const date = todayKey();
    const doneDates = isDoneToday(reminder)
      ? reminder.doneDates.filter((doneDate) => doneDate !== date)
      : [...reminder.doneDates, date];

    return { ...reminder, doneDates };
  });

  saveReminders();
  renderReminders();
}

function deleteReminder(id) {
  reminders = reminders.filter((reminder) => reminder.id !== id);
  saveReminders();
  renderReminders();
}

function requestNotifications() {
  if (!("Notification" in window)) {
    notifyButton.textContent = "Notifications unavailable";
    notifyButton.disabled = true;
    return;
  }

  Notification.requestPermission().then(updateNotificationButton);
}

function updateNotificationButton() {
  if (!("Notification" in window)) {
    notifyButton.textContent = "Notifications unavailable";
    notifyButton.disabled = true;
    return;
  }

  if (Notification.permission === "granted") {
    notifyButton.textContent = "Notifications enabled";
    notifyButton.disabled = true;
  } else if (Notification.permission === "denied") {
    notifyButton.textContent = "Notifications blocked";
  } else {
    notifyButton.textContent = "Enable notifications";
  }
}

function checkDueReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const now = new Date();
  const currentTime = now.toTimeString().slice(0, 5);

  reminders.forEach((reminder) => {
    const notificationKey = `${todayKey()}-${reminder.id}-${reminder.time}`;
    if (reminder.time !== currentTime || isDoneToday(reminder) || notifiedKeys.has(notificationKey)) return;

    new Notification("Daily reminder", {
      body: reminder.title,
      tag: notificationKey
    });
    notifiedKeys.add(notificationKey);
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const reminder = createReminder({
    title: titleInput.value,
    time: timeInput.value,
    priority: priorityInput.value,
    notes: notesInput.value
  });

  reminders = [...reminders, reminder];
  saveReminders();
  form.reset();
  titleInput.focus();
  renderReminders();
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((filterButton) => filterButton.classList.toggle("active", filterButton === button));
    renderReminders();
  });
});

notifyButton.addEventListener("click", requestNotifications);

formatDate();
updateNotificationButton();
renderReminders();
setInterval(checkDueReminders, 15_000);
