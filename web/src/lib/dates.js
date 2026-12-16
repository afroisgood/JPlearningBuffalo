import { dayKey } from "./srs.js";

/** Today's date in Taiwan, matching the server's daily usage key. */
export function todayKey() {
  return dayKey();
}

export function formatDate(ts) {
  if (!ts?.toDate) return "";
  return ts.toDate().toLocaleDateString("zh-TW", { year: "numeric", month: "short", day: "numeric" });
}
