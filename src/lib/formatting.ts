const indian = new Intl.NumberFormat("en-IN");
const calendar = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export function dateText(date?: string) {
  return date ? calendar.format(new Date(date)) : "No due date";
}

export function decimal(paise?: number) {
  if (paise === undefined) return "";
  if (!Number.isSafeInteger(paise)) throw new Error("Invalid amount");
  const digits = String(Math.abs(paise)).padStart(3, "0");
  return (paise < 0 ? "-" : "") + digits.slice(0, -2) + (digits.endsWith("00") ? "" : "." + digits.slice(-2));
}

export function money(paise: number) {
  const [whole, fraction] = decimal(Math.abs(paise)).split(".");
  return (paise < 0 ? "−₹" : "₹") + indian.format(Number(whole)) + (fraction ? "." + fraction : "");
}

export function toPaise(value: string, signed = false) {
  const input = value.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(input) || (!signed && input.startsWith("-"))) {
    throw new Error("Enter a valid rupee amount with up to two decimal places.");
  }
  const [whole, fraction = ""] = input.split(".");
  const result = Number(whole + fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result)) throw new Error("Amount exceeds the supported range.");
  return result;
}

export function optionalPrice(value: string) {
  return value.trim() ? toPaise(value) : undefined;
}
