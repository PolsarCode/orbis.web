import type { LibraryStatus, MediaListItem, MediaType } from "./api";

export const libraryStatuses: LibraryStatus[] = [
  "current",
  "completed",
  "on_hold",
  "dropped",
  "planned",
];

export function statusLabel(status: LibraryStatus) {
  return {
    current: "Playing",
    completed: "Completed",
    on_hold: "On hold",
    dropped: "Dropped",
    planned: "Plan to play",
  }[status];
}

export function activityText(status: LibraryStatus) {
  return {
    current: ["started playing", ""],
    completed: ["completed", ""],
    on_hold: ["put", "on hold"],
    dropped: ["dropped", ""],
    planned: ["plans to play", ""],
  }[status] as [string, string];
}

export const mediaPath = (type: MediaType, sourceId: string) =>
  `/library/${type}/${sourceId}`;

export const yearLabel = (item: MediaListItem) => (item.year ? String(item.year) : "TBA");

export const searchable = (text: string) =>
  text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();

export function libraryPath(tab: "charts" | "discover", week?: string | null) {
  const params = new URLSearchParams({ tab });
  if (week) params.set("week", week);
  return `/library?${params}`;
}

export type DatePrecision = "day" | "month" | "quarter" | "year";

export type StartDate = { date: Date; precision: DatePrecision | null };

const precisions: DatePrecision[] = ["day", "month", "quarter", "year"];
const seasonNames = ["winter", "spring", "summer", "fall"] as const;

export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const utc = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

export function startDate(details: Record<string, unknown>): StartDate | null {
  const value = details.releaseDate;
  if (typeof value !== "string") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const precision = precisions.find((item) => item === details.releaseDatePrecision) ?? null;
  return { date, precision };
}

export function dateChip({ date, precision }: StartDate): { top: string; day: string | null } {
  if (precision === "day" || precision === "month") {
    return {
      top: utc(date, { month: "short" }).toUpperCase(),
      day: precision === "day" ? String(date.getUTCDate()) : null,
    };
  }
  if (precision === "quarter") return { top: `Q${Math.floor(date.getUTCMonth() / 3) + 1}`, day: null };
  return { top: String(date.getUTCFullYear()), day: null };
}

export function shortDate(start: StartDate) {
  const { top, day } = dateChip(start);
  return day ? utc(start.date, { month: "short", day: "numeric" }) : capitalize(top.toLowerCase());
}

export function releaseLabel(item: MediaListItem) {
  const start = startDate(item.details);
  if (!start?.precision) return null;
  const year = start.date.getUTCFullYear();
  if (start.precision === "day") return utc(start.date, { month: "short", day: "numeric", year: "numeric" });
  if (start.precision === "month") return utc(start.date, { month: "short", year: "numeric" });
  if (start.precision === "quarter") return `${dateChip(start).top} ${year}`;
  return String(year);
}

export function seasonId(offset: number, now = new Date()) {
  const index = Math.floor(now.getUTCMonth() / 3) + offset;
  return `${now.getUTCFullYear() + Math.floor(index / 4)}-${seasonNames[index % 4]}`;
}

export function seasonTitle(id: string) {
  const [year, name] = id.split("-");
  return `${capitalize(name)} ${year}`;
}
