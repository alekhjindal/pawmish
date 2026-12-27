// --- State ---
let authToken = localStorage.getItem("pawmish_token") || null;
let currentWeekStart = getMonday(new Date());
let selectedDate = null;
let selectedSlot = null;
let currentAvailability = {};
let bookingFilter = "pending";

// --- Init ---
document.addEventListener("DOMContentLoaded", () => {
  if (authToken) {
    verifySession();
  }
  renderWeek();
});

// --- Utilities ---
function getMonday(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDate(d) {
  return d.toISOString().split("T")[0];
}

function dayName(d) {
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

function monthName(d) {
  return d.toLocaleDateString("en-US", { month: "short" });
}

function isToday(d) {
  const t = new Date();
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

// Use on anything customers typed before putting it into innerHTML
function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (c) => entities[c]);
}

async function api(url, options = {}) {
  if (authToken) {
    options.headers = { ...options.headers, Authorization: `Bearer ${authToken}` };
  }
  if (options.body && typeof options.body === "object") {
    options.headers = { ...options.headers, "Content-Type": "application/json" };
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// --- Navigation ---
function showPublic() {
  document.getElementById("publicView").style.display = "";
  document.getElementById("loginView").style.display = "none";
  document.getElementById("ownerView").style.display = "none";
  document.querySelector(".hero").style.display = "";
}

function showLogin() {
  document.getElementById("publicView").style.display = "none";
  document.getElementById("loginView").style.display = "";
  document.getElementById("ownerView").style.display = "none";
  document.querySelector(".hero").style.display = "none";
}

function showOwner() {
  document.getElementById("publicView").style.display = "none";
  document.getElementById("loginView").style.display = "none";
  document.getElementById("ownerView").style.display = "";
  document.querySelector(".hero").style.display = "none";
  document.getElementById("loginBtn").style.display = "none";
  document.getElementById("logoutBtn").style.display = "";
  loadAvailability();
  loadBookings();
}

// --- Auth ---
async function doLogin(e) {
  e.preventDefault();
  const pw = document.getElementById("loginPassword").value;
  document.getElementById("loginError").textContent = "";
  try {
    const data = await api("/api/login", { method: "POST", body: { password: pw } });
    authToken = data.token;
    localStorage.setItem("pawmish_token", authToken);
    showOwner();
  } catch (err) {
    document.getElementById("loginError").textContent = err.message;
  }
}

async function logout() {
  try { await api("/api/logout", { method: "POST" }); } catch {}
  authToken = null;
  localStorage.removeItem("pawmish_token");
  document.getElementById("loginBtn").style.display = "";
  document.getElementById("logoutBtn").style.display = "none";
  showPublic();
}

async function verifySession() {
  try {
    await api("/api/bookings");
    showOwner();
  } catch {
    authToken = null;
    localStorage.removeItem("pawmish_token");
  }
}

// --- Public Calendar ---
function renderWeek() {
  const grid = document.getElementById("weekGrid");
  grid.innerHTML = "";
  const label = document.getElementById("weekLabel");
  const start = new Date(currentWeekStart);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  label.textContent = `${monthName(start)} ${start.getDate()} - ${monthName(end)} ${end.getDate()}, ${end.getFullYear()}`;

  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const card = document.createElement("div");
    card.className = "day-card" + (isToday(d) ? " today" : "") +
      (selectedDate === formatDate(d) ? " selected" : "");
    card.innerHTML = `
      <div class="day-name">${dayName(d)}</div>
      <div class="day-num">${d.getDate()}</div>
      <div class="day-month">${monthName(d)}</div>
    `;
    card.onclick = () => selectDay(formatDate(d), d);
    grid.appendChild(card);
  }
}

function changeWeek(dir) {
  currentWeekStart.setDate(currentWeekStart.getDate() + dir * 7);
  selectedDate = null;
  document.getElementById("slotSection").style.display = "none";
  renderWeek();
}

async function selectDay(dateStr, dateObj) {
  selectedDate = dateStr;
  renderWeek();

  const section = document.getElementById("slotSection");
  const label = document.getElementById("slotDateLabel");
  const list = document.getElementById("slotList");

  label.textContent = dateObj.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric"
  });

  list.innerHTML = "<p>Loading...</p>";
  section.style.display = "";

  try {
    const slots = await api(`/api/slots?date=${dateStr}`);
    if (slots.length === 0) {
      list.innerHTML = '<p class="empty">No available slots for this day.</p>';
      return;
    }
    list.innerHTML = "";
    slots.forEach((slot) => {
      const btn = document.createElement("button");
      btn.className = "slot-btn" + (!slot.available ? " taken" : "");
      btn.textContent = slot.time;
      if (slot.available) {
        btn.onclick = () => openBookingModal(dateStr, slot.time, label.textContent);
      }
      list.appendChild(btn);
    });
  } catch (err) {
    list.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

// --- Booking Modal ---
function openBookingModal(date, time, dateLabel) {
  selectedSlot = { date, time };
  document.getElementById("bookingSlotLabel").textContent = `${dateLabel} at ${time}`;
  document.getElementById("bookingForm").reset();
  document.getElementById("bookingModal").style.display = "flex";
}

function closeModal() {
  document.getElementById("bookingModal").style.display = "none";
}

async function submitBooking(e) {
  e.preventDefault();
  const body = {
    date: selectedSlot.date,
    time: selectedSlot.time,
    customerName: document.getElementById("fName").value.trim(),
    customerPhone: document.getElementById("fPhone").value.trim(),
    customerEmail: document.getElementById("fEmail").value.trim(),
    dogName: document.getElementById("fDog").value.trim(),
    notes: document.getElementById("fNotes").value.trim(),
  };

  try {
    await api("/api/bookings", { method: "POST", body });
    closeModal();
    alert("Your booking request has been submitted! The owner will review it shortly.");
    selectDay(selectedSlot.date, new Date(selectedSlot.date + "T12:00:00"));
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// --- Owner: Availability ---
const ALL_SLOTS = [];
for (let h = 7; h <= 19; h++) {
  ALL_SLOTS.push(`${String(h).padStart(2, "0")}:00`);
  ALL_SLOTS.push(`${String(h).padStart(2, "0")}:30`);
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

async function loadAvailability() {
  try {
    currentAvailability = await api("/api/availability");
  } catch {
    currentAvailability = {};
  }
  renderAvailabilityEditor();
}

function renderAvailabilityEditor() {
  const container = document.getElementById("availabilityEditor");
  container.innerHTML = "";

  DAYS.forEach((day) => {
    const daySlots = currentAvailability[day] || [];
    const div = document.createElement("div");
    div.className = "avail-day";
    div.innerHTML = `<div class="avail-day-header">${day}</div><div class="avail-slots" id="avail-${day}"></div>`;
    container.appendChild(div);

    const slotsDiv = div.querySelector(".avail-slots");
    ALL_SLOTS.forEach((slot) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "avail-slot" + (daySlots.includes(slot) ? " active" : "");
      btn.textContent = slot;
      btn.onclick = () => {
        btn.classList.toggle("active");
      };
      slotsDiv.appendChild(btn);
    });
  });
}

async function saveAvailability() {
  const availability = {};
  DAYS.forEach((day) => {
    const buttons = document.querySelectorAll(`#avail-${day} .avail-slot.active`);
    availability[day] = Array.from(buttons).map((b) => b.textContent);
  });

  try {
    await api("/api/availability", { method: "POST", body: availability });
    currentAvailability = availability;
    const msg = document.getElementById("availSaved");
    msg.style.display = "";
    setTimeout(() => (msg.style.display = "none"), 2000);
  } catch (err) {
    alert("Error saving: " + err.message);
  }
}

// --- Owner: Bookings ---
async function loadBookings() {
  try {
    const bookings = await api("/api/bookings");
    renderBookings(bookings);
  } catch (err) {
    document.getElementById("bookingsList").innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function renderBookings(bookings) {
  const list = document.getElementById("bookingsList");
  const filtered = bookingFilter === "all" ? bookings : bookings.filter((b) => b.status === bookingFilter);

  if (filtered.length === 0) {
    list.innerHTML = '<p class="empty">No bookings found.</p>';
    return;
  }

  list.innerHTML = filtered
    .map(
      (b) => `
    <div class="booking-card">
      <div class="booking-info">
        <strong>${escapeHtml(b.date)} at ${escapeHtml(b.time)}</strong>
        <span class="badge badge-${b.status}">${b.status}</span>
        <div class="detail">${escapeHtml(b.customerName)} &middot; ${escapeHtml(b.dogName)} &middot; ${escapeHtml(b.customerPhone)}</div>
        ${b.customerEmail ? `<div class="detail">${escapeHtml(b.customerEmail)}</div>` : ""}
        ${b.notes ? `<div class="detail"><em>${escapeHtml(b.notes)}</em></div>` : ""}
      </div>
      ${
        b.status === "pending"
          ? `<div class="booking-actions">
          <button class="btn btn-accept" onclick="acceptBooking('${b.id}')">Accept</button>
          <button class="btn btn-reject" onclick="rejectBooking('${b.id}')">Reject</button>
        </div>`
          : ""
      }
    </div>
  `
    )
    .join("");
}

function filterBookings(filter, btn) {
  bookingFilter = filter;
  document.querySelectorAll(".filter-row .btn").forEach((b) => b.classList.remove("filter-active"));
  btn.classList.add("filter-active");
  loadBookings();
}

async function acceptBooking(id) {
  try {
    await api(`/api/bookings/${id}/accept`, { method: "PUT" });
    loadBookings();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function rejectBooking(id) {
  if (!confirm("Reject this booking?")) return;
  try {
    await api(`/api/bookings/${id}/reject`, { method: "PUT" });
    loadBookings();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// --- Tabs ---
function switchTab(tab, btn) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("availabilityTab").style.display = tab === "availability" ? "" : "none";
  document.getElementById("requestsTab").style.display = tab === "requests" ? "" : "none";
  document.getElementById("articlesTab").style.display = tab === "articles" ? "" : "none";
  if (tab === "requests") loadBookings();
}

// Close modal on backdrop click
document.addEventListener("click", (e) => {
  if (e.target.id === "bookingModal") closeModal();
});
