# Role & Objective
Build **Carry**, a production-grade, mobile-first personal daily work logger and next-day planner web application using **React 18, TypeScript, Vite, Tailwind CSS, React Router v6 (`BrowserRouter`), and `lucide-react`**.

Carry operates as a **100% static frontend app** (deployable to Vercel or Cloudflare Pages with zero backend servers and zero proprietary databases). All user data lives in the user's own **Google Drive** inside a human-readable, 2-space pretty-printed JSON file named `carry_data.json` (cached locally in `localStorage` for 0ms loads).

Follow every constraint below strictly. Do NOT invent extra pages, do NOT stub out Google Drive API calls, and do NOT deviate from the hierarchy, streak, or 400px layout rules.

---

# 1. Anti-Hallucination & Free-Tier Execution Rules
1. **Keep File Count Compact (~13–14 files):** Do not over-engineer into 35+ tiny files. Group modals/sheets cleanly inside their page files using a single shared `BottomSheet.tsx` component so the build completes cleanly in minimal steps.
2. **Strict Mobile Viewport Discipline (360px–430px target):**
  - Wrap the entire app inside a centered mobile shell: `max-w-[430px] mx-auto w-full min-h-[100dvh] relative shadow-sm` so it fits all mobile screens natively and renders as a crisp centered mobile frame on desktop browsers.
  - **Short Labels Only:** Never write verbose button/tab labels that wrap or shrink on a 375px–400px width. Use concise labels (`By Date`, `By Track`, `Export JSON`, `Export TXT`, `Log Today`).
  - **Truncation:** Every dynamic track name or task title in lists/trees MUST use `truncate` (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`). Multi-line previews MUST use `line-clamp-1` or `line-clamp-2`. Never use horizontal-scrolling 2-column HTML `<table>` layouts that crush text on 375px phones; use flex rows or stacked 2-line cards.
  - **iOS Zoom Prevention & Touch Targets:** All `<input>`, `<textarea>`, and `<select>` elements MUST use `text-base` (`16px`) so mobile browsers never auto-zoom on focus. Interactive buttons/rows must be at least `40px` tall (`min-h-[40px]`).
3. **Local Timezone Dates ONLY (CRITICAL):**
  - NEVER use `new Date().toISOString().slice(0, 10)` (UTC causes wrong-day bugs across timezones).
  - Write and use a single utility `toLocalDateKey(d: Date = new Date()): string` returning `` `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` `` and `addDays(dateKey: string, delta: number): string` parsed safely in local time (`new Date(year, month - 1, day)`).
4. **Clean SPA Routing Config:**
  - Generate both `vercel.json` (`{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`) and `public/_redirects` (`/* /index.html 200`) so refreshing deep URLs works on Vercel and Cloudflare Pages.
5. **Scroll-Snap Scope & Portal Modals:**
  - Full-viewport vertical snap scrolling (`h-[100dvh] overflow-y-auto snap-y snap-mandatory scroll-smooth` with children using `h-[100dvh] w-full snap-start snap-always flex flex-col overflow-hidden`) applies **ONLY** to **Page I (Landing Page)** and **Page II (Main Page)**.
  - **Page III, Page IV, and Page V** MUST use standard smooth vertical page scrolling (`min-h-[100dvh] overflow-y-auto`), NEVER snap scrolling.
  - Render `BottomSheet.tsx` via React `createPortal(..., document.body)` anchored to `max-w-[430px] mx-auto` so scrolling inside an open Bottom Sheet on mobile touchscreens never fights the background `snap-y` container.
  - NEVER use an `<iframe>` anywhere. Use the reusable `BottomSheet` drawer for overflowing lists and item inspectors.

---

# 2. Dual Visual Theme System (Dark Craft + Warm Light Editorial)
Implement a theme provider (`ThemeContext`) using Tailwind `dark` class on `<html>`:
- **Default Theme:** On initial visit (when no `localStorage.getItem('carry_theme')` exists), detect OS preference via `window.matchMedia('(prefers-color-scheme: dark)').matches`. Persist manual toggles in `localStorage.setItem('carry_theme', 'light' | 'dark')`.
- **Dark Mode ("Craft UI" — Linear / Raycast vibe):**
  - Background: `#0B0C0E`, Elevated Card/Sheet: `#13151A`, Subtle Hover: `#1C1F26`, Hairline Border: `rgba(255,255,255,0.09)` (`border-zinc-800`), Primary Text: `#F3F4F6`, Muted Text: `#8A8F98`, Primary Accent: `#5E6AD2` (crisp indigo) or high-contrast `#F3F4F6` button with `#0B0C0E` text.
- **Light Mode ("Warm Editorial" — Notion / Reflect vibe):**
  - Background: `#FAF9F6` (warm paper), Elevated Card/Sheet: `#FFFFFF`, Subtle Hover: `#F1EFEA`, Hairline Border: `#E6E4DD`, Primary Text: `#191918`, Muted Text: `#6B6A65`, Primary Accent: `#191918` (ink button with `#FAF9F6` text).
- **Semantic Status Colors (both themes):**
  - Logged / Active / Success: Emerald (`text-emerald-600 dark:text-emerald-400`, `bg-emerald-500/15`)
  - Missed / Danger: Rose/Red (`text-rose-600 dark:text-rose-400`, `bg-rose-500/15`)
  - Holiday: Amber (`text-amber-600 dark:text-amber-400`, `bg-amber-500/15`)
- **Where Theme Switches:** Inside the top-left User Initials (`MG`) menu on logged-in screens (plus a subtle icon on the Landing Page header).

---

# 3. Google OAuth + Google Drive REST v3 Architecture
Include `<script src="https://accounts.google.com/gsi/client" async defer></script>` in `index.html`.
Put configuration constants in `src/config.ts`:
- `GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''`
- `FEEDBACK_FORM_URL = import.meta.env.VITE_FEEDBACK_FORM_URL || 'https://forms.gle/replace-with-your-form'`

### Auth & Sync Requirements (`src/services/driveService.ts`)
1. **Real Google Identity Services (GIS) OAuth2:**
  - Use `google.accounts.oauth2.initTokenClient` with scopes:
    `https://www.googleapis.com/auth/drive.file openid profile email`
  - After receiving `access_token`:
    - Fetch `https://www.googleapis.com/oauth2/v3/userinfo` to obtain `name` and `email`. Compute 2-letter uppercase initials (e.g. `"Mayank Gupta"` -> `"MG"`, `"Mayank"` -> `"MA"`).
    - Search Drive via `GET https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent("name='carry_data.json' and trashed=false")}&fields=files(id,name,modifiedTime)`.
    - **If found:** Download JSON via `GET https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`. Update `meta.lastLoginAt = new Date().toISOString()`, save to `localStorage`, and upload back.
    - **If not found:** Create `carry_data.json` via multipart `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart` with metadata `{ name: 'carry_data.json', mimeType: 'application/json' }` and 2-space indented JSON body (`JSON.stringify(initialData, null, 2)`).
2. **Local-First Mutations + Debounced Drive Save:**
  - Every state change updates React state and `localStorage` (`carry_data_cache`) synchronously so UI interactions take 0ms.
  - Debounce (`800ms`) a `PATCH https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media` uploading `JSON.stringify(updatedData, null, 2)`.
  - Track sync status (`'synced' | 'syncing' | 'token_expired' | 'local_demo'`). If a Drive API call returns `401` (token expired after 1 hour), set status to `'token_expired'` and display a subtle compact pill `"Reconnect Drive"` in the header that calls `tokenClient.requestAccessToken({ prompt: '' })` and flushes the latest local state to Drive.
3. **Graceful Local Demo Mode (ONLY when `GOOGLE_CLIENT_ID` is empty):**
  - If `GOOGLE_CLIENT_ID` is not set yet, clicking `Log in` / `Sign up` on the Landing Page should still work in **Local Preview Mode** (persisted in `localStorage` with default user `"Demo Builder"` / `"DB"` and a dismissible notice explaining how to set `VITE_GOOGLE_CLIENT_ID` for Google Drive sync) so the app can be tested immediately in preview without crashing. Do NOT mock or skip writing the real Google Drive REST v3 implementation.

---

# 4. Data Schema (`carry_data.json`)
Store data in a flat ID-indexed dictionary for bug-free updates while keeping `taskPath` strings inside `plans` and `logs` so the raw JSON file remains 100% human-readable if opened directly in Google Drive:

```ts
export type NodeType = 'track' | 'task';
export type NodeStatus = 'open' | 'closed';

export interface TreeNode {
  id: string;
  type: NodeType;
  name: string;
  parentId: string | null; // null for root tracks (depth 1)
  depth: 1 | 2 | 3 | 4;    // Tracks: 1..3 | Tasks: 2..4 (always child of a track)
  status: NodeStatus;
  createdAt: string;
}

export interface PlanEntry {
  id: string;
  taskId: string;
  taskPath: string; // Human-readable snapshot e.g. "Checkout > UI > Fix Safari button"
  note: string;
  createdAt: string;
}

export interface LogEntry {
  id: string;
  taskId: string;
  fromPlanId?: string; // Linked if logged by tapping a planned item
  taskPath: string;
  note: string;
  createdAt: string;
}

export interface DayRecord {
  date: string; // "YYYY-MM-DD" in local timezone
  isHoliday: boolean;
  plans: PlanEntry[];
  logs: LogEntry[];
}

export interface CarryDatabase {
  schemaVersion: 1;
  meta: {
    appName: 'Carry';
    userName: string;
    userEmail: string;
    userInitials: string;
    createdAt: string;
    lastLoginAt: string;
    updatedAt: string;
  };
  nodes: Record<string, TreeNode>;
  days: Record<string, DayRecord>;
}
```

### Strict Hierarchy & Mutation Invariants (Enforce in State Store)
- **Max Hierarchy Depth is 4:** `Track (depth 1) -> Child Track (depth 2) -> Child Track (depth 3) -> Task (depth 4)`. Tasks can also sit at depth 2 (under depth-1 track) or depth 3 (under depth-2 track), provided their parent track has NO child tracks.
- **Mutual Exclusion Rule on Tracks:** A track cannot have both child tracks AND tasks.
  - Track at `depth 1` or `depth 2` with `0` children -> Can add **Child Track** OR **Task**.
  - Track at `depth 1` or `depth 2` with existing child tracks -> Can ONLY add **Child Track**.
  - Track at `depth 3` with `0` children -> Can ONLY add **Task** (cannot add depth-4 track).
  - Any Track (`depth 1, 2, or 3`) with existing tasks -> Can ONLY add **Task**.
  - Any `Task` node -> Leaf node; cannot add children.
- **Renaming a Node:** Updates `node.name` AND refreshes `taskPath` strings across `days` for affected tasks so exports and JSON stay accurate.
- **Closing / Reopening a Node:**
  - Closing a Track sets `status = 'closed'` on itself AND recursively sets `status = 'closed'` on all descendant sub-tracks and tasks.
  - Closed tasks NEVER appear in task-picker dropdowns when adding logs or plans (existing historical logs remain intact).
  - Reopening a node sets `status = 'open'` on itself, reopens its direct ancestor chain if closed so it isn't orphaned, and if reopening a track, reopens its descendant nodes as well.
- **Deleting a Node:** Permanently deletes the node, all descendant sub-tracks/tasks, and removes all `plans` and `logs` referencing any of those deleted `taskId`s across all `days`.

### Exact Streak Calculation Algorithm
- Every calendar day counts—**including Saturdays and Sundays** (weekends break streaks unless manually marked as Holiday!).
- For any date key `d`:
  - `isHoliday = Boolean(days[d]?.isHoliday)`
  - `isLogged = !isHoliday && (days[d]?.logs?.length ?? 0) > 0`
  - `isMissed = !isHoliday && !isLogged`
- **Current Streak (excluding holidays):**
  - Start checking at `today`. If `today` is `isLogged`, count `1` and step backward day-by-day from `yesterday`. If `today` is `isHoliday` or not yet logged (`isMissed`), start stepping backward from `yesterday` with count `0` (so an active streak from yesterday is still displayed during today's workday before tonight's log!).
  - While stepping backward day-by-day (stop if stepping earlier than the earliest date in `days` minus 1 day, or after 3650 days safety cap):
    - If `isLogged`: `streak += 1`, continue to previous day.
    - If `isHoliday`: `streak += 0` (bridges streak without breaking!), continue to previous day.
    - If `isMissed`: STOP loop immediately.
- **Longest Streak:**
  - Find `firstActiveDate` (earliest `YYYY-MM-DD` key in `days` that has `isLogged || isHoliday`). If none, return `0`.
  - Iterate chronologically day-by-day from `firstActiveDate` to `today`:
    - If `isLogged`: `running += 1`, `longest = Math.max(longest, running)`.
    - Else if `isHoliday`: keep `running` unchanged.
    - Else (`isMissed`): if `d !== today`, reset `running = 0`.

---

# 5. Shared Common Footer Component (`CommonFooter.tsx`)
Used as the final full-screen slide on Page I and Page II, and as a clean bottom block on Pages III, IV, and V:
1. **Suggestions Link:** Clean link button `"Have an idea? Drop a suggestion →"` opening `FEEDBACK_FORM_URL` in a new tab.
2. **Spread the Word Card:** Heading `"Spread the word"` with two compact side-by-side buttons (`grid-cols-2 gap-2.5`):
  - **`WhatsApp`**: Opens `https://wa.me/?text=${encodeURIComponent(inviteText)}` pre-filled with:
    `"Stopped losing 30 mins every morning figuring out where I left off. Using Carry — a minimalist daily work log + next-day planner that saves straight to your own Google Drive: " + window.location.origin`
  - **`Copy Link`**: Copies that invite message + URL to clipboard and changes button label to `"Copied ✓"` for 2 seconds.
3. **Innovative Footer Signature:** `"Built for builders who hate starting cold. Zero trackers — your Drive, your thread."`

---

# 6. Detailed Specification of All 5 Pages

## Page I: Landing Page (`/` — Redirects to `/app` when authenticated)
Full-window vertical scroll-snap container (`100dvh` per slide, 5 slides total):
- **Slide 1 (Hero):**
  - Subtle top bar with `Carry` mark and a small theme toggle icon.
  - Center focus: Large editorial/craft `Carry` title, sub-headline: *"Carry the thread from today to tomorrow. Advanced daily work log and next-day planner."*
  - Two prominent buttons side-by-side or stacked cleanly: **`Log in`** and **`Sign up`** (both trigger Google Drive OAuth login).
  - Subtle bottom `"Swipe to explore ↓"` indicator.
- **Slide 2 (Purpose — 3 crisp 1-line pillars):**
  - Section eyebrow `"WHY CARRY"`. Render 3 high-contrast cards, strictly 1 punchy line per point:
    1. **Kill the 9 AM cold start** — Set tomorrow's exact starting point tonight instead of burning 30 minutes re-orienting.
    2. **End performance-review amnesia** — Log daily wins and unplanned fixes before they vanish from memory.
    3. **See how you actually work** — Spot deep-work streaks and patterns across every project track.
- **Slide 3 (AI-Ready Career Ledger):**
  - Eyebrow `"BUILT FOR AI"`. Headline: *"Turn daily logs into instant self-reviews."*
  - Explain clearly how 1-tap JSON & TXT exports plug straight into Gemini, Claude, or ChatGPT to generate quarterly performance reports, resume bullets, 1:1 updates, and personal work-pattern audits. Show a compact visual diagram card (`carry_export.json` -> `Your AI` -> `Resume / Q4 Review / Insights`).
- **Slide 4 (Privacy & Ownership):**
  - Eyebrow `"YOUR DATA, YOUR DRIVE"`. Headline: *"Zero lock-in. Stored on your Google Drive."*
  - Explain that Carry writes a clean, human-readable JSON file directly to your own Google Drive—never to our servers. Even offline or years from now, your work history remains understandable and yours.
- **Slide 5 (Footer Slide):**
  - Renders a top `"Ready to start warm tomorrow?"` + `Continue with Google` CTA button above the `<CommonFooter/>`.

---

## Page II: Main Page (`/app` — Authenticated Home)
### Fixed Top Header (`h-14`, `fixed top-0 max-w-[430px] w-full z-30 backdrop-blur`)
- **Left Side:** Circular User Initials button (e.g., `MG`). Tapping toggles a clean dropdown menu anchored to the left containing:
  1. `Theme: Dark / Light` switch row
  2. `See History` (navigates to `/history`)
  3. `Log Out` (clears session & navigates to `/`)
- **Right Side:** Sync indicator dot (plus `"Reconnect Drive"` pill if `syncStatus === 'token_expired'`) + **5-Second Brand-to-Streak Morph**:
  - For the first **5 seconds** after mounting Page II, display the `Carry` wordmark.
  - After 5 seconds:
    - **If `currentStreak > 0`**: Smoothly animate/cross-fade `Carry` out and show `🔥 {currentStreak}` (e.g., `🔥 14`). Tapping `🔥 14` scrolls smoothly to Slide 3 (Streak Calendar).
    - **If `currentStreak === 0`**: Keep showing `Carry` (NEVER display `🔥 0`).

### 4 Full-Screen Snap Slides (`100dvh` each, padded `pt-16 pb-6 px-4`)
- **Slide 1 — `Planned Today` / `Planned Tomorrow`:**
  - Determine target date dynamically in user's local timezone:
    - Let `todayDone = (days[today]?.logs?.length ?? 0) > 0 || Boolean(days[today]?.isHoliday)`.
    - If `todayDone` is `true` -> Show **`Planned Tomorrow`** (`tomorrow`, formatted e.g. `14 Dec (Mon)`).
    - If `todayDone` is `false` -> Show **`Planned Today`** (`today`, formatted e.g. `13 Dec (Sun)`).
  - Render a clean list card showing **at most 5 planned items** (`plans.slice(0, 5)`).
    - Each row: Line 1 shows bold truncated Task Name (`truncate`) + muted root track badge; Line 2 shows planned note (`line-clamp-1`).
    - Tapping any row opens a **Bottom Sheet** displaying its full `Track -> ... -> Task` ancestry and full unclipped plan note.
    - **Overflow Protection:** If `plans.length > 5`, render a compact button at the bottom of the card: `View all (${plans.length})` which opens a **Bottom Sheet** with the complete scrollable list of planned items—ensuring Slide 1 NEVER overflows `100dvh` or interferes with vertical snap scrolling!
    - If `plans.length === 0`, show a calm empty state card with a quick link button (`Plan Now →` opening `/log/${today}`).
- **Slide 2 — Logging & Workspace Actions:**
  - Top/Center Hero Action Box:
    - Primary full-width button: **`Log Today`** (if today has 0 logs and is not a holiday) OR **`Modify Today's Log`** (if today already has logs or is marked holiday) -> navigates to `/log/${today}`.
    - Subtle smaller secondary button directly below: **`Backfill a Past Day`** -> opens a compact Date Picker Bottom Sheet/Modal (`max={yesterday}`). Selecting a date navigates immediately to `/log/${selectedDate}`.
  - Bottom Navigation Group (2 crisp full-width action cards stacked cleanly at bottom of Slide 2):
    - **`Manage Tracks & Tasks`** -> navigates to `/tracks`
    - **`History & Export`** -> navigates to `/history`
- **Slide 3 — `Streak` & Interactive Monthly Calendar:**
  - Month navigation header: `‹` **`Dec 2026`** `›` (defaults to current local month).
  - 7-column weekday header row starting Monday: `M`, `T`, `W`, `T`, `F`, `S`, `S`.
  - Calendar day cells (tapping **any** date cell navigates to `/log/${dateKey}`):
    - **Logged (`isLogged`):** Crisp green tick badge / emerald highlight (`✓`).
    - **Holiday (`isHoliday`):** Distinct amber `H` badge (`H`).
    - **Not Logged (for dates `<= today` that are neither logged nor holiday):** Render the date number in crisp semantic **red** (`text-rose-600 dark:text-rose-400 font-medium`).
    - **Future dates (`> today`):** Muted text (`opacity-50`), with a tiny subtle dot underneath if plans exist for that future date.
  - Bottom Stats Strip on Slide 3: Two compact stat tiles side-by-side:
    - **Current Streak:** `🔥 {currentStreak} days` (excluding holidays)
    - **Longest Streak:** `{longestStreak} days`
- **Slide 4 — Common Footer Slide:**
  - Full-height snap slide centering `<CommonFooter/>`.

---

## Page III: Add/Modify Log & Plan Next (`/log/:date` — Normal Vertical Scroll, NO Snap)
Let `date` be the route param (`YYYY-MM-DD`, defaulting to `today` if invalid) and `nextDate = addDays(date, 1)`.
Format date title with 3-letter day in brackets: e.g., **`Logs of 13 Dec (Sun)`**.

1. **Top Bar & Holiday Switch:**
  - Sticky top bar: `← Home` button (`/app`) + Title `Logs of 13 Dec (Sun)`.
  - Compact card/bar right below header: **`Mark day as Holiday 🏖️`** toggle switch (`days[date]?.isHoliday`).
  - When `isHoliday` is toggled **ON**: hide/collapse the `From Plans` and `Logged Entries` sections for `date` behind a calm amber notice (`"Marked as Holiday — your streak is protected. You can still plan tomorrow below."`). Keep the **Plan for Next Day** section below fully active!
2. **Section 1: `From Plans` (Items in `days[date].plans`):**
  - Lists planned items for `date` in a compact mobile stack (`Task Name` + `Planned Note`, plus a small `Logged ✓` pill if a log with `fromPlanId === plan.id` already exists).
  - **On tapping a planned item -> Opens Bottom Sheet / Modal:**
    - Full ancestry breadcrumb: `Track → Child Track → Task`
    - Read-only box displaying the `Planned Note`
    - Editable `<textarea>` labeled `Actual Log` with placeholder: **`"Leave empty if same as planned note"`** (pre-filled if already logged via `fromPlanId`)
    - Two buttons: **`Cancel`** and **`Save`**.
    - On `Save`: if textarea is empty/whitespace, save the `plan.note` text as the `LogEntry.note`! Otherwise save the typed text. (Update existing `LogEntry` if `fromPlanId` already exists, else push new `LogEntry` to `days[date].logs`).
  - *Note:* Unlogged planned items simply remain in `days[date].plans` as historical record; do NOT auto-roll them to future dates.
3. **Section 2: `Logged` + `+ Add New Log` (for `date`):**
  - Lists all saved entries in `days[date].logs`. Tapping an existing log opens a sheet allowing the user to edit its note or delete that log entry.
  - Button: **`+ Add New Log`** -> Opens Bottom Sheet / Modal:
    - Searchable/scrollable Task Selector listing **ONLY active (`status === 'open'`) tasks** (`type === 'task'`), showing Task Name + muted parent ancestry so tasks are unambiguous.
    - Secondary button directly below selector: **`+ New Track / Task`** -> navigates to `/tracks?returnTo=/log/${date}`.
    - `<textarea>` for work log note.
    - Buttons: **`Cancel`** and **`Save`**.
4. **Section 3: `Plan Next Day` (for `nextDate`, titled e.g. `Plan for 14 Dec (Mon)`):**
  - Lists items currently in `days[nextDate].plans` (tapping any planned item opens an edit/delete sheet).
  - Button: **`+ Add Plan for Next Day`** -> Opens Bottom Sheet / Modal:
    - Task Selector listing **ONLY active (`status === 'open'`) tasks** + secondary button **`+ New Track / Task`** (`/tracks?returnTo=/log/${date}`).
    - `<textarea>` for what is planned / where to start next day.
    - Buttons: **`Cancel`** and **`Save`** (saves to `days[nextDate].plans`).
5. **Bottom:** `<CommonFooter/>`.

---

## Page IV: See History & Export (`/history` — Normal Vertical Scroll)
1. **Top Bar:** `← Home` (`/app`) + Title **`History & Export`**.
2. **Filter 1 — Unified Hierarchical Track & Task Checklist:**
  - Top row with **`Select All`** checkbox (checked by default on mount!).
  - Render tracks, child tracks, and tasks together in a single scrollable container (`max-h-64 overflow-y-auto`) with clear indentation (`12px` per depth level), folder/track vs task visual cues, and truncated single-line names.
  - **Cascade Selection Logic:**
    - Checking/unchecking any Track checks/unchecks all descendant sub-tracks and tasks beneath it.
    - Users can independently select 1 specific task inside Track A and an entire separate Track B. Show a visual indeterminate/partial indicator on parent tracks when only a subset of their tasks are selected.
3. **Filter 2 — Date Range (`From` & `To`):**
  - `grid-cols-2 gap-2` native date pickers.
  - Default `From`: earliest date key in `days` (or `today` if `days` is empty).
  - Default `To`: `today`.
4. **Filter 3 — Format / Grouping Order:**
  - Clean 2-option radio/segmented selector:
    - **`By Date`** — sublabel: `Day → Track → Task → Log`
    - **`By Track`** — sublabel: `Track → Task → Day → Log`
5. **Actions (`Fetch History` & `Export`):**
  - Two side-by-side buttons: **`Fetch History`** and **`Export`**.
  - Tapping **`Fetch History`** computes matching logs (filtered by selected `taskId`s and `From <= date <= To`) and renders a clean, mobile-optimized structured view right below in the chosen grouping (`By Date` or `By Track`). Show empty state if 0 logs match.
  - Tapping **`Export`** toggles open 2 export buttons right beneath it:
    - **`Export JSON`** — helper caption: *"Structured for LLMs (Gemini, Claude, ChatGPT)"* -> triggers download of `carry_history_YYYY-MM-DD.json` structured according to the selected grouping (`By Date` or `By Track`).
    - **`Export TXT`** — helper caption: *"Clean & human-readable"* -> triggers download of `carry_history_YYYY-MM-DD.txt` neatly indented according to the selected grouping.
6. **Bottom:** `<CommonFooter/>`.

---

## Page V: View / Modify Tracks & Tasks (`/tracks` — Normal Vertical Scroll)
1. **Top Bar:**
  - If URL query `?returnTo=...` is present, show prominent **`← Back to Log`** button navigating back to `returnTo`; otherwise show **`← Home`** (`/app`). Title: **`Tracks & Tasks`**.
2. **Active Filter:**
  - Top checkbox bar: **`Show active only`** (when ticked, hide any track or task with `status === 'closed'`).
3. **4-Level Tree View (Optimized for 375px–400px screens):**
  - Render the tree recursively up to depth 4 (`Track L1 -> Child Track L2 -> Child Track L3 -> Task L4`).
  - Use `12px` (`pl-3`) left offset per level + crisp subtle tree connector lines (`└` / left border guide) so even Depth 4 items retain ample width.
  - Style each node as a clean interactive pill/row showing: Track vs Task icon, single-line name with `truncate` (`...`), and a muted `Closed` badge when `status === 'closed'`.
4. **On Tapping Any Node -> Opens Node Action Bottom Sheet / Modal:**
  - Full ancestry path + Full untruncated node name inside an input box with **`Save Name`** button.
  - **Conditional Child Creation Inputs (Follow exact mutual-exclusion rules):**
    - Show **`+ Add Child Track`** inline input/button ONLY IF `node.type === 'track' && node.depth <= 2 && nodeHasZeroTasks`.
    - Show **`+ Add Task`** inline input/button ONLY IF `node.type === 'track' && nodeHasZeroChildTracks`.
  - **Open / Close Status Section:**
    - Displays `Status: Open` or `Status: Closed` with a **`Close`** / **`Reopen`** toggle button.
    - Explicit inline note informing the user:
      - *"Closed items stop appearing in suggestions when adding logs or plans. You can reopen them anytime."*
      - (If node is a Track): *"Closing a track automatically closes all child tracks and tasks inside it."*
  - **Delete Section (with Warning Confirmation):**
    - **`Delete`** button that expands an explicit red confirmation prompt before executing:
      *"This permanently deletes this item, any child tracks/tasks inside it, and all associated historical logs. Cannot be undone."* -> **`Confirm Delete`** / **`Cancel`**.
5. **Add Root Track & Bottom Hint:**
  - Full-width dashed/secondary button below the tree: **`+ Add Track`**. Tapping immediately creates a new depth-1 root track named `"Track N"` (auto-incrementing `Track 1`, `Track 2`, etc. based on next unused number) so the user sees it added to the tree right away and can tap it to rename or add children.
  - Persistent helper hint card above the footer:
    *"Tip: Tap any track or task to rename, close, or add items inside it. Only tracks without child tracks can hold tasks (up to 3 track levels + tasks)."*
6. **Bottom:** `<CommonFooter/>`.

---

# 7. Phased Execution Protocol (CRITICAL FOR AGENT)
**DO NOT attempt to generate all 5 pages in a single turn.** Execute ONLY the phase requested by the user, run `npm run build` (`tsc && vite build`) at the end of that phase to guarantee 0 TypeScript/CSS errors, and STOP.

- **Phase 1 (Foundation, Theme, Drive Sync & Store):**
  - Project configs: `package.json`, `vite.config.ts`, `tailwind.config.js`, `index.html` (with GIS script), `vercel.json`, `public/_redirects`, `src/index.css`.
  - Core files: `src/config.ts`, `src/types.ts`, `src/utils/dateUtils.ts`, `src/context/ThemeContext.tsx`, `src/services/driveService.ts`, `src/context/CarryContext.tsx` (full state store enforcing 4-level mutual-exclusion invariants, cascade rename/close/reopen/delete, streak calculation, local-first cache + 800ms debounced Drive sync, and local demo fallback).
  - Minimal `src/App.tsx` + `src/main.tsx` with route placeholders for `/`, `/app`, `/log/:date`, `/history`, `/tracks` inside the `max-w-[430px]` mobile shell.
- **Phase 2 (Shared UI + Page I Landing + Page II Main Home):**
  - `src/components/BottomSheet.tsx` (portaled to `document.body`) and `src/components/CommonFooter.tsx`.
  - `src/pages/LandingPage.tsx` (5 vertical snap slides) and `src/pages/MainPage.tsx` (fixed header with User Initials menu, sync/reconnect indicator, 5-second `Carry` -> `🔥 streak` morph, and all 4 snap slides including interactive monthly streak calendar).
- **Phase 3 (Page III Daily Logger & Next-Day Planner + Page V Tracks & Tasks Tree):**
  - `src/pages/LogPage.tsx` (`/log/:date`) and `src/pages/TracksPage.tsx` (`/tracks` with `?returnTo=` loop and 4-level tree Bottom Sheet inspector).
- **Phase 4 (Page IV History & Export + Final QA):**
  - `src/pages/HistoryPage.tsx` (`/history` with cascade + indeterminate hierarchical tree checklist, date range, `By Date` / `By Track` views, and JSON/TXT downloads) + full mobile viewport (`390x844`) & `npm run build` verification.