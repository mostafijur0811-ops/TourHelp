/**
 * admin.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * All admin-only logic: auth guard (admin.html + login.html), dashboard
 * stats, tournament create/edit/delete, banner upload to Storage,
 * open/close registration, registration management (approve/reject),
 * CSV export, and team search.
 *
 * Depends on: firebase.js, config.js, utils.js, app.js (for initTheme /
 * initMobileNav / shared helpers). Load AFTER app.js.
 * -----------------------------------------------------------------------
 */

const AdminState = {
  tournaments: [],
  registrations: [],       // registrations for the currently open "manage" tournament
  activeManageTournamentId: null,
  editingTournamentId: null // null = create mode, otherwise editing this doc id
};

/* ============================================================================
   LOGIN PAGE (login.html)
   ============================================================================ */

function initLoginPage() {
  initTheme();

  // If already logged in as admin, skip straight to the panel
  getCurrentUser().then((user) => {
    if (user && isAdminUser(user)) {
      window.location.href = "admin.html";
    }
  });

  const form = document.getElementById("login-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    const btn = document.getElementById("login-submit-btn");
    const errorBox = document.getElementById("login-error");
    errorBox.classList.add("hidden");

    if (!Validate.isEmail(email) || !Validate.notEmpty(password)) {
      errorBox.textContent = "Enter a valid email and password.";
      errorBox.classList.remove("hidden");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Signing in...";

    try {
      const cred = await auth.signInWithEmailAndPassword(email, password);
      if (!isAdminUser(cred.user)) {
        await auth.signOut();
        errorBox.textContent = "This account does not have admin access.";
        errorBox.classList.remove("hidden");
        btn.disabled = false;
        btn.textContent = "Login";
        return;
      }
      showToast("Welcome back, Admin!", "success");
      window.location.href = "admin.html";
    } catch (err) {
      console.error(err);
      errorBox.textContent = friendlyAuthError(err.code);
      errorBox.classList.remove("hidden");
      btn.disabled = false;
      btn.textContent = "Login";
    }
  });
}

function friendlyAuthError(code) {
  const map = {
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-email": "That email address looks invalid.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/too-many-requests": "Too many attempts. Please try again later."
  };
  return map[code] || "Login failed. Please try again.";
}

/* ============================================================================
   ADMIN PANEL BOOTSTRAP (admin.html) — AUTH GUARD
   ============================================================================ */

function initAdminPage() {
  initTheme();
  initMobileNav();

  const gate = document.getElementById("access-denied");
  const panel = document.getElementById("admin-layout");

  auth.onAuthStateChanged((user) => {
    if (user && isAdminUser(user)) {
      if (gate) gate.classList.add("hidden");
      if (panel) panel.classList.remove("hidden");
      setText("sidebar-admin-email", user.email);
      bootAdminPanel();
      hideLoader();
    } else {
      if (panel) panel.classList.add("hidden");
      if (gate) gate.classList.remove("hidden");
      hideLoader();
    }
  });

  bindClick("admin-logout-btn", async () => {
    await auth.signOut();
    window.location.href = "login.html";
  });
}

function bootAdminPanel() {
  initSidebarNav();
  initTournamentForm();
  loadDashboardStats();
  subscribeAdminTournaments();
  initTeamSearch();
}

/* Switches between the sidebar sections (dashboard / create / manage / registrations) */
function initSidebarNav() {
  const links = document.querySelectorAll(".sidebar-link[data-section]");
  const sections = document.querySelectorAll(".admin-section");

  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const target = link.dataset.section;

      links.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");

      sections.forEach((s) => s.classList.toggle("hidden", s.id !== `section-${target}`));

      // Reset "create" form to create-mode whenever navigating to it fresh
      if (target === "create" && !AdminState.editingTournamentId) {
        resetTournamentForm();
      }
    });
  });
}

/* ============================================================================
   DASHBOARD STATS
   ============================================================================ */

