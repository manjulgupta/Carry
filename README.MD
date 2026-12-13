# Carry

**Carry the thread from today to tomorrow.**

Carry is a static, mobile-first personal daily work logger and next-day planner built with React 18, TypeScript, Vite, Tailwind CSS, and React Router v6. It runs with zero backend servers and zero proprietary databases—storing all user data directly in your own **Google Drive** as a human-readable, 2-space formatted `carry_data.json` file (with `localStorage` caching for instant loads and a Local Preview Mode when no Google OAuth Client ID is configured).

---

## Features

- **Today → Tomorrow Continuity:** Dynamically surfaces **Planned Today** or **Planned Tomorrow** on the home screen based on whether today already has logged work or is marked as a holiday.
- **Planned-to-Actual Logging:** Log daily work directly from planned items (leaving the actual log field blank reuses the planned note), add ad-hoc logs, edit/delete entries, or backfill any past date.
- **Holiday-Aware Streak Tracking:** Every calendar day counts toward your streak (including weekends). Toggling a day as a **Holiday** protects and bridges your streak without breaking it, visualized on an interactive monthly calendar.
- **4-Level Track & Task Hierarchy:** Organize projects into up to 3 levels of Tracks plus leaf Tasks (`Track → Sub-track → Sub-track → Task`) with mutual exclusion (a track can contain either sub-tracks or tasks, not both), cascading open/close status, synced path updates on rename, and permanent cascade deletion.
- **AI-Ready History & Exports:** Filter logs using a cascading track/task checklist and local date range, view grouped **By Date** (`Day → Track → Task → Log`) or **By Track** (`Track → Task → Day → Log`), and export structured `.json` (for Gemini, Claude, ChatGPT, self-reviews, and resume bullets) or readable `.txt` files.
- **Mobile-First Ergonomics & Dual Themes:** Centered `max-w-[430px]` layout, scroll-snap slides on the landing and home views, portaled `BottomSheet` drawers, local-timezone date keys (`YYYY-MM-DD`), and **Warm Light Editorial** (`#FAF9F6`) / **Dark Craft** (`#0B0C0E`) themes synced to OS preference or toggled manually.

---

## Tech Stack

- **Framework:** React 18, TypeScript, Vite
- **Routing:** React Router v6 (`BrowserRouter`)
- **Styling & Icons:** Tailwind CSS (`darkMode: 'class'`), `lucide-react`
- **Auth & Storage:** Google Identity Services (`accounts.google.com/gsi/client`) + Google Drive REST API v3

---

## Routes & Screens

| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/` | `LandingPage` | 5-slide scroll-snap overview and Google sign-in / Local Preview entry (redirects to `/app` when signed in). |
| `/app` | `MainPage` | Fixed header (profile menu, sync indicator, 5-second `Carry` → `🔥 <streak>` morph) and 4 scroll-snap slides: Planned Today/Tomorrow, Log/Workspace actions, Streak Calendar, and Footer. |
| `/log/:date` | `LogPage` | Holiday switch, `From Plans` check-off, `Logged` entries, and `Plan for <nextDate>` planner for any `YYYY-MM-DD` date. |
| `/tracks` | `TracksPage` | 4-level track/task tree editor with `Show active only` filter, `?returnTo=` navigation, and node action `BottomSheet`. |
| `/history` | `HistoryPage` | Cascading tree filter, date range picker, `By Date` / `By Track` grouping, and `carry_history_YYYY-MM-DD.{json,txt}` exports. |

---

## Project Structure

```text
Carry/
├── env/                        # Vite envDir (gitignored .env files live here)
├── public/
│   └── _redirects              # Cloudflare Pages SPA fallback
├── src/
│   ├── components/
│   │   ├── BottomSheet.tsx     # Portaled modal drawer for mobile touch scrolling
│   │   └── CommonFooter.tsx    # Feedback link, WhatsApp share, and clipboard invite
│   ├── context/
│   │   ├── CarryContext.tsx    # State store, hierarchy rules, local cache & Drive sync
│   │   └── ThemeContext.tsx    # Light/dark theme state persisted in carry_theme
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   ├── MainPage.tsx
│   │   ├── LogPage.tsx
│   │   ├── TracksPage.tsx
│   │   └── HistoryPage.tsx
│   ├── services/
│   │   └── driveService.ts     # GIS OAuth2 token client & Google Drive REST v3 API
│   ├── utils/
│   │   └── dateUtils.ts        # Local-timezone date helpers & streak calculator
│   ├── App.tsx                 # Route definitions & max-w-[430px] mobile shell
│   ├── config.ts               # Reads VITE_GOOGLE_CLIENT_ID & VITE_FEEDBACK_FORM_URL
│   ├── index.css               # Tailwind base styles & 16px input zoom prevention
│   ├── main.tsx                # App entry point
│   └── types.ts                # CarryDatabase, TreeNode, DayRecord, StreakStats types
├── index.html                  # Loads Google Identity Services client script
├── package.json
├── tailwind.config.js
├── tsconfig.json
├── vercel.json                 # Vercel SPA rewrite to /index.html
└── vite.config.ts              # Configures envDir: './env'
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

