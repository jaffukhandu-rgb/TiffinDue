import { z } from "zod";
import { accountTotals, dailyTotals, orderTotal, unitPrice } from "./billing";
import { meals, records } from "./models";
import { demoPhone } from "./phone";
import { generationKey } from "./scheduling";

export const workspaceSchema = records.superRefine((w, ctx) => {
  const error = (message: string) => ctx.addIssue({ code: "custom", message });
  const ids = new Set<string>();
  const customers = new Map(w.customers.map((c) => [c.id, c]));
  const schedules = new Map(w.schedules.map((s) => [s.id, s]));
  const payments = new Map(w.payments.map((p) => [p.id, p]));
  const slots = new Set<string>();
  const keys = new Set<string>();
  const reversed = new Set<string>();

  for (const row of [...w.customers, ...w.orders, ...w.schedules, ...w.payments]) {
    if (ids.has(row.id)) error(`Duplicate ID: ${row.id}`);
    ids.add(row.id);
    if ("customerId" in row && !customers.has(row.customerId)) error(`Unknown customer for ${row.id}`);
    if ("updatedAt" in row && row.updatedAt < row.createdAt) error(`Invalid update time for ${row.id}`);
  }
  for (const c of w.customers) {
    if (demoPhone.test(c.phone) && !c.id.startsWith("demo-")) error("Placeholder phone requires demo customer");
  }
  for (const s of w.schedules) {
    if (s.status !== "active") continue;
    for (const day of s.weekdays) {
      for (const meal of meals) {
        if (!s[meal]) continue;
        const key = `${s.customerId}:${day}:${meal}`;
        if (slots.has(key)) error(`Conflicting active schedules for ${key}`);
        slots.add(key);
      }
    }
  }
  for (const o of w.orders) {
    if (o.source === "manual") {
      if (o.scheduleId || o.generationKey) error("Manual order cannot have a schedule");
      continue;
    }
    if (!o.scheduleId || schedules.get(o.scheduleId)?.customerId !== o.customerId) {
      error(`Invalid schedule reference for ${o.id}`);
    } else if (o.generationKey !== generationKey(o.scheduleId, o.date, o.meal)) {
      error(`Invalid generation key for ${o.id}`);
    }
    if (o.generationKey) {
      if (keys.has(o.generationKey)) error("Duplicate recurring generation key");
      keys.add(o.generationKey);
    }
  }
  for (const p of w.payments) {
    if (p.type !== "reversal") continue;
    const original = payments.get(p.originalPaymentId);
    if (original?.type !== "payment" || original.customerId !== p.customerId ||
        original.amountPaise !== p.amountPaise || original.method !== p.method ||
        original.date > p.date || original.createdAt > p.createdAt) {
      error(`Invalid reversal reference for ${p.id}`);
    }
    if (reversed.has(p.originalPaymentId)) error("Payment already reversed");
    reversed.add(p.originalPaymentId);
  }
  try {
    for (const order of w.orders) orderTotal(order);
    for (const s of w.schedules) {
      const customer = customers.get(s.customerId);
      if (!customer || s.status !== "active") continue;
      for (const meal of meals) {
        const item = s[meal];
        if (item) orderTotal({
          quantity: item.quantity, unitPricePaise: unitPrice(w.settings, customer, meal, item.unitPricePaise),
        });
      }
    }
    dailyTotals(w);
    accountTotals(w);
  } catch {
    error("Unsafe quantity, monetary total or ledger balance");
  }
});

export function parseWorkspace(input: unknown) {
  if (z.object({ schemaVersion: z.unknown() }).parse(input).schemaVersion !== 1) {
    throw new Error("Unsupported workspace schema version");
  }
  return workspaceSchema.parse(input);
}

export function readJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Malformed JSON. Keep the original data for recovery.");
  }
}
