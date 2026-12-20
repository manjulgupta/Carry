import type { DayRecord, StreakStats, Workspace } from '../types';

export function toLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toLocalDateKey(date) === dateKey ? date : null;
}

export function isValidDateKey(dateKey: string): boolean {
  return parseLocalDateKey(dateKey) !== null;
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseLocalDateKey(dateKey);
  if (!date) throw new Error(`Invalid local date key: ${dateKey}`);
  date.setDate(date.getDate() + delta);
  return toLocalDateKey(date);
}

export function emptyDay(date: string): DayRecord {
  return { date, isHoliday: false, plans: [], logs: [] };
}

function dayState(days: Workspace['days'], date: string) {
  const day = days[date];
  const isHoliday = Boolean(day?.isHoliday);
  const isLogged = !isHoliday && (day?.logs.length ?? 0) > 0;
  return { isHoliday, isLogged, isMissed: !isHoliday && !isLogged };
}

export function calculateStreaks(database: Pick<Workspace, 'days'>, today = toLocalDateKey()): StreakStats {
  const { days } = database;
  const stateToday = dayState(days, today);
  let currentStreak = stateToday.isLogged ? 1 : 0;
  let cursor = stateToday.isLogged ? addDays(today, -1) : addDays(today, -1);
  const dateKeys = Object.keys(days).sort();
  const earliest = dateKeys.length ? addDays(dateKeys[0], -1) : addDays(today, -1);

  for (let checked = 0; checked < 3650 && cursor >= earliest; checked += 1) {
    const state = dayState(days, cursor);
    if (state.isLogged) currentStreak += 1;
    else if (state.isMissed) break;
    cursor = addDays(cursor, -1);
  }

  const activeDates = dateKeys.filter((date) => {
    const state = dayState(days, date);
    return state.isLogged || state.isHoliday;
  });
  if (!activeDates.length) return { currentStreak, longestStreak: 0 };

  let running = 0;
  let longestStreak = 0;
  for (let cursorDate = activeDates[0], checked = 0; cursorDate <= today && checked < 3650; checked += 1) {
    const state = dayState(days, cursorDate);
    if (state.isLogged) {
      running += 1;
      longestStreak = Math.max(longestStreak, running);
    } else if (state.isMissed && cursorDate !== today) {
      running = 0;
    }
    cursorDate = addDays(cursorDate, 1);
  }
  return { currentStreak, longestStreak };
}
