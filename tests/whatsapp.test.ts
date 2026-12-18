import { expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";
import { orderConfirmation, paymentReminder } from "@/lib/whatsapp";
import { demoData } from "@/data/demo-data";
import { fixture, order, payment, today } from "./fixtures";

it("normalizes local Indian mobiles and international numbers and rejects invalid input", () => {
  expect(normalizePhone("0 90000-00000")).toBe("+919000000000");
  expect(normalizePhone("91 90000 00000")).toBe("+919000000000");
  expect(normalizePhone("+1 (202) 555-0123")).toBe("+12025550123");
  for (const invalid of ["+91123", "555", "+919000000000?text=x", "+910000000000"]) {
    expect(() => normalizePhone(invalid)).toThrow();
  }
});

it("previews the exact outstanding amount and encodes a single message parameter", () => {
  const w = fixture();
  w.orders.push(order);
  w.payments.push({ ...payment, amountPaise: 5001 });
  const result = paymentReminder(w, "c");
  expect(result.message).toContain("₹100.99");
  const url = new URL(result.url!);
  expect(url.origin + url.pathname).toBe("https://wa.me/12025550123");
  expect([...url.searchParams]).toEqual([["text", result.message]]);
  expect(url.hash).toBe("");
  const confirmation = orderConfirmation(w, order.id);
  for (const detail of ["Test & Co", "A & B #1", today, "lunch", "Quantity 2", "₹151.00"]) {
    expect(confirmation.message).toContain(detail);
  }
});

it("rejects reminders for settled and credited accounts", () => {
  const w = fixture();
  expect(() => paymentReminder(w, "c")).toThrow(/No outstanding/);
  w.payments.push(payment);
  expect(() => paymentReminder(w, "c")).toThrow(/No outstanding/);
});

it("keeps seeded contacts preview-only even if their phone changes", () => {
  const w = demoData(today);
  const customer = w.customers[0];
  expect(paymentReminder(w, customer.id).url).toBeNull();
  customer.phone = "+12025550123";
  const result = orderConfirmation(w, w.orders[0].id);
  expect(result.message).toContain(customer.name);
  expect(result.url).toBeNull();
});