async function loadDashboardStats() {
  try {
    const [tournamentsSnap, registrationsSnap, usersSnap] = await Promise.all([
      db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS).get(),
      db.collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS).get(),
      db.collection(APP_CONFIG.COLLECTIONS.USERS).get().catch(() => ({ size: 0 }))
    ]);

    setText("stat-total-tournaments", tournamentsSnap.size);
    setText("stat-total-registrations", registrationsSnap.size);
    setText("stat-total-users", usersSnap.size || registrationsSnap.size); // fallback: unique registrants

    const openCount = tournamentsSnap.docs.filter((d) => d.data().regStatus !== "closed").length;
    setText("stat-open-tournaments", openCount);
  } catch (err) {
    console.error("Dashboard stats error:", err);
  }
}

/* ============================================================================
   TOURNAMENT LIST (admin) — realtime, feeds Manage + Create(edit) + Registrations tabs
   ============================================================================ */

function subscribeAdminTournaments() {
  db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS)
    .orderBy("createdAt", "desc")
    .onSnapshot(
      (snapshot) => {
        AdminState.tournaments = [];
        snapshot.forEach((doc) => AdminState.tournaments.push({ id: doc.id, ...doc.data() }));
        renderAdminTournamentList();
        populateRegTournamentSelect();
        loadDashboardStats();
      },
      (err) => {
        console.error(err);
        showToast("Could not load tournaments.", "error");
      }
    );
}

function renderAdminTournamentList() {
  const list = document.getElementById("admin-tournament-list");
  if (!list) return;

  if (!AdminState.tournaments.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">🏆</div><h3>No tournaments yet</h3><p>Create your first tournament to get started.</p></div>`;
    return;
  }

  list.innerHTML = AdminState.tournaments.map((t) => `
    <div class="admin-tournament-row">
      <img src="${escapeHTML(t.bannerUrl || "")}" alt="" onerror="this.style.display='none'">
      <div class="admin-tournament-info">
        <h4>${escapeHTML(t.name)}</h4>
        <div class="meta-line">${escapeHTML(t.game || "")} · ${formatDate(t.date)} ·
          <span class="badge badge-${t.regStatus === "closed" ? "closed" : "open"}">${t.regStatus === "closed" ? "Closed" : "Open"}</span>
        </div>
      </div>
      <div class="admin-tournament-actions">
        <button class="btn btn-sm btn-outline" onclick="editTournament('${t.id}')">✏️ Edit</button>
        <button class="btn btn-sm ${t.regStatus === "closed" ? "btn-success" : "btn-outline"}" onclick="toggleRegistrationStatus('${t.id}', '${t.regStatus === "closed" ? "open" : "closed"}')">
          ${t.regStatus === "closed" ? "🔓 Open Reg" : "🔒 Close Reg"}
        </button>
        <button class="btn btn-sm btn-danger" onclick="confirmDeleteTournament('${t.id}', '${escapeHTML(t.name).replace(/'/g, "\\'")}')">🗑️ Delete</button>
      </div>
    </div>
  `).join("");
}

/* ============================================================================
   CREATE / EDIT TOURNAMENT FORM
   ============================================================================ */

function initTournamentForm() {
  const form = document.getElementById("tournament-form");
  if (!form) return;

  // Banner is a direct image URL (e.g. from imgbb.com / imgur.com) rather
  // than a file upload — Firebase Storage requires the Blaze plan, so this
  // keeps the whole app running on the free Spark plan. Live preview as
  // the admin types/pastes the URL.
  const bannerUrlInput = document.getElementById("bannerUrl");
  const previewImg = document.getElementById("banner-preview-img");

  if (bannerUrlInput && previewImg) {
    bannerUrlInput.addEventListener(
      "input",
      debounce(() => {
        const url = bannerUrlInput.value.trim();
        if (url) {
          previewImg.src = url;
          previewImg.classList.remove("hidden");
        } else {
          previewImg.classList.add("hidden");
        }
      }, 400)
    );
    previewImg.addEventListener("error", () => {
      previewImg.classList.add("hidden");
    });
  }

  form.addEventListener("submit", handleTournamentFormSubmit);

  const cancelBtn = document.getElementById("cancel-edit-btn");
  if (cancelBtn) cancelBtn.addEventListener("click", resetTournamentForm);
}

