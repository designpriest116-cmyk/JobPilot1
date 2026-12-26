import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  if (typeof value === "number") return new Date(value);
  const parsed = parseISO(String(value));
  if (isValid(parsed)) return parsed;
  const fallback = new Date(value);
  return isValid(fallback) ? fallback : null;
}

export function formatDate(value, pattern = "d MMM yyyy") {
  const date = toDate(value);
  return date ? format(date, pattern) : "—";
}

export function formatDateTime(value) {
  return formatDate(value, "d MMM yyyy, HH:mm");
}

export function toDateInput(value) {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM-dd") : "";
}

export function toDateTimeInput(value) {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
}

export function daysFromNow(value) {
  const date = toDate(value);
  if (!date) return null;
  return differenceInCalendarDays(date, new Date());
}

export function relativeDay(value) {
  const days = daysFromNow(value);
  if (days === null) return "—";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1) return `In ${days} days`;
  return `${Math.abs(days)} days ago`;
}

export function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function salaryRange(min, max, currency = "") {
  if (!min && !max) return "Salary not listed";
  const fmt = (value) => Number(value).toLocaleString("en-US");
  const prefix = currency ? `${currency} ` : "";
  if (min && max) return `${prefix}${fmt(min)} – ${fmt(max)}`;
  return `${prefix}${fmt(min || max)}`;
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function truncate(text = "", length = 180) {
  if (!text) return "";
  return text.length > length ? `${text.slice(0, length).trim()}…` : text;
}

export function monthKey(value = new Date()) {
  const date = toDate(value) || new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}