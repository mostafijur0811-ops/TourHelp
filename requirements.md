# 📋 Requirements Traceability — SRS Official Tournament Manager

This document maps every requested feature to where it's implemented in the codebase.

## Tech Stack
| Requirement | Implementation |
|---|---|
| HTML5 / CSS3 / Vanilla JS | All `.html` files, `css/*.css`, `js/*.js` — no frameworks, no build step |
| Firebase Authentication | `js/firebase.js`, used in `js/admin.js` (`auth.signInWithEmailAndPassword`) |
| Firebase Firestore | `js/firebase.js` (`db`), collections used throughout `js/app.js` / `js/admin.js` |
| Banner image | Direct image URL field (`#bannerUrl` in `admin.html`) — no Firebase Storage dependency, so the app runs entirely on the free Spark plan. Admin pastes a link from a free host like imgbb.com/imgur.com. |
| GitHub Pages hosting | Static site, no server code — see README.md "Step 2" |
| Mobile responsive | `css/responsive.css` — breakpoints at 1024/768/480px |

## Admin Features
| Feature | Location |
|---|---|
| Admin Login | `login.html` + `initLoginPage()` in `js/admin.js` |
| Create / Edit / Delete Tournament | `admin.html` "Create" section + `handleTournamentFormSubmit()`, `editTournament()`, `confirmDeleteTournament()` in `js/admin.js` |
| Open / Close Registration | `toggleRegistrationStatus()` in `js/admin.js` |
| View Registered Teams | `admin.html` "Registrations" section + `renderRegistrationsTable()` |
| Remove Registration | `removeRegistration()` in `js/admin.js` |
| Change CG Group Link / Banner (image URL) / Fee / Prize / Date / Time / Map / Slot Limit / Deadline / Rules / Description | All fields in the `#tournament-form` in `admin.html`, saved by `handleTournamentFormSubmit()` |
| Dashboard (Total Users / Tournaments / Registrations) | `loadDashboardStats()` in `js/admin.js` |

## Tournament Create Form
All fields (Name, Game, Banner, Description, Entry Fee, Prize Pool, Date, Time, Maps, Mode, Slot Limit, Registration Deadline, Rules, CG Link, Registration Status, Publish button) are present in `admin.html` `#tournament-form` and persisted via `handleTournamentFormSubmit()` in `js/admin.js`.

## Home Page
| Feature | Location |
|---|---|
| Gaming UI theme | `css/style.css` design tokens (blue/purple glow, glassmorphism) |
| Tournament cards | `renderTournamentCard()` in `js/app.js` |
| Banner slider | `renderSlider()` / `goToSlide()` in `js/app.js` |
| Search | `initSearchAndFilters()` in `js/app.js` |
| Filter (Upcoming/Live/Completed) | `.filter-chip` elements + `renderTournamentGrid()` in `js/app.js` |

## Tournament Details
Banner, Description, Entry Fee, Prize Pool, Maps, Rules, Date, Time, Slots Remaining, Register button — all rendered by `renderTournamentDetail()` in `js/app.js` on `tournament.html`.

## Registration Form
Team Name, Leader Name, UID, WhatsApp, Email (optional), Player 2/3/4 UID, Substitute UID (optional), Submit — `register.html` + `bindRegisterForm()` in `js/app.js`. On success, redirects to `success.html` which reveals the CG WhatsApp group link (`initSuccessPage()`).

## Extra Features
| Feature | Location |
|---|---|
| Duplicate team name protection | `bindRegisterForm()` — Firestore query on `teamNameLower` before insert |
| Duplicate UID protection | `bindRegisterForm()` — cross-checks all UIDs against existing registrations |
| Registration limit / remaining slots counter | `getRemainingSlots()` in `js/app.js`, enforced both in UI and at submit-time |
| Copy UID button | `.uid-copy` in admin registrations table (`js/admin.js`) |
| Share tournament (WhatsApp / Telegram / native / copy) | `shareOnWhatsApp`, `shareOnTelegram`, `shareTournament`, `copyToClipboard` in `js/utils.js` |
| QR Code | `renderQRCode()` in `js/utils.js`, used on `tournament.html` |
| Countdown timer | `startCountdown()` in `js/utils.js` |
| Toast notifications | `showToast()` in `js/utils.js` |
| Lazy loading | `loading="lazy"` attribute on banner images |
| SEO friendly | Meta descriptions on all public pages; `noindex` on admin/login |
| PWA support | `manifest.json` + service worker registration in `index.html` etc. |
| Offline support | `service-worker.js` app-shell caching + Firestore `enablePersistence()` in `js/firebase.js` |

## Security
| Requirement | Implementation |
|---|---|
| Only authenticated admin can access admin panel | `initAdminPage()` auth-state gate in `js/admin.js` (frontend) **+** `firestore.rules` / `storage.rules` (backend — cannot be bypassed by editing client JS) |
| Users cannot access admin functions | Admin writes require `isAdmin()` in `firestore.rules`; public registration writes are restricted to `create` only, never `read`/`update`/`delete` |
| Validate all inputs | `Validate` object + `validateForm()` in `js/utils.js`, applied in both the registration form and the tournament create/edit form |
| Prevent duplicate registrations | See "Duplicate team name / UID protection" above |
