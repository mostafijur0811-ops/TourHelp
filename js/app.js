/**
 * app.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * Public-facing logic shared across index.html / tournament.html /
 * register.html / success.html: tournament loading (realtime), search,
 * filters, banner slider, theme toggle, mobile nav, and page-specific
 * initializers.
 *
 * Depends on: firebase.js, config.js, utils.js (load in that order).
 * -----------------------------------------------------------------------
 */

/* ============================ GLOBAL STATE ============================ */
const AppState = {
  allTournaments: [],   // full cache from Firestore
  activeFilter: "all",  // all | upcoming | live | completed
  searchTerm: "",
  sliderIndex: 0,
  sliderTimer: null
};

/* ============================= THEME TOGGLE ============================ */
function initTheme() {
  const saved = localStorage.getItem("srs-theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  const btn = document.getElementById("theme-toggle-btn");
  if (btn) {
    btn.textContent = saved === "dark" ? "🌙" : "☀️";
    btn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("srs-theme", next);
      btn.textContent = next === "dark" ? "🌙" : "☀️";
    });
  }
}

/* ============================== MOBILE NAV ============================== */
function initMobileNav() {
  const toggle = document.getElementById("nav-toggle-btn");
  const links = document.getElementById("nav-links");
  if (!toggle || !links) return;
  toggle.addEventListener("click", () => {
    links.classList.toggle("open");
    toggle.textContent = links.classList.contains("open") ? "✕" : "☰";
  });
  // Close menu when a link is tapped
  links.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      links.classList.remove("open");
      toggle.textContent = "☰";
    })
  );
}

/* ============================ NAVBAR AUTH STATE ========================== */
/**
 * Shows "Admin Panel" link + user email when an admin is logged in,
 * otherwise shows a plain "Admin Login" link. Runs on every page that
 * includes the navbar.
 */
function initNavAuthState() {
  const adminLinkSlot = document.getElementById("nav-admin-slot");
  if (!adminLinkSlot) return;

  auth.onAuthStateChanged((user) => {
    if (user && isAdminUser(user)) {
      adminLinkSlot.innerHTML = `<a href="admin.html">🛡️ Admin Panel</a>`;
    } else {
      adminLinkSlot.innerHTML = `<a href="login.html">Admin Login</a>`;
    }
  });
}

/* ========================= FETCH TOURNAMENTS (REALTIME) ================== */
/**
 * Subscribes to the tournaments collection in realtime and calls the
 * provided render callback whenever data changes. Returns the unsubscribe
 * function so callers can clean up if needed.
 */
function subscribeTournaments(onData) {
  showLoader();
  return db
    .collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
    .orderBy("createdAt", "desc")
    .onSnapshot(
      (snapshot) => {
        const tournaments = [];
        snapshot.forEach((doc) => tournaments.push({ id: doc.id, ...doc.data() }));
        AppState.allTournaments = tournaments;
        onData(tournaments);
        hideLoader();
      },
      (err) => {
        console.error("Error fetching tournaments:", err);
        showToast("Could not load tournaments. Check your connection.", "error");
        hideLoader();
      }
    );
}

/* ============================== SLOTS HELPER ============================ */
function getRemainingSlots(tournament, registrationCount) {
  const limit = Number(tournament.slotLimit) || 0;
  const used = registrationCount ?? tournament.registeredCount ?? 0;
  return Math.max(limit - used, 0);
}

/* =============================== HOME PAGE =============================== */

function initHomePage() {
  initTheme();
  initMobileNav();
  initNavAuthState();
  initSearchAndFilters();

  subscribeTournaments((tournaments) => {
    renderSlider(tournaments);
    renderTournamentGrid();
  });
}

function initSearchAndFilters() {
  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener(
      "input",
      debounce((e) => {
        AppState.searchTerm = e.target.value.trim().toLowerCase();
        renderTournamentGrid();
      }, 250)
    );
  }

  const chips = document.querySelectorAll(".filter-chip");
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      AppState.activeFilter = chip.dataset.filter;
      renderTournamentGrid();
    });
  });
}

