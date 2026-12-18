import { z } from "zod";

export const calendarDate = z.iso.date().refine((date) => !date.startsWith("0000"), "Invalid year");

const india = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function businessDate(now: Date) {
  return india.format(now);
}

export function shiftDate(date: string, days: number) {
  const value = new Date(calendarDate.parse(date));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function untilNextBusinessDay(now: Date) {
  const tomorrow = shiftDate(businessDate(now), 1);
  return Date.parse(`${tomorrow}T00:00:00+05:30`) - now.getTime();
}
