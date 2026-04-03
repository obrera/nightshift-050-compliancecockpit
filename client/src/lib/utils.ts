import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "No timestamp";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(value: string | null | undefined) {
  if (!value) return "No date";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelativeTime(value: string | null | undefined) {
  if (!value) return "No time";
  const diff = new Date(value).getTime() - Date.now();
  const sign = diff < 0 ? "-" : "+";
  const absolute = Math.abs(diff);
  const days = Math.floor(absolute / 86_400_000);
  const hours = Math.floor((absolute % 86_400_000) / 3_600_000);
  return days > 0 ? `${sign}${days}d ${hours}h` : `${sign}${hours}h`;
}

export function percentWidth(value: number, max: number) {
  return `${Math.max(8, (value / Math.max(max, 1)) * 100)}%`;
}

export function formatHealthBand(score: number) {
  if (score >= 75) return "Escalated";
  if (score >= 55) return "Watch";
  if (score >= 30) return "Stable";
  return "Strong";
}

export function formatLabel(value: string) {
  return value.replaceAll("-", " ");
}

export function healthTone(score: number) {
  if (score >= 75) return "critical" as const;
  if (score >= 55) return "high" as const;
  if (score >= 30) return "medium" as const;
  return "low" as const;
}