async function handleTournamentFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const submitBtn = document.getElementById("tournament-submit-btn");
  clearFormErrors(form);

  const data = {
    name: form.name.value.trim(),
    game: form.game.value.trim(),
    bannerUrl: form.bannerUrl.value.trim(),
    description: form.description.value.trim(),
    entryFee: Number(form.entryFee.value) || 0,
    prizePool: Number(form.prizePool.value) || 0,
    date: form.date.value,
    time: form.time.value,
    maps: form.maps.value.trim(),
    mode: form.mode.value,
    slotLimit: Number(form.slotLimit.value) || 0,
    registrationDeadline: form.registrationDeadline.value,
    rules: form.rules.value.trim(),
    cgGroupLink: form.cgGroupLink.value.trim(),
    regStatus: form.regStatus.value
  };

  const errors = validateForm(data, {
    name: [{ test: (v) => Validate.minLength(v, 3), message: "Tournament name must be at least 3 characters." }],
    game: [{ test: (v) => Validate.notEmpty(v), message: "Game name is required." }],
    date: [{ test: (v) => Validate.notEmpty(v), message: "Date is required." }],
    time: [{ test: (v) => Validate.notEmpty(v), message: "Time is required." }]
  });

  if (!Validate.isPositiveNumber(data.slotLimit) || data.slotLimit <= 0) {
    errors.slotLimit = "Slot limit must be a positive number.";
  }
  if (data.bannerUrl && !/^https?:\/\//i.test(data.bannerUrl)) {
    errors.bannerUrl = "Enter a valid image URL starting with http:// or https://";
  }
  if (data.cgGroupLink && !/^https?:\/\/(chat\.whatsapp\.com|wa\.me)\//i.test(data.cgGroupLink)) {
    errors.cgGroupLink = "Enter a valid WhatsApp group link (chat.whatsapp.com/...).";
  }

  if (Object.keys(errors).length) {
    showFormErrors(form, errors);
    showToast("Please fix the errors in the form.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = AdminState.editingTournamentId ? "Saving..." : "Publishing...";

  try {
    if (AdminState.editingTournamentId) {
      await db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS).doc(AdminState.editingTournamentId).update(data);
      showToast("Tournament updated successfully!", "success");
    } else {
      data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      data.registeredCount = 0;
      await db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS).add(data);
      showToast("Tournament published successfully!", "success");
    }

    resetTournamentForm();
    // Jump back to Manage tab
    document.querySelector('.sidebar-link[data-section="manage"]')?.click();
  } catch (err) {
    console.error(err);
    showToast("Failed to save tournament. Please try again.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Publish Tournament";
  }
}

/** Populates the create/edit form with an existing tournament's data */
function editTournament(id) {
  const t = AdminState.tournaments.find((x) => x.id === id);
  if (!t) return;

  AdminState.editingTournamentId = id;

  const form = document.getElementById("tournament-form");
  form.name.value = t.name || "";
  form.game.value = t.game || "";
  form.bannerUrl.value = t.bannerUrl || "";
  form.description.value = t.description || "";
  form.entryFee.value = t.entryFee || 0;
  form.prizePool.value = t.prizePool || 0;
  form.date.value = t.date || "";
  form.time.value = t.time || "";
  form.maps.value = t.maps || "";
  form.mode.value = t.mode || "Squad";
  form.slotLimit.value = t.slotLimit || "";
  form.registrationDeadline.value = t.registrationDeadline ? t.registrationDeadline.slice(0, 16) : "";
  form.rules.value = t.rules || "";
  form.cgGroupLink.value = t.cgGroupLink || "";
  form.regStatus.value = t.regStatus || "open";

  const previewImg = document.getElementById("banner-preview-img");
  if (previewImg && t.bannerUrl) {
    previewImg.src = t.bannerUrl;
    previewImg.classList.remove("hidden");
  }

  setText("tournament-form-title", "Edit Tournament");
  document.getElementById("tournament-submit-btn").textContent = "Save Changes";
  document.getElementById("cancel-edit-btn")?.classList.remove("hidden");

  document.querySelector('.sidebar-link[data-section="create"]')?.click();
}

