<div align="center">

  <img src="public/WebIcon.png" alt="Cozy Notes Logo" width="140" style="border-radius: 28px; box-shadow: 0 10px 30px rgba(0,0,0,0.15);" />

  # 🦊 Cozy Notes — Lofi To-Do & Productivity Board

  <p align="center">
    <strong>A peaceful, aesthetic productivity sanctuary featuring draggable pastel sticky notes, checklist notes, reminders & alarms, direct VI/EN voice dictation, ambient lofi radio, a Pomodoro laptop timer, and an interactive fox companion.</strong>
  </p>

  <p align="center">
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" /></a>
    <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS v4" /></a>
    <a href="https://www.framer.com/motion/"><img src="https://img.shields.io/badge/Framer_Motion-12-0055FF?logo=framer&logoColor=white" alt="Framer Motion 12" /></a>
    <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?logo=firebase&logoColor=black" alt="Firebase" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License" /></a>
  </p>

</div>

---

## 📖 Overview

**Cozy Notes** reimagines task management by replacing cold, clinical lists with a warm, tactile desktop experience. Set against a cozy study room with a walnut-framed paperboard, warm wooden desk, steaming paw-print mug, vintage lofi radio, and an attentive fox mascot, Cozy Notes helps you stay calm, focused, and organized — with **no external AI API keys required**.

Underneath its handcrafted aesthetic lies a modern stack powered by **React 19**, **Vite 8**, **Tailwind CSS v4**, **Framer Motion 12**, real-time **Firebase Auth & Cloud Firestore** synchronization (with hydration and data-loss safety guards), and native browser **Web Speech** & **Web Audio** APIs.

---

## ✨ Features

### 📌 Interactive Sticky Note Canvas (Desktop & Mobile)
- **Crisp Zoom-Sharp Desktop Board (`2500×1500`):** Powered by CSS `zoom` so fonts stay vector-sharp at every zoom level (`40%`–`200%`), paired with subtle thin scrollbars and a bottom-right horizontal zoom pill.
- **Silky 60fps Drag & Drop:** GPU-composited pointer-capture dragging that tracks the cursor 1:1 at any zoom level and commits final rounded coordinates once on release.
- **Double-Click / Double-Tap to Edit:** Unified tap detector prevents accidental single-click edits on both desktop and mobile.
- **8 Accessible Pastel Palettes:** Amber, Pink, Mint, Sky, Lavender, Rose, Yellow, and Cyan — each paired with a high-contrast darker accent (`≥ 4.5:1` WCAG AA) for modal toggles, buttons, and timestamps.
- **Clean Rich-Text Copy/Cut/Paste:** Built-in `DOMParser` HTML sanitizer (`sanitizeNoteHtml.js`) preserves **B / I / U** and line breaks while stripping inline `background-color`, `color`, `font-family`, `class`, and unsafe tags across pastes and legacy notes.
- **Mobile List & Drag-to-Reorder (`< 768px`):** Displays notes in a clean vertically scrollable list ordered by `mobileOrder` with a dedicated `⋮⋮` grip handle — without altering desktop `x, y` coordinates.

### ✅ Backward-Compatible Checklist Notes
- **Seamless Text ↔ Checklist Toggle:** Convert plain text lines into checklist items (stripping leading `- `, `* `, or `• `) and back into `- item` lines without losing content.
- **Keyboard Ergonomics:** Press `Enter` to add and focus a new row below; press `Backspace` on an empty row to remove it and focus the previous row.
- **Card Checkboxes & Progress Chip:** Toggle individual items directly on cards (independent of card-level Done status), with a compact `checked/total` badge and a 5-item desktop preview (`+N more`).
- **Clean Empty Titles:** Blank titles collapse automatically so there is no awkward empty space at the top of a card.

