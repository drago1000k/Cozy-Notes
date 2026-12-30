<div align="center">

  <img src="public/auth-logo.png" alt="Cozy Notes Logo" width="140" style="border-radius: 28px; box-shadow: 0 10px 30px rgba(0,0,0,0.15);" />

  # 🦊 Cozy Notes — Lofi To-Do & Productivity Board

  <p align="center">
    <strong>A peaceful, aesthetic productivity sanctuary featuring draggable pastel sticky notes, checklist notes, image attachments, looping reminders & alarms with Lofi audio ducking, direct VI/EN voice dictation, ambient lofi radio, a Pomodoro laptop timer, and an interactive fox companion.</strong>
  </p>

  <p align="center">
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" /></a>
    <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS v4" /></a>
    <a href="https://www.framer.com/motion/"><img src="https://img.shields.io/badge/Framer_Motion-12-0055FF?logo=framer&logoColor=white" alt="Framer Motion 12" /></a>
    <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?logo=firebase&logoColor=black" alt="Firebase" /></a>
    <a href="https://vercel.com/"><img src="https://img.shields.io/badge/Vercel-Serverless_API-000000?logo=vercel&logoColor=white" alt="Vercel" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License" /></a>
  </p>

</div>

---

## 📖 Overview

**Cozy Notes** reimagines task management by replacing cold, clinical lists with a warm, tactile desktop experience. Set against a cozy study room with a walnut-framed paperboard, compact wooden desk, steaming paw-print mug, vintage lofi radio, and an attentive fox mascot, Cozy Notes helps you stay calm, focused, and organized.

Underneath its handcrafted aesthetic lies a modern stack powered by **React 19**, **Vite 8**, **Tailwind CSS v4**, **Framer Motion 12**, **Firebase Auth & Cloud Firestore** (with hydration/data-loss safety guards and a same-origin Vercel auth proxy), **Cloudinary** image attachments with automatic server-side cleanup, **Cloudflare Turnstile** bot protection, **Gmail SMTP (`nodemailer`) / Resend** serverless functions, and native browser **Web Speech** & **Web Audio** APIs.

---

## ✨ Features

### 🔐 Accounts, Auth & Interactive Fox Login
- **Two-Column Wooden Cozy Board:** Matches the in-app board aesthetic with `/auth-logo.png`, feature highlights, subtle bottom cloud waves & paw prints, and full mobile responsiveness.
- **Interactive SVG Fox Avatar (`InteractiveFoxAvatar.jsx`):**
  - Tracks the mouse cursor smoothly via a native SVG `requestAnimationFrame` lerp loop in `idle` mode.
  - Follows typing caret position across Username, Email, and 6-digit OTP inputs.
  - Covers both eyes with articulated paws when typing a hidden password; lowers one paw to **peek** actively (with typing cooldown priority) when password visibility is toggled on.
- **Unified Sign-In & Forgot Password:** Sign in with either **username or email**, with anti-enumeration error messaging, password visibility toggle, and an inline **Forgot password?** reset flow.
- **2-Step Sign-Up with Gmail 6-Digit OTP:**
  - Enforces unique lowercase usernames (`^[a-z0-9_]{3,20}$`), password confirmation, Terms of Service & Privacy Policy modals, and server-verified **Cloudflare Turnstile**.
  - Sends a stateless HMAC-signed 6-digit verification code via **Gmail SMTP (`nodemailer`)** (with **Resend** fallback) before creating the Firebase Auth account—preventing unverified ghost accounts.
- **Google Sign-In & Same-Origin Auth Proxy:** Uses synchronous `signInWithPopup` with automatic `signInWithRedirect` fallback on `auth/popup-blocked`, friendly Adblock/popup-blocker warnings, and Vercel reverse proxy rewrites (`/__/auth/:path*`, `/__/firebase/init.json`) to avoid third-party cookie blocking.
- **Profile Completion Gate & Profile Modal:** Legacy/Google accounts missing a username or Terms acceptance complete them in a non-dismissible Portal modal. Authenticated users see a time-of-day greeting (`Good morning/afternoon/evening, {username}`) and can atomically rename their username or request a password reset from the **Profile** modal.

