/**
 * config.js
 * -----------------------------------------------------------------------
 * 🏆 SRS Official Tournament Manager
 * Central configuration file.
 *
 * 1. Replace the firebaseConfig values below with YOUR Firebase project's
 *    config (Firebase Console -> Project Settings -> General -> Your apps
 *    -> SDK setup and configuration -> Config).
 * 2. Replace ADMIN_EMAILS with the email address(es) that are allowed to
 *    access the admin panel. Only users signed in with one of these
 *    emails (via Firebase Authentication) will be treated as Admin.
 * -----------------------------------------------------------------------
 */

// ==== FIREBASE PROJECT CONFIG (replace with your own) ====
const firebaseConfig = {
  apiKey: "AIzaSyBBITD1Be5lCVhcEzMUvvc2rlDpTPVh8VY",
  authDomain: "tour-helper-aeff0.firebaseapp.com",
  projectId: "tour-helper-aeff0",
  storageBucket: "tour-helper-aeff0.firebasestorage.app",
  messagingSenderId: "623159339618",
  appId: "1:623159339618:web:3c579c821ba249bae9ff3b"
};

// ==== ADMIN WHITELIST ====
// Only these emails will be granted admin access after logging in.
const ADMIN_EMAILS = [
  "mostafijur0811@gmail.com"
];

// ==== APP-WIDE CONSTANTS ====
const APP_CONFIG = {
  APP_NAME: "SRS Official Tournament Manager",
  SHORT_NAME: "SRS Tourneys",
  CURRENCY_SYMBOL: "৳",
  COLLECTIONS: {
    TOURNAMENTS: "tournaments",
    REGISTRATIONS: "registrations",
    USERS: "users"
  },
  // Registration statuses
  REG_STATUS: {
    PENDING: "pending",
    APPROVED: "approved",
    REJECTED: "rejected"
  },
  // Tournament registration open/closed
  REG_OPEN: "open",
  REG_CLOSED: "closed",
  // Tournament lifecycle status (derived from date, but can be overridden)
  TOURNAMENT_STATUS: {
    UPCOMING: "upcoming",
    LIVE: "live",
    COMPLETED: "completed"
  }
};

// Prevent accidental re-declaration issues when scripts are re-included
window.firebaseConfig = firebaseConfig;
window.ADMIN_EMAILS = ADMIN_EMAILS;
window.APP_CONFIG = APP_CONFIG;
