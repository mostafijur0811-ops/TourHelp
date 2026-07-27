/**
 * utils.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * Shared helper functions used across index/tournament/register/admin
 * pages: toasts, validation, formatting, CSV export, sharing, countdown,
 * QR codes, loading screen, and small DOM helpers.
 * -----------------------------------------------------------------------
 */

/* ============================= TOASTS ============================= */

/**
 * Shows a toast notification.
 * @param {string} message
 * @param {"success"|"error"|"info"|"warning"} type
 * @param {number} duration ms before auto-dismiss
 */
function showToast(message, type = "info", duration = 3500) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const icons = {
    success: "✅",
    error: "❌",
    info: "ℹ️",
    warning: "⚠️"
  };

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message"></span>
    <button class="toast-close" aria-label="Close notification">&times;</button>
  `;
  toast.querySelector(".toast-message").textContent = message;

  const removeToast = () => {
    toast.classList.add("toast-hide");
    setTimeout(() => toast.remove(), 300);
  };

  toast.querySelector(".toast-close").addEventListener("click", removeToast);
  container.appendChild(toast);

  // trigger enter animation
  requestAnimationFrame(() => toast.classList.add("toast-show"));

  setTimeout(removeToast, duration);
}

/* =========================== LOADING SCREEN ========================= */

function showLoader() {
  const loader = document.getElementById("global-loader");
  if (loader) loader.classList.remove("loader-hidden");
}

function hideLoader() {
  const loader = document.getElementById("global-loader");
  if (loader) loader.classList.add("loader-hidden");
}

/* ============================= FORMATTERS =========================== */

/** Formats a Firestore Timestamp or JS Date/ISO string into "12 Aug 2026" */
function formatDate(dateInput) {
  if (!dateInput) return "TBA";
  let d;
  if (dateInput.toDate) d = dateInput.toDate(); // Firestore Timestamp
  else d = new Date(dateInput);
  if (isNaN(d.getTime())) return "TBA";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** Formats a time string "HH:MM" (24h) into "6:30 PM" style */
function formatTime(timeStr) {
  if (!timeStr) return "TBA";
  const [h, m] = timeStr.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Formats a number as currency using the app's currency symbol */
function formatCurrency(amount) {
  const symbol = window.APP_CONFIG?.CURRENCY_SYMBOL || "₹";
  if (amount === 0 || amount === "0") return "Free";
  if (!amount) return "TBA";
  return `${symbol}${Number(amount).toLocaleString("en-IN")}`;
}

/* ============================ VALIDATION ============================ */

const Validate = {
  notEmpty: (val) => typeof val === "string" && val.trim().length > 0,
  minLength: (val, len) => typeof val === "string" && val.trim().length >= len,
  maxLength: (val, len) => typeof val === "string" && val.trim().length <= len,
  isEmail: (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
  isPhone: (val) => /^\+?[0-9]{10,13}$/.test(val.replace(/[\s-]/g, "")),
  isPositiveNumber: (val) => !isNaN(val) && Number(val) >= 0,
  isFutureDate: (dateStr) => {
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d >= today;
  },
  /** Generic UID validator: alphanumeric, 4-15 chars (covers most game UIDs) */
  isUID: (val) => /^[a-zA-Z0-9]{3,20}$/.test(val.trim())
};

/**
 * Validates an object of {field: value} against a rules map and returns
 * an object of {field: errorMessage}. Empty object = valid.
 */
function validateForm(fields, rules) {
  const errors = {};
  for (const key in rules) {
    const ruleFns = rules[key];
    for (const rule of ruleFns) {
      const result = rule.test(fields[key]);
      if (!result) {
        errors[key] = rule.message;
        break;
      }
    }
  }
  return errors;
}

/* ============================= SANITIZATION ========================== */

/** Escapes HTML to prevent injection when rendering user-provided text */
function escapeHTML(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* =============================== CSV EXPORT ========================== */

/**
 * Exports an array of objects to a downloadable CSV file.
 * @param {Array<Object>} rows
 * @param {string} filename
 */
function exportToCSV(rows, filename = "export.csv") {
  if (!rows || !rows.length) {
    showToast("No data to export.", "warning");
    return;
  }
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((h) => {
          let cell = row[h] === null || row[h] === undefined ? "" : String(row[h]);
          cell = cell.replace(/"/g, '""');
          if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
          return cell;
        })
        .join(",")
    )
  ];
  const csvContent = csvLines.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* =============================== SHARING ============================= */

function shareOnWhatsApp(text, url) {
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(text + " " + url)}`;
  window.open(shareUrl, "_blank", "noopener,noreferrer");
}

function shareOnTelegram(text, url) {
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  window.open(shareUrl, "_blank", "noopener,noreferrer");
}

async function copyToClipboard(text, successMessage = "Copied to clipboard!") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage, "success", 2000);
  } catch (err) {
    // Fallback for older browsers
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      showToast(successMessage, "success", 2000);
    } catch (e) {
      showToast("Could not copy. Please copy manually.", "error");
    }
    document.body.removeChild(textarea);
  }
}

