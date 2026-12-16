// Experience points, daily goal and streak rules (pure, no Firestore).

import { addDays, dayKey, nextStreak } from "./srs.js";

export const DAILY_GOALS = [10, 20, 30, 50];
export const DEFAULT_GOAL = 20;
export const HEARTS = 3;

export const XP = {
  lesson: 10, // finishing a level
  perfect: 5, // ...without losing a heart
  card: 1, // each flashcard answered
  mistake: 2, // each mistake-book question answered right
};

/** The Monday (Taiwan time) starting the week that contains `day`. */
export function weekKey(day = dayKey()) {
  const weekday = new Date(`${day}T12:00:00+08:00`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

export const goalOf = (userDoc) => userDoc?.dailyGoal ?? DEFAULT_GOAL;

/** XP earned today. */
export function todayXp(userDoc, today = dayKey()) {
  return userDoc?.xpDay === today ? userDoc.xpToday ?? 0 : 0;
}

/** The streak to show: zero once a day has been missed. */
export function currentStreak(userDoc, today = dayKey()) {
  const last = userDoc?.lastStudyDate;
  if (!last) return 0;
  return last === today || last === addDays(today, -1) ? userDoc.streak ?? 0 : 0;
}

/**
 * The user-document fields to write after earning `amount` XP today.
 * Studying at all (even 0 XP) keeps the streak going.
 */
export function xpUpdate(userDoc, amount, today = dayKey()) {
  const week = weekKey(today);
  return {
    xp: (userDoc?.xp ?? 0) + amount,
    xpDay: today,
    xpToday: todayXp(userDoc, today) + amount,
    xpWeekKey: week,
    xpWeek: (userDoc?.xpWeekKey === week ? userDoc.xpWeek ?? 0 : 0) + amount,
    lastStudyDate: today,
    streak: nextStreak(userDoc?.lastStudyDate, userDoc?.streak ?? 0, today),
  };
}
