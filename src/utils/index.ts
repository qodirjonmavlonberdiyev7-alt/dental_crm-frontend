import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("uz-UZ").format(amount) + " so'm";
}

export function formatDate(date: string | Date, fmt = "dd.MM.yyyy"): string {
  if (!date) return "—";
  return format(new Date(date), fmt);
}

export function formatDateTime(date: string | Date): string {
  if (!date) return "—";
  return format(new Date(date), "dd.MM.yyyy HH:mm");
}

export function formatRelative(date: string | Date): string {
  if (!date) return "—";
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} daqiqa`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} soat ${m} daqiqa` : `${h} soat`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function getApiError(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const e = error as { response?: { data?: { message?: string | string[] } } };
    const msg = e.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(", ");
    if (msg) return msg;
  }
  return "Xatolik yuz berdi. Iltimos qayta urinib ko'ring";
}

export function startOfMonth(): string {
  const d = new Date();
  d.setDate(1);
  return format(d, "yyyy-MM-dd");
}

export function today(): string {
  return format(new Date(), "yyyy-MM-dd");
}
