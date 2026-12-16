// Bones, badges, shop items and the streak freeze (pure, no Firestore).

import { addDays, daysBetween } from "./srs.js";
import { goalOf, todayXp, xpUpdate } from "./xp.js";

export const BONES = {
  firstClear: 3, // first time a level is passed
  firstPerfect: 2, // first time a level is passed without losing a heart
  replay: 1, // passing a level again
  practice: 1, // finishing a mistake-book round
  goal: 5, // reaching the daily goal
};

export const DOUBLE_XP_MINUTES = 15;

/** Consumables. `max` is how many can be held at once. */
export const ITEMS = [
  {
    id: "streakFreeze",
    name: "連勝保護",
    icon: "snow",
    price: 20,
    max: 2,
    desc: "哪天忘了練習，會自動用掉一個，連續天數不會歸零。最多持有 2 個。",
  },
  {
    id: "heartRefill",
    name: "愛心補充",
    icon: "heart",
    price: 15,
    max: 3,
    desc: "闖關時愛心用完，可以用它補滿 3 顆繼續這關。最多持有 3 個。",
  },
  {
    id: "doubleXp",
    name: "雙倍經驗卡",
    icon: "bolt",
    price: 25,
    max: 0,
    desc: `買下立刻生效，${DOUBLE_XP_MINUTES} 分鐘內拿到的經驗值加倍。`,
  },
];

/** Outfits for 巴福柔: one hat and one accessory can be worn at a time. */
export const OUTFITS = [
  { id: "schoolCap", slot: "hat", name: "黃色小學生帽", price: 30 },
  { id: "hachimaki", slot: "hat", name: "必勝頭巾", price: 40 },
  { id: "partyHat", slot: "hat", name: "派對帽", price: 50 },
  { id: "crown", slot: "hat", name: "王冠", price: 120 },
  { id: "bowtie", slot: "acc", name: "紅色蝴蝶結", price: 30 },
  { id: "glasses", slot: "acc", name: "圓框眼鏡", price: 40 },
  { id: "sunglasses", slot: "acc", name: "墨鏡", price: 60 },
];

/**
 * Gacha-only outfits. `rarity` is 1–3 stars; GACHA_ODDS gives the chance of
 * each rarity (a star level is picked first, then an item within it).
 */
export const GACHA_OUTFITS = [
  { id: "stationCap", slot: "hat", name: "駅長帽", rarity: 3 },
  { id: "strawHat", slot: "hat", name: "麦わら帽子", rarity: 2 },
  { id: "bell", slot: "acc", name: "鈴鐺項圈", rarity: 2 },
  { id: "sakura", slot: "hat", name: "櫻花髮夾", rarity: 1 },
  { id: "leaf", slot: "hat", name: "狸貓的葉子", rarity: 1 },
  { id: "bandana", slot: "acc", name: "點點領巾", rarity: 1 },
];
export const GACHA_PRICE = 20;
/** Bones given back when a capsule holds something already owned. */
export const GACHA_REFUND = 8;
export const GACHA_ODDS = { 1: 0.6, 2: 0.3, 3: 0.1 };

/** Every outfit, from the shop and the gacha. */
export const ALL_OUTFITS = [...OUTFITS, ...GACHA_OUTFITS];

