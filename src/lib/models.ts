import { z } from "zod";
import { calendarDate } from "./dates";
import { demoPhone, normalizePhone } from "./phone";

export const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/, "Invalid record ID");
export const text = z.string().trim().min(1);
export const timestamp = z.iso.datetime({ precision: 3 });
export const price = z.int().nonnegative();
export const paymentAmount = z.int().positive();
export const quantity = z.int().positive();
export const meals = ["lunch", "dinner"] as const;
export const meal = z.enum(meals);
const phone = z.string().transform((value, ctx) => {
  try {
    return normalizePhone(value);
  } catch {
    ctx.addIssue({ code: "custom", message: "Invalid phone number. Include the country code outside India." });
    return z.NEVER;
  }
});
const timestamps = { createdAt: timestamp, updatedAt: timestamp };

export const customerFields = z.strictObject({
  name: text,
  phone,
  address: text,
  notes: z.string(),
  openingBalancePaise: z.int(),
  lunchPricePaise: price.optional(),
  dinnerPricePaise: price.optional(),
  dueDate: calendarDate.optional(),
});

export const customer = customerFields.extend({
  id,
  phone: z.union([z.string().regex(demoPhone), phone]),
  status: z.enum(["active", "archived"]),
  ...timestamps,
});

export const orderFields = z.strictObject({
  date: calendarDate,
  meal,
  quantity,
  notes: z.string(),
});

export const order = orderFields.extend({
  id,
  customerId: id,
  unitPricePaise: price,
  status: z.enum(["pending", "delivered", "cancelled"]),
  source: z.enum(["manual", "recurring"]),
  scheduleId: id.optional(),
  generationKey: text.optional(),
  ...timestamps,
});

const paymentFields = z.strictObject({
  id,
  customerId: id,
  amountPaise: paymentAmount,
  method: z.enum(["cash", "upi"]),
  date: calendarDate,
  reference: text.optional(),
  notes: z.string().optional(),
  createdAt: timestamp,
});

export const payment = z.discriminatedUnion("type", [
  paymentFields.extend({ type: z.literal("payment") }),
  paymentFields.extend({ type: z.literal("reversal"), originalPaymentId: id, reason: text }),
]);

const selection = z.strictObject({ quantity, unitPricePaise: price.optional() });
export const schedule = z.strictObject({
  id: id.max(100),
  customerId: id,
  weekdays: z.array(z.int().min(0).max(6)).min(1).max(7)
    .refine((days) => new Set(days).size === days.length, "Repeated weekday"),
  lunch: selection.optional(),
  dinner: selection.optional(),
  startDate: calendarDate,
  status: z.enum(["active", "paused"]),
  ...timestamps,
}).refine((s) => s.lunch || s.dinner, "Choose lunch or dinner");

export const settings = z.strictObject({
  businessName: text,
  contact: text.optional(),
  lunchPricePaise: price,
  dinnerPricePaise: price,
  lastBackupAt: timestamp.optional(),
});

export const records = z.strictObject({
  schemaVersion: z.literal(1),
  revision: z.int().nonnegative(),
  customers: z.array(customer),
  orders: z.array(order),
  payments: z.array(payment),
  schedules: z.array(schedule),
  settings,
});
