// 홈 히어로 시즌 장식 스위치.
// - 끄려면 `enabled: false`.
// - 켜져 있어도 아래 기간(서울 날짜 기준, 양 끝 포함)에만 보인다. 해가 바뀌어도 그대로 재사용 가능.
export const CHRISTMAS_DECOR = {
  enabled: true,
  start: { month: 12, day: 1 },
  end: { month: 12, day: 31 },
} as const;

function seoulMonthDay(now: Date): { month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return {
    month: Number(parts.find((p) => p.type === "month")?.value),
    day: Number(parts.find((p) => p.type === "day")?.value),
  };
}

export function isChristmasDecorActive(now: Date = new Date()): boolean {
  if (!CHRISTMAS_DECOR.enabled) return false;
  const { month, day } = seoulMonthDay(now);
  const key = month * 100 + day;
  const start = CHRISTMAS_DECOR.start.month * 100 + CHRISTMAS_DECOR.start.day;
  const end = CHRISTMAS_DECOR.end.month * 100 + CHRISTMAS_DECOR.end.day;
  // start > end 이면 연말→연초로 넘어가는 기간 (예: 12/1 ~ 1/6).
  return start <= end ? key >= start && key <= end : key >= start || key <= end;
}
