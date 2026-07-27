# 🏆 SRS Official Tournament Manager

A complete, production-ready esports tournament management website — built with vanilla HTML/CSS/JS and Firebase (Auth, Firestore, Storage), designed to run entirely on **GitHub Pages** (no backend server required).

![Tech](https://img.shields.io/badge/HTML5-CSS3-JavaScript-blue) ![Backend](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore%20%7C%20Storage-orange) ![Hosting](https://img.shields.io/badge/Hosting-GitHub%20Pages-black)

---

## ✨ Features

**Public / Player side**
- Modern dark gaming UI — blue + purple glow, glassmorphism, smooth animations
- Home page with banner slider, live search, and Upcoming/Live/Completed filters
- Tournament detail page with countdown timer, rules, prize pool, slots remaining
- Team registration form with duplicate team-name & duplicate-UID protection
- Success page that reveals the **CG WhatsApp Group link only after registration**
- Share tournament via WhatsApp, Telegram, native share sheet, or QR code
- Dark/Light theme toggle, fully mobile-responsive, installable as a PWA (offline app-shell)

**Admin side** (`admin.html`, gated by Firebase Auth + email whitelist)
- Dashboard: total tournaments, registrations, users, open tournaments
- Create / Edit / Delete tournaments with banner image upload to Firebase Storage
- Open / Close registration per tournament
- Manage registrations: search, Approve ✅ / Reject ❌ / Remove 🗑️, CSV export

---

## 📁 Project Structure

```
srs-tournament-manager/
├── index.html              # Home page
├── tournament.html         # Tournament details page
├── register.html           # Registration form
├── success.html            # Post-registration success + CG group link
├── login.html               # Admin login
├── admin.html               # Admin panel
├── manifest.json            # PWA manifest
├── service-worker.js        # Offline app-shell caching
├── firestore.rules          # Firestore security rules (paste into Firebase Console)
├── css/
│   ├── style.css             # Core theme, components, layout
│   ├── admin.css             # Admin panel specific styles
│   └── responsive.css        # Mobile-first breakpoints
├── js/
│   ├── config.js              # Firebase config + admin whitelist + constants
│   ├── firebase.js            # Firebase init (Auth, Firestore, Storage)
│   ├── utils.js                # Toasts, validation, CSV export, sharing, countdown, QR
│   ├── app.js                  # Public pages logic (home, detail, register, success)
│   └── admin.js                 # Admin panel logic
├── assets/
│   └── icons/                   # PWA icons (icon-192.png, icon-512.png — add your own)
└── README.md / requirements.md
```

---

## 🔧 Step 1 — Create & Connect Your Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/) → **Add project** → give it a name (e.g. `srs-tournament-manager`).
2. Once created, click the **Web (`</>`)** icon to register a web app. Copy the `firebaseConfig` object it gives you.
3. Open `js/config.js` in this project and replace the placeholder values:
   ```js
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT_ID.appspot.com",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```
4. In the same file, set your admin email(s):
   ```js
   const ADMIN_EMAILS = ["your-admin-email@example.com"];
   ```

### Enable Firebase services
- **Authentication** → Sign-in method → enable **Email/Password**. Then go to the **Users** tab → **Add user** → create your admin account with the same email you put in `ADMIN_EMAILS`.
- **Firestore Database** → Create database (start in production mode) → then go to the **Rules** tab and paste the contents of `firestore.rules` (update the admin email inside it too, then Publish).

That's it — your backend is live. This project runs entirely on the **free Spark plan** (Auth + Firestore only — no Storage, no billing/card required).

> **Note on banners:** Firebase Storage now requires the paid Blaze plan, so this project does **not** use it. Instead, the admin panel's "Tournament Banner" field takes a direct **image URL**. Upload your banner to a free image host like [imgbb.com](https://imgbb.com) or [imgur.com](https://imgur.com), copy the direct image link (usually ends in `.jpg`/`.png`), and paste it into the field when creating/editing a tournament.

---

## 🚀 Step 2 — Deploy on GitHub Pages

1. Create a new GitHub repository (e.g. `srs-tournament-manager`).
2. Push this entire project folder to the repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit — SRS Tournament Manager"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. On GitHub, go to your repo → **Settings** → **Pages**.
4. Under **Source**, select **Deploy from a branch** → Branch: `main`, folder: `/ (root)` → **Save**.
5. Wait ~1-2 minutes. Your site will be live at:
   ```
   https://YOUR_USERNAME.github.io/YOUR_REPO/
   ```
6. In Firebase Console → Authentication → Settings → **Authorized domains**, add your GitHub Pages domain (`YOUR_USERNAME.github.io`) so login works.

---

## 🛡️ Step 3 — Using the Admin Panel

1. Visit `https://YOUR_USERNAME.github.io/YOUR_REPO/login.html`.
2. Log in with the admin email/password you created in Firebase Authentication.
3. You'll land on the **Dashboard**. Use the sidebar to:
   - **Create Tournament** — fill in all fields, upload a banner, and click **Publish Tournament**.
   - **Manage Tournaments** — Edit, Open/Close registration, or Delete any tournament.
   - **Registrations** — select a tournament from the dropdown to see its registered teams; search, approve, reject, remove, or export to CSV.
4. Click **Logout** in the sidebar when done.

Only accounts whose email is listed in `ADMIN_EMAILS` (in `js/config.js`) **and** matches the whitelist inside `firestore.rules` / `storage.rules` will be able to access admin functions — everyone else is blocked both on the frontend (UI gate) and backend (security rules), so admin access can't be bypassed by editing the page's JavaScript in the browser.

---

## 📱 Add PWA Icons (optional but recommended)

Add two PNG icons to `assets/icons/`:
- `icon-192.png` (192×192px)
- `icon-512.png` (512×512px)

These power the "Add to Home Screen" install prompt and browser tab icon.

---

## 🧩 Notes

- All dates/times are stored and displayed in the browser's local interpretation — for a single-timezone tournament series this is simplest; for multi-region tournaments, consider standardizing on one timezone in your rules text.
- The registration collection is publicly readable (required so the registration form can check remaining slots and duplicate team names/UIDs before submitting) but only admins can approve, reject, or remove a registration — write access beyond the initial submission is admin-only.
- CSV export runs entirely client-side (no server needed) using the browser's Blob API.
- Banners are stored as plain image URLs (not uploaded files), so there is no Firebase Storage dependency and no billing plan requirement — the whole app runs on Firebase's free Spark plan.
