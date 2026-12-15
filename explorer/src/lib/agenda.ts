export type CampusEvent = {
  id: string;
  title: string;
  startTime: string;
  endTime: string | null;
  locationText: string | null;
  buildingId: string | null;
  category: string | null;
  description: string | null;
  organizer: string | null;
  isCLE: boolean;
  sourceUrl?: string | null;
};
export type WindowKey = "all" | "now" | "today";
const eastern = { timeZone: "America/New_York" };
const day = new Intl.DateTimeFormat("en-US", {
  ...eastern,
  weekday: "short",
  month: "short",
  day: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", { ...eastern, hour: "numeric", minute: "2-digit" });
export const campusDay = (t: number | string) => day.format(new Date(t));
export const campusTime = (t: string) => clock.format(new Date(t));
export function schedule(start: string, end: string | null) {
  return (
    campusDay(start) +
    " · " +
    campusTime(start) +
    (end
      ? " – " + (campusDay(end) === campusDay(start) ? "" : campusDay(end) + " ") + campusTime(end)
      : "")
  );
}
export const live = (e: CampusEvent, now: number) =>
  Date.parse(e.startTime) <= now && !!e.endTime && Date.parse(e.endTime) > now;

export function filterAgenda(items: CampusEvent[], now: number, scope: WindowKey, cle: boolean) {
  return items
    .filter((e) => {
      if (cle && !e.isCLE) return false;
      if (live(e, now)) return true; // include ongoing events that started yesterday
      const starts = Date.parse(e.startTime);
      if (!(starts >= now) || starts > now + 72 * 3600000 || scope === "now") return false;
      return scope !== "today" || campusDay(starts) === campusDay(now);
    })
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime) || a.title.localeCompare(b.title));
}