### 🎙️ Direct Browser Voice Dictation (No AI Required)
- **Native Web Speech API:** Works directly in supported browsers (`SpeechRecognition` / `webkitSpeechRecognition`) with graceful fallback when unsupported.
- **Persistent VI | EN Toggle:** Compact language pill next to the Mic button saved in `localStorage` (`cozyNotes_micLang`, defaults to `'vi-VN'`).
- **Body-Only Routing & Checklist Support:** Appends finalized phrases strictly to the note body (or creates new checklist items in Checklist mode) — never overwrites the Title.
- **Silent Spoken Punctuation & Pause Detection:** Supports Vietnamese (`"dấu phẩy"`, `"dấu chấm"`, `"dấu chấm hỏi"`, `"dấu chấm than"`, `"dấu hai chấm"`, `"xuống dòng"`, `"gạch đầu dòng"`) and English (`"comma"`, `"period"`, `"question mark"`, `"exclamation mark"`, `"colon"`, `"new line"`, `"bullet point"`), plus accurate ref-based pause auto-punctuation (`. ` / `, `) and auto-capitalization.
- **1,000-Character Body Limit** with live muted interim speech preview.

### 🔔 Reminders & Alarms
- **Custom Cozy Inline Picker:** Collapsible reminder section inside the New/Edit modal featuring a note-color-matched mini month calendar, 24h Hour/Minute selectors (no clashing native popup), and single-row quick presets (`+15m`, `+1h`, `20:00`, `Tmrw 9:00`).
- **Sticky Note Badges & Top Bar Bell:** Upcoming/overdue clock badges on cards, a desktop Top Bar bell popover (and mobile `...` menu entry) sorted chronologically with quick **Open**, **Done**, and **Clear** actions.
- **Trigger Engine & Queued Portal Alert:** Polls every 12s plus on `visibilitychange` and `window.focus` (guarded by `isLoaded`). Multiple due reminders queue cleanly inside a single React Portal modal with **Done**, **Snooze (`+5m`, `+15m`, `+1h`)**, **Open Note**, and **Dismiss** actions.
- **Soft Web Audio Chime & Background Notifications:** Plays a synthesized two-note bell chime (failing silently on autoplay blocks) and optionally fires a browser `Notification` when the tab is hidden and permission is granted.

### 🦊 Cozy Desk & Interactive Widgets
- **Fox Mascot:** Animated orange fox in a blue tie with exclamation sparks, idle blinking, typing while composing, waving on reminders, and celebrating completed tasks.
- **Mini Laptop Pomodoro Timer:** Clickable laptop on the desk with preset/custom focus intervals and live countdown display.
- **Built-in Retro Lofi Radio:** 3 channels (🌧️ *Rainy Night*, 📚 *Study*, 🌅 *Sunset*) with 30+ bundled MP3 tracks, scrubber, skip, and volume controls.
- **Message in a Bottle:** Send a message into the sea and receive a comforting mood-aware reply note after a short pause.
- **Archive Chest:** Store completed notes inside the treasure chest; restore or permanently delete them anytime.

### 🎨 4 Harmonized Ambient Themes
- **Theme 1 — Afternoon (`clear`):** Warm peach-sand wall, frosted cream navbar, teak/caramel wood desk.
- **Theme 2 — Daylight (`rainy`):** Soft sky-blue wall with rain overlay & pink-noise rain loop, frosted white navbar, natural oak desk.
- **Theme 3 — Cozy Night (`magical`):** Deep navy starry wall with floating sparkles, dark translucent navy navbar, deep walnut desk — **desk lamp ON** with warm amber light cone aimed at the fox and laptop.
- **Theme 4 — Misty (`cloudy`):** Calm overcast gradient, frosted cool-mist navbar, taupe/ash wood desk.
- All themes include smooth `300ms` transitions, an animated active Mood ring, and `≥ 4.5:1` contrast.