### 📌 Interactive Sticky Note Canvas (Desktop & Mobile)
- **Crisp Zoom-Sharp Desktop Board (`2500×1500`):** Powered by CSS `zoom` so fonts stay vector-sharp at every zoom level, paired with subtle thin scrollbars and a bottom-right horizontal zoom pill.
- **Silky 60fps Drag & Drop:** GPU-composited pointer-capture dragging that tracks the cursor 1:1 at any zoom level and commits final rounded coordinates once on release.
- **Double-Click / Double-Tap to Edit:** Unified tap detector prevents accidental single-click edits on both desktop and mobile.
- **8 Accessible Pastel Palettes:** Amber, Pink, Mint, Sky, Lavender, Rose, Yellow, and Cyan — each paired with a high-contrast darker accent (`≥ 4.5:1` WCAG AA) for modal toggles, reminder pills, buttons, and timestamps.
- **Clean Rich-Text Copy/Cut/Paste:** Built-in `DOMParser` HTML sanitizer (`sanitizeNoteHtml.js`) preserves **B / I / U** and line breaks while stripping inline `background-color`, `color`, `font-family`, `class`, and unsafe tags.
- **Mobile List & Drag-to-Reorder (`< 768px`):** Displays notes in a vertically scrollable list ordered by `mobileOrder` with a dedicated `⋮⋮` grip handle — without altering desktop `x, y` coordinates.

### 🖼️ Image Attachments & Lightbox
- **Client-Side Compression + Cloudinary Upload:** Supports JPEG, PNG, WebP, and GIF (max `10MB` raw, up to `3` images per note). Resizes on `<canvas>` (max `1080px`, WebP quality `0.78` with JPEG fallback) and uploads via unsigned Cloudinary preset — never storing raw base64 blobs in Firestore.
- **Attach via Button or `Ctrl+V`:** Compact image picker in the editor toolbar plus clipboard image pasting without interfering with `sanitizeNoteHtml` text paste.
- **Responsive Thumbnail Grid & Portal Lightbox:** Adapts cleanly on cards (1 wide, 2 side-by-side, 3 in a tidy 3-column grid with no overflow) and opens a full-resolution React Portal Lightbox with prev/next arrows, counter, and keyboard navigation (`Esc`, `←`, `→`).
- **Automatic Orphan Cleanup (`/api/delete-image`):** Secure server-side endpoint verifies Firebase ID Tokens using RS256 against Google's public X.509 certs and deletes removed/abandoned images on Cloudinary (on single delete, Clear all, Edit save diff, and canceling fresh uploads).

### 🔍 Search & Filter Popover
- **View-Only Filtering:** Compact Top Bar `🔍` toggle (desktop & mobile) with keyword search across title, stripped note body, and checklist items, single-row filter chips (**All**, **Reminders**, **Checklist**, **Images**), and 8 color dots.
- Never mutates the underlying `notes` array and automatically disables mobile drag-to-reorder while a filter is active so `mobileOrder` stays consistent.

### ✅ Backward-Compatible Checklist Notes
- **Seamless Text ↔ Checklist Toggle:** Convert plain text lines into checklist items (stripping leading `- `, `* `, or `• `) and back into `- item` lines without losing content.
- **Keyboard Ergonomics:** Press `Enter` to add and focus a new row below; press `Backspace` on an empty row to remove it and focus the previous row.
- **Card Checkboxes & Progress Chip:** Toggle individual items directly on cards (independent of card-level Done status), with a compact `checked/total` badge and a 5-item desktop preview (`+N more`).

### 🎙️ Direct Browser Voice Dictation
- **Native Web Speech API:** Works directly in supported browsers (`SpeechRecognition` / `webkitSpeechRecognition`) with graceful fallback when unsupported.
- **Persistent VI | EN Toggle:** Compact language pill saved in `localStorage` (`cozyNotes_micLang`, defaults to `'vi-VN'`).
- **Body-Only Routing & Checklist Support:** Appends finalized phrases strictly to the note body (or creates new checklist items) — never overwrites the Title.
- **Silent Spoken Punctuation & Pause Detection:** Supports Vietnamese (`"dấu phẩy"`, `"dấu chấm"`, `"dấu chấm hỏi"`, `"dấu chấm than"`, `"dấu hai chấm"`, `"xuống dòng"`, `"gạch đầu dòng"`) and English (`"comma"`, `"period"`, `"question mark"`, `"exclamation mark"`, `"colon"`, `"new line"`, `"bullet point"`), plus ref-based pause auto-punctuation (`. ` / `, `) and auto-capitalization.
- **1,000-Character Body Limit** with live muted interim speech preview.