function resetTournamentForm() {
  const form = document.getElementById("tournament-form");
  if (!form) return;
  form.reset();
  AdminState.editingTournamentId = null;
  const previewImg = document.getElementById("banner-preview-img");
  if (previewImg) {
    previewImg.src = "";
    previewImg.classList.add("hidden");
  }
  setText("tournament-form-title", "Create Tournament");
  document.getElementById("tournament-submit-btn").textContent = "Publish Tournament";
  document.getElementById("cancel-edit-btn")?.classList.add("hidden");
  clearFormErrors(form);
}
window.editTournament = editTournament; // exposed for inline onclick handlers

/* ============================================================================
   OPEN / CLOSE REGISTRATION + DELETE (called from inline onclick in list)
   ============================================================================ */

async function toggleRegistrationStatus(id, newStatus) {
  try {
    await db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS).doc(id).update({ regStatus: newStatus });
    showToast(`Registration ${newStatus === "closed" ? "closed" : "opened"} successfully.`, "success");
  } catch (err) {
    console.error(err);
    showToast("Failed to update registration status.", "error");
  }
}
window.toggleRegistrationStatus = toggleRegistrationStatus;

let pendingDeleteId = null;

function confirmDeleteTournament(id, name) {
  pendingDeleteId = id;
  const modal = document.getElementById("delete-modal");
  setText("delete-modal-target", name);
  modal?.classList.add("active");
}
window.confirmDeleteTournament = confirmDeleteTournament;

function initDeleteModal() {
  const modal = document.getElementById("delete-modal");
  bindClick("delete-cancel-btn", () => modal?.classList.remove("active"));
  bindClick("delete-confirm-btn", async () => {
    if (!pendingDeleteId) return;
    try {
      await db.collection(APP_CONFIG.COLLECTIONS.TOURNAMENTS).doc(pendingDeleteId).delete();
      showToast("Tournament deleted.", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to delete tournament.", "error");
    } finally {
      pendingDeleteId = null;
      modal?.classList.remove("active");
    }
  });
}

/* ============================================================================
   REGISTRATIONS MANAGEMENT
   ============================================================================ */

function populateRegTournamentSelect() {
  const select = document.getElementById("reg-tournament-select");
  if (!select) return;
  const currentValue = select.value;
  select.innerHTML =
    `<option value="">-- Select a tournament --</option>` +
    AdminState.tournaments.map((t) => `<option value="${t.id}">${escapeHTML(t.name)}</option>`).join("");
  if (currentValue) select.value = currentValue;
}

function initTeamSearch() {
  const select = document.getElementById("reg-tournament-select");
  const searchInput = document.getElementById("reg-search-input");
  const exportBtn = document.getElementById("export-csv-btn");

  if (select) {
    select.addEventListener("change", () => {
      AdminState.activeManageTournamentId = select.value;
      if (select.value) subscribeRegistrations(select.value);
      else renderRegistrationsTable([]);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", debounce(() => renderRegistrationsTable(), 200));
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const rows = getFilteredRegistrations().map((r) => ({
        "Team Name": r.teamName,
        "Leader Name": r.leaderName,
        "Leader UID": r.leaderUID,
        WhatsApp: r.whatsapp,
        Email: r.email || "",
        "Player 2 UID": r.player2UID,
        "Substitute UID": r.subUID || "",
        Status: r.status
      }));
      const tName = AdminState.tournaments.find((t) => t.id === AdminState.activeManageTournamentId)?.name || "tournament";
      exportToCSV(rows, `${slugify(tName)}_registrations.csv`);
    });
  }

  initDeleteModal();
}

let unsubscribeRegistrations = null;

function subscribeRegistrations(tournamentId) {
  if (unsubscribeRegistrations) unsubscribeRegistrations();
  unsubscribeRegistrations = db
    .collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS)
    .where("tournamentId", "==", tournamentId)
    .onSnapshot(
      (snapshot) => {
        AdminState.registrations = [];
        snapshot.forEach((doc) => AdminState.registrations.push({ id: doc.id, ...doc.data() }));
        // Sort newest first client-side (avoids needing a composite index)
        AdminState.registrations.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        renderRegistrationsTable();
      },
      (err) => {
        console.error(err);
        showToast("Failed to load registrations.", "error");
      }
    );
}