`vite.config.ts` sets `envDir: './env'`, so place your environment file inside `env/` (for example `env/.env`, which is ignored by `.gitignore`):

```dotenv
# Optional: Google OAuth 2.0 Web Client ID for Google Drive sync.
# Leave unset to run in Local Preview Mode (localStorage-only).
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com

# Optional: URL opened by "Have an idea? Drop a suggestion →" in the footer.
VITE_FEEDBACK_FORM_URL=https://forms.gle/your-form-id
```

### 3. Run locally

```bash
npm run dev
```

### 4. Type-check and build

```bash
npm run build
```

You can inspect the production bundle locally with:

```bash
npm run preview
```

---

## Google Drive OAuth Setup

To enable real Google Drive sync instead of **Local Preview Mode**:

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable the **Google Drive API**.
3. Configure the **OAuth consent screen** and include the scopes requested by `src/services/driveService.ts`:
   - `https://www.googleapis.com/auth/drive.file`
   - `openid`
   - `profile`
   - `email`
4. Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
5. Add your local and production origins under **Authorized JavaScript origins** (e.g., `http://localhost:5173` and your deployed URL).
6. Set `VITE_GOOGLE_CLIENT_ID` in `env/.env` (locally) and in your hosting provider's environment settings (for production builds).

### How Sync Works

- **First / Subsequent Sign-In:** Queries Google Drive for `name='carry_data.json' and trashed=false`. If found, downloads the JSON file and updates `meta.lastLoginAt`. If not found, creates `carry_data.json` via multipart upload.
- **Local-First Writes:** Every change updates React state and `localStorage` (`carry_data_cache`) synchronously, then debounces (`800ms`) a `PATCH` upload to Google Drive.
- **Token Expiration:** GIS access tokens expire after ~1 hour. When a Drive request fails or no live token is present on reload, the header shows a **Reconnect Drive** pill to re-authorize and flush local changes.
- **Local Preview Fallback:** If `VITE_GOOGLE_CLIENT_ID` is empty, signing in enters Local Preview Mode (`Demo Builder` / `DB`) with data persisted in `localStorage`.

---

## Data Schema (`carry_data.json`)

Carry stores data in a flat, ID-indexed JSON document while snapshotting `taskPath` strings on every plan and log entry so the file stays readable if opened directly:

```json
{
  "schemaVersion": 1,
  "meta": {
    "appName": "Carry",
    "userName": "Alex Builder",
    "userEmail": "alex@example.com",
    "userInitials": "AB",
    "createdAt": "2026-12-13T12:00:00.000Z",
    "lastLoginAt": "2026-12-13T12:00:00.000Z",
    "updatedAt": "2026-12-13T12:00:00.000Z"
  },
  "nodes": {},
  "days": {}
}
```

- `nodes`: Dictionary of `TreeNode` entries (`type: 'track' | 'task'`, `depth: 1 | 2 | 3 | 4`, `status: 'open' | 'closed'`).
- `days`: Dictionary keyed by local date (`YYYY-MM-DD`), each containing `{ date, isHoliday, plans, logs }`.

---

## Deployment

Carry builds to a static `dist/` directory (`npm run build`) and includes SPA fallback rules for zero-config static hosting:

- **Vercel:** Configured via `vercel.json` (`/(.*)` → `/index.html`).
- **Cloudflare Pages:** Configured via `public/_redirects` (`/* /index.html 200`).

Be sure to add `VITE_GOOGLE_CLIENT_ID` (and optionally `VITE_FEEDBACK_FORM_URL`) in your deployment environment variables and authorize your production origin in Google Cloud Console.
