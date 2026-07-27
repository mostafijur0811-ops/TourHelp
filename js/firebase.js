/**
 * firebase.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * Initializes Firebase (App, Auth, Firestore) using the compat SDK
 * (loaded via <script> tags in each HTML file — no bundler needed, so
 * this works directly on GitHub Pages).
 *
 * NOTE: Firebase Storage is intentionally NOT used in this project —
 * Storage now requires the Blaze (pay-as-you-go) plan. Banner images
 * are instead entered as a direct image URL (e.g. from imgbb.com or
 * imgur.com) in the admin panel, so the whole app runs on the free
 * Spark plan using only Auth + Firestore.
 *
 * This file must be loaded AFTER:
 *   - firebase-app-compat.js
 *   - firebase-auth-compat.js
 *   - firebase-firestore-compat.js
 *   - config.js
 * -----------------------------------------------------------------------
 */

// Initialize the Firebase app (guard against double-init on hot reloads)
if (!firebase.apps.length) {
  firebase.initializeApp(window.firebaseConfig);
}

// Core service handles used across the app
const auth = firebase.auth();
const db = firebase.firestore();

// Enable Firestore offline persistence for PWA / offline support.
// Fails silently in browsers/tabs that don't support it (e.g. multiple
// tabs open at once) — that's fine, the app still works online.
db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
  if (err.code === "failed-precondition") {
    console.warn("Firestore persistence: multiple tabs open, persistence enabled in first tab only.");
  } else if (err.code === "unimplemented") {
    console.warn("Firestore persistence: not supported in this browser.");
  }
});

/**
 * Checks whether the currently signed-in user is an admin.
 * Admin status is determined by the ADMIN_EMAILS whitelist in config.js.
 * @param {firebase.User|null} user
 * @returns {boolean}
 */
function isAdminUser(user) {
  if (!user || !user.email) return false;
  return window.ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(user.email.toLowerCase());
}

/**
 * Returns a Promise that resolves with the current user once Firebase
 * Auth has finished its initial check (avoids race conditions on page
 * load where auth.currentUser is briefly null before rehydration).
 */
function getCurrentUser() {
  return new Promise((resolve) => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

// Expose globally for other scripts (app.js, admin.js, utils.js)
window.auth = auth;
window.db = db;
window.isAdminUser = isAdminUser;
window.getCurrentUser = getCurrentUser;