### 🔔 Reminders, Looping Alarm & Lofi Audio Ducking
- **Custom Cozy Inline Picker:** Collapsible reminder section featuring a note-color-matched mini month calendar, 24h Hour/Minute selectors, and single-row quick presets (`+15m`, `+1h`, `20:00`, `Tmrw 9:00`). Submitting directly auto-commits pending draft times.
- **Note-Color-Matched Badges & Top Bar Bell:** Card badges dynamically tint to match each note's color (with distinct high-contrast styling for **Overdue** reminders), plus a Top Bar bell popover sorted chronologically with quick **Open**, **Done**, and **Clear** actions.
- **Continuous Looping Alarm + Mute + 60s Auto-Stop:** Queues due/overdue alerts into one React Portal modal. Repeats a warm 3-note chime motif every `~2.8s` with a **Mute / Muted** toggle and `60s` automatic audio stop.
- **Smooth Lofi Audio Ducking:** Automatically ramps the Lofi Radio Web Audio gain down to `15%` over `0.3s` while an alarm rings, and smoothly restores the user's saved volume when muted, dismissed, snoozed, marked done, or auto-stopped.

### 🦊 Cozy Desk, Widgets & Feedback
- **Desk Mascot, Pomodoro Laptop & Archive Chest:** Animated fox in a blue tie, clickable laptop timer, and treasure chest archive for completed notes.
- **Built-in Retro Lofi Radio:** 3 channels (🌧️ *Rainy Night*, 📚 *Study*, 🌅 *Sunset*) with 30+ bundled MP3 tracks, scrubber, skip, and volume controls.
- **Message in a Bottle:** Send a message into the sea and receive a comforting mood-aware reply note.
- **Report & Feedback Modal (`/api/report`):** Two-mode **Feedback (Góp ý)** & **Bug Report (Báo lỗi)** modal in the `...` menu sending HTML-escaped emails via **Resend** with rate limiting, honeypot protection, optional diagnostics, and username metadata.

