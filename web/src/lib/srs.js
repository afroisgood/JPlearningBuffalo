// Spaced-repetition scheduling (a simplified SM-2, like Anki).
//
// Days are Taiwan calendar days: a card due on a day can be reviewed any time
// that day. "again" keeps the card due today, so it comes back in the session.

export const RATINGS = ["again", "hard", "good", "easy"];
export const DEFAULT_EASE = 2.5;
const MIN_EASE = 1.3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" for the Taiwan calendar day containing `date`. */
export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Midnight in Taiwan at the start of the given day key. */
export function dayStart(key) {
  return new Date(`${key}T00:00:00+08:00`);
}

/** The day key `days` after `key` (Taiwan has no daylight saving time). */
export function addDays(key, days) {
  return dayKey(new Date(dayStart(key).getTime() + days * DAY_MS + DAY_MS / 2));
}

/** Days from `fromKey` to `toKey` (negative when toKey is earlier). */
export function daysBetween(fromKey, toKey) {
  return Math.round((dayStart(toKey) - dayStart(fromKey)) / DAY_MS);
}

/**
 * Returns the card fields to store after answering with `rating`.
 * `card` holds { reps, interval, ease, lapses } (missing on a new card).
 */
export function schedule(card, rating, today = dayKey()) {
  const reps = card.reps ?? 0;
  const prev = card.interval ?? 0;
  let ease = card.ease ?? DEFAULT_EASE;
  let lapses = card.lapses ?? 0;
  let interval;

  if (rating === "again") {
    return {
      reps: 0,
      interval: 0,
      ease: Math.max(MIN_EASE, ease - 0.2),
      lapses: reps > 0 ? lapses + 1 : lapses,
      state: "learning",
      due: dayStart(today),
    };
  }

  if (reps === 0) {
    interval = { hard: 1, good: 1, easy: 4 }[rating];
  } else if (reps === 1) {
    interval = { hard: 2, good: 3, easy: 5 }[rating];
  } else if (rating === "hard") {
    interval = Math.max(prev + 1, Math.round(prev * 1.2));
  } else if (rating === "good") {
    interval = Math.max(prev + 1, Math.round(prev * ease));
  } else {
    interval = Math.max(prev + 2, Math.round(prev * ease * 1.3));
  }

  if (rating === "hard") ease = Math.max(MIN_EASE, ease - 0.15);
  if (rating === "easy") ease += 0.15;

  return {
    reps: reps + 1,
    interval,
    ease: Math.round(ease * 100) / 100,
    lapses,
    state: "review",
    due: dayStart(addDays(today, interval)),
  };
}

/** Short label for the wait a rating gives, for the answer buttons. */
export function intervalLabel(card, rating, today = dayKey()) {
  const { interval } = schedule(card, rating, today);
  if (interval === 0) return "再一次";
  if (interval < 30) return `${interval} 天`;
  if (interval < 365) return `${Math.round(interval / 30)} 個月`;
  return `${Math.round((interval / 365) * 10) / 10} 年`;
}

/** Streak after studying on `today`, given the last study day and streak. */
export function nextStreak(lastStudyDate, streak, today = dayKey()) {
  if (lastStudyDate === today) return streak || 1;
  if (lastStudyDate && daysBetween(lastStudyDate, today) === 1) return (streak || 0) + 1;
  return 1;
}
