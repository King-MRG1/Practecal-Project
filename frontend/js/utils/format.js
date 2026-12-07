import { CURRENCY } from "../config.js";

export function money(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-EG", { style: "currency", currency: CURRENCY, maximumFractionDigits: 2 }).format(amount);
}

export function date(value) {
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? String(value) : new Intl.DateTimeFormat("en-EG", { dateStyle: "medium" }).format(parsed);
}