/** Picks a capsule: a rarity by GACHA_ODDS, then an item of that rarity. */
export function gachaDraw(rng = Math.random) {
  let roll = rng();
  let rarity = 1;
  for (const r of [3, 2, 1]) {
    if (roll < GACHA_ODDS[r]) {
      rarity = r;
      break;
    }
    roll -= GACHA_ODDS[r];
  }
  const pool = GACHA_OUTFITS.filter((o) => o.rarity === rarity);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/**
 * The update for one gacha pull, or an error message. A new item is added to
 * the wardrobe (and worn); a repeat gives GACHA_REFUND bones back.
 */
export function gachaUpdate(user, rng = Math.random) {
  const bones = user.bones ?? 0;
  if (bones < GACHA_PRICE) return { error: `骨頭不夠，還差 ${GACHA_PRICE - bones} 根。` };
  const item = gachaDraw(rng);
  const repeat = !!user.owned?.[item.id];
  const update = {
    bones: bones - GACHA_PRICE + (repeat ? GACHA_REFUND : 0),
    stats: { ...(user.stats ?? {}), gacha: (user.stats?.gacha ?? 0) + 1 },
  };
  if (!repeat) {
    update.owned = { ...(user.owned ?? {}), [item.id]: true };
    update.outfit = { ...(user.outfit ?? {}), [item.slot]: item.id };
  }
  return { update, item, repeat };
}

export const AVATAR_COLORS = ["#f6e5e1", "#fde9b8", "#d8efdf", "#dbe9f6", "#e9def5", "#e7e0d6"];

const stat = (u, k) => u.stats?.[k] ?? 0;

export const BADGES = [
  { id: "firstLesson", icon: "flag", tier: 1, name: "第一關", desc: "完成第一個關卡", bones: 10, test: (u) => stat(u, "lessons") >= 1 },
  { id: "perfect", icon: "crown", tier: 2, name: "完美過關", desc: "一顆愛心都沒少就過關", bones: 10, test: (u) => stat(u, "perfect") >= 1 },
  { id: "unit1", icon: "book", tier: 1, name: "單元完成", desc: "完成一整個單元的三關", bones: 15, test: (u) => stat(u, "units") >= 1 },
  { id: "unit5", icon: "book", tier: 3, name: "五個單元", desc: "完成 5 個單元", bones: 30, test: (u) => stat(u, "units") >= 5 },
  { id: "goal1", icon: "target", tier: 1, name: "達成目標", desc: "第一次達成每日目標", bones: 10, test: (u) => stat(u, "goalDays") >= 1 },
  { id: "goal7", icon: "target", tier: 2, name: "目標七次", desc: "累積 7 天達成每日目標", bones: 30, test: (u) => stat(u, "goalDays") >= 7 },
  { id: "streak3", icon: "flame", tier: 1, name: "連續 3 天", desc: "連續學習 3 天", bones: 15, test: (u) => (u.streak ?? 0) >= 3 },
  { id: "streak7", icon: "flame", tier: 2, name: "連續 7 天", desc: "連續學習 7 天", bones: 30, test: (u) => (u.streak ?? 0) >= 7 },
  { id: "streak30", icon: "flame", tier: 3, name: "連續 30 天", desc: "連續學習 30 天", bones: 100, test: (u) => (u.streak ?? 0) >= 30 },
  { id: "xp100", icon: "star", tier: 1, name: "100 XP", desc: "累積 100 經驗值", bones: 10, test: (u) => (u.xp ?? 0) >= 100 },
  { id: "xp500", icon: "star", tier: 2, name: "500 XP", desc: "累積 500 經驗值", bones: 30, test: (u) => (u.xp ?? 0) >= 500 },
  { id: "xp2000", icon: "star", tier: 3, name: "2000 XP", desc: "累積 2000 經驗值", bones: 80, test: (u) => (u.xp ?? 0) >= 2000 },
  { id: "cards100", icon: "cards", tier: 2, name: "百張單字卡", desc: "複習 100 次單字卡", bones: 20, test: (u) => stat(u, "cards") >= 100 },
  { id: "mistakes10", icon: "mistakes", tier: 2, name: "錯題剋星", desc: "從錯題本移出 10 題", bones: 20, test: (u) => stat(u, "mistakesCleared") >= 10 },
  { id: "notes5", icon: "camera", tier: 2, name: "筆記收藏家", desc: "分析完成 5 份筆記", bones: 20, test: (u, ctx) => (ctx.notesDone ?? 0) >= 5 },
  {
    id: "allStations",
    icon: "station",
    tier: 3,
    name: "全線制霸",
    desc: "至少 3 站，而且每一站都蓋到印章",
    bones: 50,
    test: (u, ctx) => (ctx.stationsTotal ?? 0) >= 3 && ctx.stationsDone === ctx.stationsTotal,
  },
];

/** Badges the user qualifies for but does not have yet. */
export function newBadges(user, ctx = {}) {
  return BADGES.filter((b) => !user.badges?.[b.id] && b.test(user, ctx));
}

export const doubleXpActive = (user, now = Date.now()) => (user?.doubleXpUntil ?? 0) > now;

/**
 * The user-document update for earning XP and bones.
 *   xp, bones: base amounts (XP is doubled while a double-XP card runs)
 *   stats:     counters to add, e.g. { lessons: 1 }
 *   studied:   false to only check badges without counting a study day
 *   ctx:       extra facts for badges, e.g. { notesDone }
 */
export function applyEarn(user, { xp = 0, bones = 0, stats = {}, studied = true, ctx = {} }, today, now = Date.now()) {
  const doubled = studied && doubleXpActive(user, now);
  const gainedXp = doubled ? xp * 2 : xp;
  const study = studied ? xpUpdate(user, gainedXp, today) : {};
  const goal = goalOf(user);
  const before = todayXp(user, today);
  const after = studied ? study.xpToday : before;
  const reachedGoal = studied && before < goal && after >= goal;

  const nextStats = { ...(user.stats ?? {}) };
  for (const [k, v] of Object.entries(stats)) nextStats[k] = (nextStats[k] ?? 0) + v;
  if (reachedGoal) nextStats.goalDays = (nextStats.goalDays ?? 0) + 1;

  let gainedBones = bones + (reachedGoal ? BONES.goal : 0);
  const earned = newBadges({ ...user, ...study, stats: nextStats }, ctx);
  const badges = { ...(user.badges ?? {}) };
  for (const b of earned) {
    badges[b.id] = today;
    gainedBones += b.bones;
  }

  return {
    update: { ...study, stats: nextStats, badges, bones: (user.bones ?? 0) + gainedBones },
    gainedXp,
    gainedBones,
    doubled,
    newBadges: earned.map(({ id, icon, tier, name, bones: b }) => ({ id, icon, tier, name, bones: b })),
    reachedGoal,
    before,
    after,
    goal,
    streak: studied ? study.streak : user.streak ?? 0,
  };
}

/** Bones for passing a level, depending on what was passed before. */
export function lessonBones(prev, perfect) {
  if (!prev?.done) return BONES.firstClear + (perfect ? BONES.firstPerfect : 0);
  if (perfect && !prev.perfect) return BONES.replay + BONES.firstPerfect;
  return BONES.replay;
}

/**
 * The update that spends streak freezes on missed days, or null when none is
 * needed or there are not enough to cover the gap.
 */
export function freezeUpdate(user, today) {
  const last = user?.lastStudyDate;
  const owned = user?.inventory?.streakFreeze ?? 0;
  if (!last || !(user.streak > 0) || owned === 0) return null;
  const missed = daysBetween(last, today) - 1;
  if (missed < 1 || missed > owned) return null;
  return {
    lastStudyDate: addDays(today, -1),
    inventory: { ...user.inventory, streakFreeze: owned - missed },
    freezeUsed: { on: today, days: missed },
  };
}

/** The update for buying a shop item, or an error message. */
export function buyUpdate(user, itemId, now = Date.now()) {
  const item = ITEMS.find((i) => i.id === itemId) ?? OUTFITS.find((o) => o.id === itemId);
  if (!item) return { error: "找不到這個商品。" };
  const bones = user.bones ?? 0;
  if (bones < item.price) return { error: `骨頭不夠，還差 ${item.price - bones} 根。` };
  const update = { bones: bones - item.price };

  if (item.slot) {
    if (user.owned?.[item.id]) return { error: "已經有這件了。" };
    update.owned = { ...(user.owned ?? {}), [item.id]: true };
    update.outfit = { ...(user.outfit ?? {}), [item.slot]: item.id };
  } else if (item.id === "doubleXp") {
    const from = Math.max(now, user.doubleXpUntil ?? 0);
    update.doubleXpUntil = from + DOUBLE_XP_MINUTES * 60 * 1000;
  } else {
    const have = user.inventory?.[item.id] ?? 0;
    if (have >= item.max) return { error: `最多只能持有 ${item.max} 個。` };
    update.inventory = { ...(user.inventory ?? {}), [item.id]: have + 1 };
  }
  return { update };
}

/** Nickname rules: 1–12 characters after trimming. */
export function cleanNickname(name) {
  const n = (name ?? "").trim().replace(/\s+/g, " ");
  return [...n].length >= 1 && [...n].length <= 12 ? n : null;
}

/** The public leaderboard entry for a user (only shared once they pick a nickname). */
export function leaderEntry(user) {
  return {
    nickname: user.nickname,
    avatarColor: user.avatarColor ?? AVATAR_COLORS[0],
    outfit: { hat: user.outfit?.hat ?? null, acc: user.outfit?.acc ?? null },
    xp: user.xp ?? 0,
    xpWeek: user.xpWeek ?? 0,
    xpWeekKey: user.xpWeekKey ?? "",
    streak: user.streak ?? 0,
    lastStudyDate: user.lastStudyDate ?? "",
  };
}