function getFilteredRegistrations() {
  const searchInput = document.getElementById("reg-search-input");
  const term = (searchInput?.value || "").trim().toLowerCase();
  if (!term) return AdminState.registrations;
  return AdminState.registrations.filter(
    (r) =>
      r.teamName?.toLowerCase().includes(term) ||
      r.leaderName?.toLowerCase().includes(term) ||
      r.leaderUID?.toLowerCase().includes(term)
  );
}

function renderRegistrationsTable() {
  const tbody = document.getElementById("registrations-tbody");
  const countEl = document.getElementById("reg-count-label");
  if (!tbody) return;

  const rows = getFilteredRegistrations();
  if (countEl) countEl.textContent = `${rows.length} team${rows.length === 1 ? "" : "s"}`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:32px;">No registrations found.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map(
      (r) => `
    <tr>
      <td><b>${escapeHTML(r.teamName)}</b></td>
      <td>${escapeHTML(r.leaderName)}</td>
      <td><span class="uid-copy" onclick="copyToClipboard('${escapeHTML(r.leaderUID)}')">${escapeHTML(r.leaderUID)} 📋</span></td>
      <td>${escapeHTML(r.whatsapp)}</td>
      <td><span class="badge badge-${r.status}">${r.status}</span></td>
      <td>
        <div class="table-actions">
          <button class="btn btn-sm btn-success" ${r.status === "approved" ? "disabled" : ""} onclick="updateRegistrationStatus('${r.id}', 'approved')">✅</button>
          <button class="btn btn-sm btn-danger" ${r.status === "rejected" ? "disabled" : ""} onclick="updateRegistrationStatus('${r.id}', 'rejected')">❌</button>
          <button class="btn btn-sm btn-outline" onclick="removeRegistration('${r.id}')">🗑️</button>
        </div>
      </td>
    </tr>`
    )
    .join("");
}

async function updateRegistrationStatus(regId, status) {
  try {
    await db.collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS).doc(regId).update({ status });
    showToast(`Registration ${status}.`, "success");
  } catch (err) {
    console.error(err);
    showToast("Failed to update registration.", "error");
  }
}
window.updateRegistrationStatus = updateRegistrationStatus;

async function removeRegistration(regId) {
  if (!window.confirm("Remove this registration? This cannot be undone.")) return;
  try {
    await db.collection(APP_CONFIG.COLLECTIONS.REGISTRATIONS).doc(regId).delete();
    showToast("Registration removed.", "success");
  } catch (err) {
    console.error(err);
    showToast("Failed to remove registration.", "error");
  }
}
window.removeRegistration = removeRegistration;

/* ============================================================================
   PAGE BOOTSTRAP
   ============================================================================ */

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "login") initLoginPage();
  else if (page === "admin") initAdminPage();
});