/** Renders the tournament grid based on current search + filter state */
function renderTournamentGrid() {
  const grid = document.getElementById("tournament-grid");
  if (!grid) return;

  let list = [...AppState.allTournaments];

  // Apply status filter
  if (AppState.activeFilter !== "all") {
    list = list.filter((t) => getTournamentStatus(t) === AppState.activeFilter);
  }

  // Apply search term (name or game)
  if (AppState.searchTerm) {
    list = list.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(AppState.searchTerm) ||
        (t.game || "").toLowerCase().includes(AppState.searchTerm)
    );
  }

  if (!list.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1;">
        <div class="empty-icon">🎮</div>
        <h3>No tournaments found</h3>
        <p>Try a different search term or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = list.map((t, i) => renderTournamentCard(t, i)).join("");
}

function renderTournamentCard(t, index) {
  const status = getTournamentStatus(t);
  const remaining = getRemainingSlots(t);
  const banner = t.bannerUrl || "";
  const delay = Math.min(index * 0.05, 0.4);

  return `
    <a href="tournament.html?id=${t.id}" class="t-card" style="animation-delay:${delay}s">
      <div class="t-card-banner" style="${banner ? `background-image:url('${escapeHTML(banner)}')` : ""}">
        <span class="t-status ${status}">${status}</span>
        <span class="t-card-game">${escapeHTML(t.game || "Game")}</span>
      </div>
      <div class="t-card-body">
        <h3 class="t-card-title">${escapeHTML(t.name || "Untitled Tournament")}</h3>
        <div class="t-card-meta">
          <div class="t-meta-item">📅 <b>${formatDate(t.date)}</b></div>
          <div class="t-meta-item">🕒 <b>${formatTime(t.time)}</b></div>
          <div class="t-meta-item">💰 <b>${formatCurrency(t.entryFee)}</b></div>
          <div class="t-meta-item">🏆 <b>${formatCurrency(t.prizePool)}</b></div>
        </div>
        <div class="t-card-footer">
          <span class="t-slots"><b>${remaining}</b> slots left</span>
          <span class="badge badge-${t.regStatus === "closed" ? "closed" : "open"}">
            ${t.regStatus === "closed" ? "Closed" : "Open"}
          </span>
        </div>
      </div>
    </a>`;
}

/* ============================== BANNER SLIDER ============================= */

function renderSlider(tournaments) {
  const track = document.getElementById("slider-track");
  const dotsWrap = document.getElementById("slider-dots");
  if (!track) return;

  // Feature tournaments that have a banner, most recent first, max 5
  const featured = tournaments.filter((t) => t.bannerUrl).slice(0, 5);

  clearInterval(AppState.sliderTimer);
  AppState.sliderIndex = 0;

  if (!featured.length) {
    track.innerHTML = `<div class="slider-empty">No featured tournaments yet — check back soon!</div>`;
    if (dotsWrap) dotsWrap.innerHTML = "";
    return;
  }

  track.innerHTML = featured
    .map(
      (t) => `
      <div class="slide" style="background-image:url('${escapeHTML(t.bannerUrl)}')">
        <div class="slide-content">
          <span class="slide-tag">${getTournamentStatus(t)}</span>
          <h2 class="slide-title">${escapeHTML(t.name)}</h2>
          <p class="slide-meta">${escapeHTML(t.game || "")} · ${formatDate(t.date)} · ${formatCurrency(t.prizePool)} Prize Pool</p>
          <a href="tournament.html?id=${t.id}" class="btn btn-primary">View Details</a>
        </div>
      </div>`
    )
    .join("");

  if (dotsWrap) {
    dotsWrap.innerHTML = featured
      .map((_, i) => `<span class="slider-dot ${i === 0 ? "active" : ""}" data-index="${i}"></span>`)
      .join("");
    dotsWrap.querySelectorAll(".slider-dot").forEach((dot) => {
      dot.addEventListener("click", () => goToSlide(Number(dot.dataset.index)));
    });
  }

  if (featured.length > 1) {
    AppState.sliderTimer = setInterval(() => {
      goToSlide((AppState.sliderIndex + 1) % featured.length);
    }, 5000);
  }
}