/**
 * Uses the Web Share API if available (mobile), otherwise falls back to
 * copying the link to the clipboard.
 */
async function shareTournament(title, url) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
    } catch (err) {
      // user cancelled share sheet — no-op
    }
  } else {
    copyToClipboard(url, "Tournament link copied!");
  }
}

/* ============================== QR CODE =============================== */

/**
 * Renders a simple QR code into a container using the QRCode library
 * (loaded via CDN in the HTML). Falls back to a link if the library
 * isn't available.
 */
function renderQRCode(containerId, text) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = "";
  if (window.QRCode) {
    new QRCode(el, {
      text,
      width: 150,
      height: 150,
      colorDark: "#0e0b1f",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  } else {
    el.innerHTML = `<a href="${text}" target="_blank" rel="noopener">${text}</a>`;
  }
}

/* ============================= COUNTDOWN TIMER ========================= */

/**
 * Starts a live countdown timer that updates a container's text every
 * second until the target date/time is reached.
 * @param {string} targetISO ISO date-time string to count down to
 * @param {string} containerId element id to render "Dd Hh Mm Ss" into
 * @param {Function} [onComplete] callback fired once when countdown hits 0
 * @returns {number} interval id (so caller can clearInterval if needed)
 */
function startCountdown(targetISO, containerId, onComplete) {
  const el = document.getElementById(containerId);
  if (!el) return null;

  const target = new Date(targetISO).getTime();

  function tick() {
    const now = Date.now();
    const diff = target - now;

    if (diff <= 0) {
      el.innerHTML = `<span class="countdown-ended">Registration Closed</span>`;
      clearInterval(intervalId);
      if (typeof onComplete === "function") onComplete();
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    el.innerHTML = `
      <div class="countdown-unit"><span>${days}</span><label>Days</label></div>
      <div class="countdown-unit"><span>${String(hours).padStart(2, "0")}</span><label>Hrs</label></div>
      <div class="countdown-unit"><span>${String(minutes).padStart(2, "0")}</span><label>Min</label></div>
      <div class="countdown-unit"><span>${String(seconds).padStart(2, "0")}</span><label>Sec</label></div>
    `;
  }

  tick();
  const intervalId = setInterval(tick, 1000);
  return intervalId;
}

/* ============================ MISC HELPERS ============================ */

/** Debounce helper — used for the live search box */
function debounce(fn, delay = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Derives upcoming / live / completed status from a tournament's date */
function getTournamentStatus(tournament) {
  if (tournament.manualStatus) return tournament.manualStatus;
  if (!tournament.date) return "upcoming";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tDate = new Date(tournament.date);
  tDate.setHours(0, 0, 0, 0);
  if (tDate.getTime() === today.getTime()) return "live";
  if (tDate.getTime() > today.getTime()) return "upcoming";
  return "completed";
}

/** Generates a URL-safe slug from a tournament name (used for query params) */
function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Reads a query param from the current URL */
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/* ===================== "MY REGISTRATIONS" (localStorage) ===================== */
/**
 * Since players don't have accounts, we remember which tournaments this
 * browser/device has already registered for in localStorage, keyed by
 * tournamentId -> registrationId. This lets us show "you're already
 * registered — here's your status" instead of the form again, without
 * needing a full player login system.
 */
const MY_REGISTRATIONS_KEY = "srs_my_registrations";

function getMyRegistrations() {
  try {
    return JSON.parse(localStorage.getItem(MY_REGISTRATIONS_KEY) || "{}");
  } catch (e) {
    return {};
  }
}

function getMyRegistrationId(tournamentId) {
  return getMyRegistrations()[tournamentId] || null;
}

function saveMyRegistration(tournamentId, registrationId) {
  const all = getMyRegistrations();
  all[tournamentId] = registrationId;
  try {
    localStorage.setItem(MY_REGISTRATIONS_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn("Could not save registration to localStorage:", e);
  }
}

function clearMyRegistration(tournamentId) {
  const all = getMyRegistrations();
  delete all[tournamentId];
  try {
    localStorage.setItem(MY_REGISTRATIONS_KEY, JSON.stringify(all));
  } catch (e) {
    // ignore
  }
}

// Expose everything globally (no bundler / modules — plain script includes)
Object.assign(window, {
  showToast,
  showLoader,
  hideLoader,
  formatDate,
  formatTime,
  formatCurrency,
  Validate,
  validateForm,
  escapeHTML,
  exportToCSV,
  shareOnWhatsApp,
  shareOnTelegram,
  copyToClipboard,
  shareTournament,
  renderQRCode,
  startCountdown,
  debounce,
  getTournamentStatus,
  slugify,
  getQueryParam,
  getMyRegistrations,
  getMyRegistrationId,
  saveMyRegistration,
  clearMyRegistration
});