### 🎨 4 Harmonized Ambient Themes
- **Theme 1 — Afternoon (`clear`):** Warm peach-sand wall, frosted cream navbar, teak/caramel wood desk.
- **Theme 2 — Daylight (`rainy`):** Soft sky-blue wall with rain overlay & pink-noise rain loop, frosted white navbar, natural oak desk.
- **Theme 3 — Cozy Night (`magical`):** Deep navy starry wall with floating sparkles, dark translucent navy navbar, deep walnut desk — **desk lamp ON** with warm amber light cone aimed at the fox and laptop.
- **Theme 4 — Misty (`cloudy`):** Calm overcast gradient, frosted cool-mist navbar, taupe/ash wood desk.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Core Framework** | [React 19](https://react.dev/), [Vite 8](https://vite.dev/) |
| **Styling & Design** | [Tailwind CSS v4](https://tailwindcss.com/), Custom CSS Variables & SVG Tile Patterns |
| **Motion & Reordering** | [Framer Motion 12](https://www.framer.com/motion/) (`motion`, `AnimatePresence`, `Reorder`) |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Backend & Storage** | [Firebase Auth & Firestore](https://firebase.google.com/), [Cloudinary](https://cloudinary.com/) |
| **Serverless APIs** | [Vercel Functions](https://vercel.com/docs/functions), [Nodemailer](https://nodemailer.com/), [Resend](https://resend.com/), [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) |
| **Browser APIs** | Web Speech API (`SpeechRecognition`), Web Audio API (chimes, ASMR & ducking), Notification API |

---

## 📂 Project Structure

```text
Cozy-Notes/
├── api/
│   ├── delete-image.js           # RS256-verified Cloudinary image destroyer
│   ├── report.js                 # Rate-limited Resend feedback & bug-report endpoint
│   ├── send-signup-code.js       # Stateless HMAC 6-digit OTP sender (Gmail SMTP / Resend)
│   ├── verify-signup-code.js     # Timing-safe 6-digit OTP verifier
│   └── verify-turnstile.js       # Cloudflare Turnstile server verifier
├── public/
│   ├── auth-logo.png             # Login/Sign-Up left-column artwork
│   ├── favicon.svg               # SVG favicon
│   └── WebIcon.png               # Official Cozy Notes app icon & navbar logo
├── src/
│   ├── assets/
│   │   ├── Musics/               # Rainy Night, Study, and Sunset lofi MP3 tracks
│   │   └── Sounds/               # Keyboard & new-note audio clips
│   ├── components/
│   │   ├── ArchiveChest.jsx      # Desk treasure chest widget
│   │   ├── ArchiveModal.jsx      # Archive viewer / restore / delete modal
│   │   ├── AuthScreen.jsx        # Two-column login, 2-step OTP signup & forgot password
│   │   ├── BottleCompanion.jsx   # Message in a bottle interactive prop
│   │   ├── CozyDesk.jsx          # Compact centered walnut desk (props, lamp, laptop, mug)
│   │   ├── Fox.jsx               # Animated desk fox mascot with blue tie & sparks
│   │   ├── ImageLightbox.jsx     # React Portal full-res image viewer
│   │   ├── InlineDateTimePicker.jsx # Custom note-color-matched calendar & 24h time picker
│   │   ├── InteractiveFoxAvatar.jsx # Cursor/caret/cover/peek SVG fox for auth screen
│   │   ├── LegalModal.jsx        # Terms of Service & Privacy Policy Portal modal
│   │   ├── LofiRadio.jsx         # Desk radio & Web Audio duckable player
│   │   ├── MoodSelector.jsx      # Animated 4-theme mood switcher pill
│   │   ├── NewNoteButton.jsx     # Single warm-amber floating action button
│   │   ├── NewNoteModal.jsx      # Create/Edit modal (Text/Checklist, Images, Mic, Reminder)
│   │   ├── ProfileCompletionModal.jsx # Non-dismissible gate for legacy/Google accounts
│   │   ├── ProfileModal.jsx      # Rename username & password reset modal
│   │   ├── RainOverlay.jsx       # Animated rain screen overlay
│   │   ├── ReminderAlertModal.jsx# Queued React Portal reminder alert modal with Mute
│   │   ├── ReportModal.jsx       # Feedback & Bug Report Portal modal
│   │   ├── StickyNote.jsx        # Desktop canvas note & mobile reorderable card
│   │   ├── TimerModal.jsx        # Pomodoro focus timer modal
│   │   ├── TurnstileWidget.jsx   # Lazy explicit Cloudflare Turnstile wrapper
│   │   └── Whiteboard.jsx        # Zoom-sharp 2500×1500 board & scrollable mobile stack
│   ├── context/
│   │   └── AuthContext.jsx       # Firebase Auth, real-time profile & atomic signup
│   ├── hooks/
│   │   └── useFirestoreSync.js   # Guarded real-time Firestore synchronization hook
│   ├── utils/
│   │   ├── aiResponse.js         # Local mood-aware Message in a Bottle replies
│   │   ├── audio.js              # Web Audio ASMR, looping chime & Lofi ducking bridge
│   │   ├── dictationFormat.js    # VI/EN spoken punctuation & pause-aware formatter
│   │   ├── imageUpload.js        # Canvas compression, Cloudinary upload & cleanup helper
│   │   ├── lofiTracks.js         # Bundled music playlist loader
│   │   ├── reminderUtils.js      # Epoch/local time conversion, presets & labels
│   │   ├── sanitizeNoteHtml.js   # DOMParser HTML sanitizer for clean copy/cut/paste
│   │   └── usernameService.js    # Username rules, Firestore transactions & OTP API helpers
│   ├── App.jsx                   # Root app, Top Bar, Search/Filter, alarm loop & modals
│   ├── firebase.js               # Firebase SDK init & production same-origin authDomain
│   ├── index.css                 # 4-theme CSS variables, SVG wall patterns & animations
│   └── main.jsx                  # React DOM entry point
├── .env.example                  # Environment variable template (placeholders only)
├── package.json                  # Dependencies and scripts
├── vercel.json                   # COOP header & same-origin Firebase Auth proxy rewrites
└── vite.config.js                # Vite config + local /api/* dev middleware
```

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` for local development, and configure the same values in **Vercel → Project Settings → Environment Variables** for production. **Never commit `.env` or prefix server secrets with `VITE_`.**

| Variable | Scope | Purpose |
|---|---|---|
| `RESEND_API_KEY` | Server | Sends Feedback / Bug Report emails via `/api/report` (and OTP fallback) |
| `REPORT_TO_EMAIL` | Server | Destination inbox for `/api/report` |
| `REPORT_FROM_EMAIL` | Server | Sender address for Resend (defaults to `Cozy Notes <onboarding@resend.dev>`) |
| `VITE_CLOUDINARY_CLOUD_NAME` | Client | Cloudinary cloud name for unsigned image uploads |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Client | Cloudinary unsigned upload preset name |
| `CLOUDINARY_CLOUD_NAME` | Server | Cloudinary cloud name for `/api/delete-image` |
| `CLOUDINARY_API_KEY` | Server | Cloudinary API key for signed deletion |
| `CLOUDINARY_API_SECRET` | Server | Cloudinary API secret for signed deletion |
| `VITE_TURNSTILE_SITE_KEY` | Client | Cloudflare Turnstile site key rendered on Sign-Up |
| `TURNSTILE_SECRET_KEY` | Server | Cloudflare Turnstile secret key verified by `/api/verify-turnstile` & `/api/send-signup-code` |
| `GMAIL_USER` | Server | Gmail address used by `nodemailer` to send 6-digit signup OTP codes |
| `GMAIL_APP_PASSWORD` | Server | 16-character Google App Password (whitespace is stripped automatically) |
| `OTP_SIGNING_SECRET` | Server | HMAC-SHA256 signing secret for stateless OTP tokens |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18 or higher recommended)
- **npm** (or pnpm / yarn)

### 2. Clone & Install
```bash
git clone https://github.com/drago1000k/Cozy-Notes.git
cd Cozy-Notes
npm install
```

### 3. Configure Environment & Run Locally
```bash
cp .env.example .env
# Fill in any optional Cloudinary / Turnstile / Gmail / Resend keys you need
npm run dev
```
Open `http://localhost:5173` in your browser. Vite's built-in `localApiMiddleware` automatically routes `/api/report`, `/api/delete-image`, `/api/verify-turnstile`, `/api/send-signup-code`, and `/api/verify-signup-code` locally during `npm run dev`.

> [!TIP]
> Firebase credentials include a built-in fallback in `src/firebase.js`. For your own deployment, provide your Firebase config via `VITE_FIREBASE_*` env vars, enable **Email/Password** and **Google** providers in Firebase Console, and add your production domain under **Authorized domains** (and `https://<your-domain>/__/auth/handler` in Google Cloud OAuth redirect URIs).

### 4. Lint & Production Build
```bash
npm run lint
npm run build
npm run preview
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| <kbd>N</kbd> | Open New Note modal (when not typing in an input) |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> | Save note or checklist |
| <kbd>Ctrl</kbd> + <kbd>V</kbd> / <kbd>⌘</kbd> + <kbd>V</kbd> | Paste clean rich text or attach clipboard image |
| <kbd>Enter</kbd> *(inside checklist row)* | Insert and focus a new item below |
| <kbd>Backspace</kbd> *(empty checklist row)* | Remove row and focus previous item |
| <kbd>←</kbd> / <kbd>→</kbd> *(in Lightbox)* | Navigate attached images |
| <kbd>Esc</kbd> | Close inline reminder picker first, or close modal / Lightbox |

---

## 🤝 Contributing

1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`).
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the Branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## 📜 License

Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for more information.

---

<div align="center">
  <sub>Crafted with 💖 and a cup of warm coffee. If you enjoy Cozy Notes, consider giving this repo a ⭐!</sub>
</div>