function goToSlide(index) {
  AppState.sliderIndex = index;
  const track = document.getElementById("slider-track");
  const dots = document.querySelectorAll(".slider-dot");
  if (track) track.style.transform = `translateX(-${index * 100}%)`;
  dots.forEach((d, i) => d.classList.toggle("active", i === index));
}

/* ============================ FOOTER YEAR STAMP ============================ */
function initFooterYear() {
  const el = document.getElementById("footer-year");
  if (el) el.textContent = new Date().getFullYear();
}

/* ============================================================================
   TOURNAMENT DETAIL PAGE (tournament.html)
   ============================================================================ */

let CurrentTournament = null; // cache for the tournament currently being viewed

function initTournamentDetailPage() {
  initTheme();
  initMobileNav();
  initNavAuthState();

  const id = getQueryParam("id");
  if (!id) {
    renderDetailNotFound();
    return;
  }

  showLoader();
  db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
    .doc(id)
    .get()
    .then((doc) => {
      hideLoader();
      if (!doc.exists) {
        renderDetailNotFound();
        return;
      }
      CurrentTournament = { id: doc.id, ...doc.data() };
      renderTournamentDetail(CurrentTournament);
      countApprovedRegistrations(CurrentTournament.id).then((count) => {
        updateSlotsRemaining(CurrentTournament, count);
      });
    })
    .catch((err) => {
      hideLoader();
      console.error(err);
      showToast("Failed to load tournament details.", "error");
    });
}