### ☁️ Cloud Sync & Data-Loss Protection
- **Firebase Auth:** Google Sign-In and Email/Password authentication.
- **Real-Time Firestore Sync with Safety Guards:** `useFirestoreSync.js` enforces UID-scoped hydration tracking (`isLoaded`, `hasHydratedRef`, `hydratedUidRef`), ignores `fromCache` missing-doc snapshots, initializes with `{ merge: true }`, writes outside React state updaters, and blocks empty-array `[]` overwrites unless explicitly authorized (`allowEmpty: true`).

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Core Framework** | [React 19](https://react.dev/), [Vite 8](https://vite.dev/) |
| **Styling & Design** | [Tailwind CSS v4](https://tailwindcss.com/), Custom CSS Variables & SVG Tile Patterns |
| **Motion & Reordering** | [Framer Motion 12](https://www.framer.com/motion/) (`motion`, `AnimatePresence`, `Reorder`) |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Backend & Database** | [Firebase Authentication](https://firebase.google.com/docs/auth), [Cloud Firestore](https://firebase.google.com/docs/firestore) |
| **Browser APIs** | Web Speech API (`SpeechRecognition`), Web Audio API (procedural chimes/ASMR), Notification API |

---

## 📂 Project Structure

```text
Cozy-Notes/
├── public/
│   ├── favicon.svg               # SVG favicon
│   └── WebIcon.png               # Official Cozy Notes app icon & navbar logo
├── src/
│   ├── assets/
│   │   ├── Musics/               # Rainy Night, Study, and Sunset lofi MP3 tracks
│   │   └── Sounds/               # Keyboard & new-note audio clips
│   ├── components/
│   │   ├── ArchiveChest.jsx      # Desk treasure chest widget
│   │   ├── ArchiveModal.jsx      # Archive viewer / restore / delete modal
│   │   ├── AuthScreen.jsx        # Google & Email/Password login screen
│   │   ├── BottleCompanion.jsx   # Message in a bottle interactive prop
│   │   ├── CozyDesk.jsx          # Compact centered walnut desk (props, lamp, laptop, mug)
│   │   ├── Fox.jsx               # Animated fox mascot with blue tie & sparks
│   │   ├── InlineDateTimePicker.jsx # Custom note-color-matched calendar & 24h time picker
│   │   ├── LofiRadio.jsx         # Desk radio & multi-channel audio player
│   │   ├── MoodSelector.jsx      # Animated 4-theme mood switcher pill
│   │   ├── NewNoteButton.jsx     # Single warm-amber floating action button
│   │   ├── NewNoteModal.jsx      # Create/Edit modal (Text/Checklist, Mic, Reminder, Dirty guard)
│   │   ├── RainOverlay.jsx       # Animated rain screen overlay
│   │   ├── ReminderAlertModal.jsx# Queued React Portal reminder alert modal
│   │   ├── StickyNote.jsx        # Desktop canvas note & mobile reorderable card
│   │   ├── TimerModal.jsx        # Pomodoro focus timer modal
│   │   └── Whiteboard.jsx        # Zoom-sharp 2500×1500 board & scrollable mobile stack
│   ├── context/
│   │   └── AuthContext.jsx       # Firebase Auth context (exposes authLoading)
│   ├── hooks/
│   │   └── useFirestoreSync.js   # Guarded real-time Firestore synchronization hook
│   ├── utils/
│   │   ├── aiResponse.js         # Local mood-aware Message in a Bottle replies
│   │   ├── audio.js              # Web Audio API procedural ASMR & reminder chime
│   │   ├── dictationFormat.js    # VI/EN spoken punctuation & pause-aware formatter
│   │   ├── lofiTracks.js         # Bundled music playlist loader
│   │   ├── reminderUtils.js      # Epoch/local time conversion, presets & labels
│   │   └── sanitizeNoteHtml.js   # DOMParser HTML sanitizer for clean copy/cut/paste
│   ├── App.jsx                   # Root app, Top Bar, reminder engine & modals
│   ├── firebase.js               # Firebase SDK initialization
│   ├── index.css                 # 4-theme CSS variables, SVG wall patterns & animations
│   └── main.jsx                  # React DOM entry point
├── .env.example                  # Optional env template (no AI key required)
├── package.json                  # Dependencies and scripts
└── vite.config.js                # Vite configuration
```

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

### 3. Run Locally
No API keys are required to run Cozy Notes out of the box!
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

> [!TIP]
> Firebase credentials are pre-configured in `src/firebase.js` for immediate evaluation. For your own deployment, replace the `firebaseConfig` object with your own Firebase project settings and enable **Email/Password** and **Google** sign-in providers in the Firebase Console.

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
| <kbd>Enter</kbd> *(inside checklist row)* | Insert and focus a new item below |
| <kbd>Backspace</kbd> *(empty checklist row)* | Remove row and focus previous item |
| <kbd>Esc</kbd> | Close inline reminder picker first, or close modal |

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
