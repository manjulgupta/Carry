# Carry — Agent Guide

Carry is a private daily work logger and next-day planner. Capture what you did today, set tomorrow's first step, keep a streak.

## Core rules

1. **User experience and adoption come first.** Every other rule can bend if it clearly helps UX or adoption.
2. **Free only.** No paid services. Host on Vercel (static `dist/` + one serverless function at `api/google-auth.js` for OAuth token refresh).
3. **User data stays in the user's Google Drive** as `carry_data.json` (2-space JSON). No database. No backend storage.
4. **Static frontend first.** Avoid new backend code. `api/google-auth.js` is the only exception: it stores the Google refresh token in an HttpOnly cookie so users stay signed in. Without it, the app falls back to the GIS implicit token flow.
5. **No new pages, no stubs.** Do not stub Drive calls. Do not break the hierarchy, streak, or layout rules below.

## Stack

React 18 · TypeScript · Vite 6 · Tailwind (`darkMode: 'class'`) · React Router v6 (`BrowserRouter`) · lucide-react · Google Identity Services + Drive REST v3.

Commands: `npm run dev`, `npm run build` (`tsc && vite build`), `npm run preview`.

Env lives in `env/` (`vite.config.ts` sets `envDir: './env'`). Vars: `VITE_GOOGLE_CLIENT_ID`, `VITE_FEEDBACK_FORM_URL`, plus server-only `GOOGLE_CLIENT_SECRET`.

## Routes (`src/App.tsx`, shell `max-w-[430px]`)

- `/` — LandingPage (redirects to `/app` if signed in)
- `/app` — MainPage: fixed header + 4 scroll-snap slides (Plans, Actions, Calendar/Streak, Footer). Brand text `Carry` changes to `🔥 <streak>` after 5s.
- `/log/:date` — LogPage: holiday switch, From Plans check-off, Logged entries, plan for next day.
- `/tracks` — TracksPage: tree editor.
- `/history` — HistoryPage: filter, group, export `.json`/`.txt`.
- `/privacy-policy` — PrivacyPolicyPage.
- Routes except `/` and `/privacy-policy` need auth (`ProtectedRoute`).

## Key files

- `src/context/CarryContext.tsx` — all state and mutations. `useCarry()` hook. Writes go through `commit()` or `commitDatabase()`: update state, write `localStorage` cache, mark dirty, debounce Drive upload 800ms.
- `src/services/driveService.ts` — OAuth token handling (server refresh cookie first, GIS fallback), Drive find/download/create/upload.
- `src/utils/dateUtils.ts` — local date keys `YYYY-MM-DD`, `addDays`, `calculateStreaks`.
- `src/utils/database.ts` — `normalizeDatabase` migrates v1 to v2.
- `src/components/BottomSheet.tsx` — portaled modal drawer. Use it for mobile menus.
- `src/context/ThemeContext.tsx` — light/dark, key `carry_theme`.

## Data model (`src/types.ts`)

- `CarryDatabase` (schemaVersion 2): `meta` (profile), `activeWorkspaceId`, `workspaces: Record<id, Workspace>`.
- `Workspace`: `nodes: Record<id, TreeNode>`, `days: Record<'YYYY-MM-DD', DayRecord>`.
- `TreeNode`: `type: 'track' | 'task'`, `parentId`, `depth: 1..4`, `status: 'open' | 'closed'`.
- `DayRecord`: `date`, `isHoliday`, `plans: PlanEntry[]`, `logs: LogEntry[]`.
- Plan/log entries store `taskId` and a `taskPath` snapshot (`"Track > Sub > Task"`). Renaming a node updates paths of affected entries.

`localStorage` keys: `carry_data_cache`, `carry_session` (`google` | `local_demo`), `carry_drive_file_id`, `carry_drive_token`, `carry_drive_dirty`, `carry_oauth_signal`, `carry_theme`, `carry_demo_notice_dismissed`.

## Invariants

- **Hierarchy:** root track depth 1. Tracks can nest to depth 3. Tasks are leaves at depth 1..4. A track may hold both sub-tracks and tasks. `getAllowedChildTypes` enforces depth limits. Closing a node cascades to descendants. Opening a node opens ancestors and its descendants. Delete removes the node, descendants, and related plans/logs.
- **Streak:** every day counts. A day is logged if `!isHoliday && logs.length > 0`. Holidays bridge the streak without adding to it. A missed past day breaks it. Only open tasks can get new plans/logs.
- **Home target:** if today has logs or is a holiday, show plans for tomorrow; else show plans for today.
- **Plan to log:** `savePlanLog` creates or updates one log linked by `fromPlanId`. Empty actual note reuses the plan note.
- **Date keys** are local timezone, never UTC.
- **Sync:** on focus or visibility change, download remote if not dirty or if remote differs. If local is dirty, upload first. `token_expired` shows the Reconnect Drive pill.
- **Local Preview Mode:** if `VITE_GOOGLE_CLIENT_ID` is empty, sign-in uses localStorage only (`syncStatus: 'local_demo'`).

## UI style

Warm Light Editorial (`#FAF9F6`/`#FAF8F4`) and Dark Craft (`#0B0C0E`/`#0B0D12`). Touch targets ≥ 40px. Inputs ≥ 16px font to stop iOS zoom. Use `BottomSheet` for drawers. Vercel rewrite in `vercel.json` sends all non-`/api/*` paths to `index.html`. Cloudflare fallback in `public/_redirects`.

## When changing code

- Keep all Drive logic in `driveService.ts`, state logic in `CarryContext.tsx`.
- Add new data fields with a migration in `normalizeDatabase`.
- Update README only if routes, schema, or env vars change.
- Verify with `npm run build`.