function renderDetailNotFound() {
  const main = document.getElementById("detail-main");
  if (!main) return;
  main.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">🔍</div>
      <h3>Tournament not found</h3>
      <p>It may have been removed by the admin.</p>
      <a href="index.html" class="btn btn-primary mt-16">Back to Home</a>
    </div>`;
}

function renderTournamentDetail(t) {
  document.title = `${t.name} · ${APP_CONFIG.APP_NAME}`;

  const bannerWrap = document.getElementById("detail-banner");
  if (bannerWrap) {
    bannerWrap.innerHTML = `
      ${t.bannerUrl ? `<img src="${escapeHTML(t.bannerUrl)}" alt="${escapeHTML(t.name)} banner" loading="lazy">` : ""}
      <div class="detail-banner-overlay">
        <div>
          <span class="t-status ${getTournamentStatus(t)}">${getTournamentStatus(t)}</span>
          <h1 class="detail-title mt-16">${escapeHTML(t.name)}</h1>
          <p class="text-muted">${escapeHTML(t.game || "")} · ${escapeHTML(t.mode || "")}</p>
        </div>
      </div>`;
  }

  setText("detail-description", t.description || "No description provided.");
  setText("detail-maps", t.maps || "TBA");
  setText("detail-date", formatDate(t.date));
  setText("detail-time", formatTime(t.time));
  setText("detail-entryfee", formatCurrency(t.entryFee));
  setText("detail-prizepool", formatCurrency(t.prizePool));
  setText("detail-slotlimit", t.slotLimit || "TBA");

  const rulesWrap = document.getElementById("detail-rules");
  if (rulesWrap) {
    const rules = (t.rules || "").split("\n").filter((r) => r.trim());
    rulesWrap.innerHTML = rules.length
      ? rules.map((r) => `<li>${escapeHTML(r)}</li>`).join("")
      : `<li>No specific rules added yet.</li>`;
  }

  // Countdown to registration deadline
  if (t.registrationDeadline) {
    startCountdown(t.registrationDeadline, "detail-countdown", () => {
      showToast("Registration for this tournament has closed.", "warning");
    });
  }

  // Register button state
  const registerBtn = document.getElementById("register-btn");
  const alreadyRegId = getMyRegistrationId(t.id);
  if (registerBtn) {
    const isOpen = t.regStatus !== "closed";
    if (alreadyRegId) {
      // This device already registered — send them to register.html, which
      // will detect the existing registration and show their status.
      registerBtn.href = `register.html?id=${t.id}`;
      registerBtn.classList.remove("hidden");
      registerBtn.textContent = "View My Registration";
    } else if (isOpen) {
      registerBtn.href = `register.html?id=${t.id}`;
      registerBtn.classList.remove("hidden");
      registerBtn.textContent = "Register Now";
    } else {
      registerBtn.removeAttribute("href");
      registerBtn.classList.add("btn-outline");
      registerBtn.textContent = "Registration Closed";
      registerBtn.style.pointerEvents = "none";
      registerBtn.style.opacity = "0.5";
    }
  }

  // Share buttons
  const shareUrl = window.location.href;
  const shareText = `Check out ${t.name} on ${APP_CONFIG.APP_NAME}!`;
  bindClick("share-whatsapp", () => shareOnWhatsApp(shareText, shareUrl));
  bindClick("share-telegram", () => shareOnTelegram(shareText, shareUrl));
  bindClick("share-copy", () => copyToClipboard(shareUrl, "Link copied!"));
  bindClick("share-native", () => shareTournament(t.name, shareUrl));

  // QR code for the tournament page
  renderQRCode("detail-qrcode", shareUrl);
}

/** Counts APPROVED + PENDING registrations for slot-remaining display */
async function countApprovedRegistrations(tournamentId) {
  const snap = await db
    .collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS)
    .where("tournamentId", "==", tournamentId)
    .where("status", "in", [APP_CONFIG.REG_STATUS.APPROVED, APP_CONFIG.REG_STATUS.PENDING])
    .get();
  return snap.size;
}

function updateSlotsRemaining(t, count) {
  const remaining = getRemainingSlots(t, count);
  setText("detail-slots-remaining", remaining);

  const registerBtn = document.getElementById("register-btn");
  const alreadyRegistered = !!getMyRegistrationId(t.id);
  if (remaining <= 0 && registerBtn && !alreadyRegistered) {
    registerBtn.removeAttribute("href");
    registerBtn.textContent = "Slots Full";
    registerBtn.style.pointerEvents = "none";
    registerBtn.style.opacity = "0.5";
  }
}

/* ============================================================================
   REGISTRATION PAGE (register.html)
   ============================================================================ */

function initRegisterPage() {
  initTheme();
  initMobileNav();
  initNavAuthState();

  const id = getQueryParam("id");
  const form = document.getElementById("register-form");
  if (!id || !form) {
    renderDetailNotFound();
    return;
  }

  showLoader();
  db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
    .doc(id)
    .get()
    .then((doc) => {
      hideLoader();
      if (!doc.exists) {
        showToast("Tournament not found.", "error");
        setTimeout(() => (window.location.href = "index.html"), 1500);
        return;
      }
      CurrentTournament = { id: doc.id, ...doc.data() };

      // If this browser already has a registration on file for this
      // tournament, show the status card instead of the form.
      const existingRegId = getMyRegistrationId(id);
      if (existingRegId) {
        checkExistingRegistration(existingRegId, CurrentTournament);
        return;
      }

      if (CurrentTournament.regStatus === "closed") {
        showToast("Registration for this tournament is closed.", "warning");
        setTimeout(() => (window.location.href = `tournament.html?id=${id}`), 1800);
        return;
      }

      renderRegisterSummary(CurrentTournament);
      bindRegisterForm(CurrentTournament);
    })
    .catch((err) => {
      hideLoader();
      console.error(err);
      showToast("Failed to load tournament.", "error");
    });
}

/**
 * Looks up a previously-saved registration ID for this device/tournament
 * and, if it still exists in Firestore, shows the "already registered"
 * status card instead of the registration form. If the registration was
 * deleted by the admin, clears the stale localStorage entry and falls
 * back to showing the form normally.
 */
function checkExistingRegistration(regId, tournament) {
  db.collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS)
    .doc(regId)
    .get()
    .then((regDoc) => {
      if (!regDoc.exists) {
        clearMyRegistration(tournament.id);
        renderRegisterSummary(tournament);
        bindRegisterForm(tournament);
        return;
      }
      const reg = regDoc.data();
      renderAlreadyRegisteredCard(tournament, reg);
    })
    .catch((err) => {
      console.error(err);
      // If we can't verify, fail safe by showing the normal form.
      renderRegisterSummary(tournament);
      bindRegisterForm(tournament);
    });
}

function renderAlreadyRegisteredCard(tournament, reg) {
  const card = document.getElementById("already-registered-card");
  const formWrap = document.getElementById("register-form-wrap");
  if (!card || !formWrap) return;

  formWrap.classList.add("hidden");
  card.classList.remove("hidden");

  setText("already-reg-team", reg.teamName);
  setText("already-reg-tournament", tournament.name);

  const badge = document.getElementById("already-reg-status-badge");
  if (badge) {
    const label = reg.status.charAt(0).toUpperCase() + reg.status.slice(1);
    badge.innerHTML = `<span class="badge badge-${reg.status}">${escapeHTML(label)}</span>`;
  }
}

function renderRegisterSummary(t) {
  setText("reg-tournament-name", t.name);
  setText("reg-entryfee", formatCurrency(t.entryFee));
  setText("reg-slotlimit", t.slotLimit || "TBA");
  const img = document.getElementById("reg-banner-thumb");
  if (img && t.bannerUrl) img.src = t.bannerUrl;
}

function bindRegisterForm(tournament) {
  const form = document.getElementById("register-form");
  const submitBtn = document.getElementById("register-submit-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(form);

    const data = {
      teamName: form.teamName.value.trim(),
      leaderName: form.leaderName.value.trim(),
      leaderUID: form.leaderUID.value.trim(),
      whatsapp: form.whatsapp.value.trim(),
      email: form.email.value.trim(),
      player2UID: form.player2UID.value.trim(),
      subUID: form.subUID.value.trim()
    };

    const errors = validateForm(data, {
      teamName: [{ test: (v) => Validate.minLength(v, 3), message: "Team name must be at least 3 characters." }],
      leaderName: [{ test: (v) => Validate.notEmpty(v), message: "Leader name is required." }],
      leaderUID: [{ test: (v) => Validate.isUID(v), message: "Enter a valid UID (3-20 alphanumeric chars)." }],
      whatsapp: [{ test: (v) => Validate.isPhone(v), message: "Enter a valid WhatsApp number." }],
      player2UID: [{ test: (v) => Validate.isUID(v), message: "Enter a valid UID for Player 2." }]
    });

    if (data.email && !Validate.isEmail(data.email)) {
      errors.email = "Enter a valid email address.";
    }
    if (data.subUID && !Validate.isUID(data.subUID)) {
      errors.subUID = "Enter a valid substitute UID.";
    }

    if (Object.keys(errors).length) {
      showFormErrors(form, errors);
      showToast("Please fix the errors in the form.", "error");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      // ---- Slot check ----
      const currentCount = await countApprovedRegistrations(tournament.id);
      if (getRemainingSlots(tournament, currentCount) <= 0) {
        showToast("Sorry, all slots are full.", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Registration";
        return;
      }

      // ---- Duplicate team name protection (case-insensitive, per tournament) ----
      const teamNameLower = data.teamName.toLowerCase();
      const dupTeamSnap = await db
        .collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS)
        .where("tournamentId", "==", tournament.id)
        .where("teamNameLower", "==", teamNameLower)
        .get();
      if (!dupTeamSnap.empty) {
        showFormErrors(form, { teamName: "This team name is already registered for this tournament." });
        showToast("Team name already taken for this tournament.", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Registration";
        return;
      }

      // ---- Duplicate UID protection (any of the 4-5 UIDs reused in this tournament) ----
      const allUIDs = [data.leaderUID, data.player2UID, data.subUID].filter(Boolean);
      const existingSnap = await db
        .collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS)
        .where("tournamentId", "==", tournament.id)
        .get();

      let duplicateUID = null;
      existingSnap.forEach((doc) => {
        const r = doc.data();
        const usedUIDs = [r.leaderUID, r.player2UID, r.subUID].filter(Boolean);
        for (const uid of allUIDs) {
          if (usedUIDs.includes(uid)) duplicateUID = uid;
        }
      });

      if (duplicateUID) {
        showToast(`UID "${duplicateUID}" is already registered in this tournament.`, "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Registration";
        return;
      }

      // ---- Write registration ----
      const regDoc = {
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        teamName: data.teamName,
        teamNameLower,
        leaderName: data.leaderName,
        leaderUID: data.leaderUID,
        whatsapp: data.whatsapp,
        email: data.email || null,
        player2UID: data.player2UID,
        subUID: data.subUID || null,
        status: APP_CONFIG.REG_STATUS.PENDING,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      const docRef = await db.collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS).add(regDoc);

      // Remember this registration on this device so the player sees their
      // status instead of the form if they return to this tournament.
      saveMyRegistration(tournament.id, docRef.id);

      // Bump registeredCount on the tournament doc (best-effort counter)
      db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
        .doc(tournament.id)
        .update({ registeredCount: firebase.firestore.FieldValue.increment(1) })
        .catch(() => {});

      // Redirect to success page with the CG link only unlocked post-registration
      const params = new URLSearchParams({
        tid: tournament.id,
        rid: docRef.id,
        team: data.teamName
      });
      window.location.href = `success.html?${params.toString()}`;
    } catch (err) {
      console.error(err);
      showToast("Something went wrong. Please try again.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Registration";
    }
  });
}

function showFormErrors(form, errors) {
  Object.entries(errors).forEach(([field, message]) => {
    const input = form.elements[field];
    if (!input) return;
    const group = input.closest(".form-group");
    if (group) {
      group.classList.add("invalid");
      const errorEl = group.querySelector(".form-error");
      if (errorEl) errorEl.textContent = message;
      input.classList.add("invalid");
    }
  });
}

function clearFormErrors(form) {
  form.querySelectorAll(".form-group.invalid").forEach((g) => g.classList.remove("invalid"));
  form.querySelectorAll(".form-control.invalid").forEach((i) => i.classList.remove("invalid"));
}

/* ============================================================================
   SUCCESS PAGE (success.html)
   ============================================================================ */

function initSuccessPage() {
  initTheme();
  initMobileNav();
  initNavAuthState();

  const tid = getQueryParam("tid");
  const rid = getQueryParam("rid");
  const team = getQueryParam("team");

  setText("success-team-name", team || "Your team");

  if (!tid || !rid) {
    return;
  }

  showLoader();
  db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
    .doc(tid)
    .get()
    .then((doc) => {
      hideLoader();
      if (!doc.exists) return;
      const t = doc.data();
      setText("success-tournament-name", t.name);

      const joinBtn = document.getElementById("join-group-btn");
      if (joinBtn) {
        if (t.cgGroupLink) {
          joinBtn.href = t.cgGroupLink;
          joinBtn.classList.remove("hidden");
        } else {
          joinBtn.classList.add("hidden");
          const note = document.getElementById("no-group-note");
          if (note) note.classList.remove("hidden");
        }
      }
    })
    .catch((err) => {
      hideLoader();
      console.error(err);
    });
}

/* ================================ DOM HELPERS =============================== */

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text ?? "";
}

function bindClick(id, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", handler);
}

// Kick things off once DOM is ready — each page calls the initializer it needs
// via the data-page attribute on <body> (home | detail | register | success).
document.addEventListener("DOMContentLoaded", () => {
  initFooterYear();
  const page = document.body.dataset.page;
  if (page === "home") initHomePage();
  else if (page === "detail") initTournamentDetailPage();
  else if (page === "register") initRegisterPage();
  else if (page === "success") initSuccessPage();
});
