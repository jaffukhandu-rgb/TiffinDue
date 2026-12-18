import { z } from "zod";
import { businessDate, calendarDate } from "@/lib/dates";
import { customerFields, id, orderFields, paymentAmount, price, schedule, settings, text, timestamp } from "@/lib/models";
import { unitPrice } from "@/lib/billing";
import { generateOrders } from "@/lib/scheduling";
import type { Workspace } from "@/types";
import { previewBackup } from "./backup";

const scheduleFields = z.strictObject({
  weekdays: schedule.shape.weekdays,
  lunch: schedule.shape.lunch,
  dinner: schedule.shape.dinner,
  startDate: calendarDate,
});
const commandSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("createCustomer"), data: customerFields }),
  z.strictObject({ type: z.literal("editCustomer"), id, data: customerFields.omit({ openingBalancePaise: true }).partial() }),
  z.strictObject({ type: z.literal("customerStatus"), id, status: z.enum(["active", "archived"]) }),
  z.strictObject({ type: z.literal("deleteCustomer"), id, confirmed: z.literal(true) }),
  z.strictObject({
    type: z.literal("createOrder"), customerId: id, data: orderFields, unitPricePaise: price.optional(),
  }),
  z.strictObject({
    type: z.literal("editOrder"), id, data: orderFields.partial().extend({ unitPricePaise: price.optional() }),
  }),
  z.strictObject({
    type: z.literal("orderStatus"), ids: z.array(id).min(1), status: z.enum(["delivered", "cancelled"]),
  }),
  z.strictObject({ type: z.literal("createSchedule"), customerId: id, data: scheduleFields }),
  z.strictObject({ type: z.literal("editSchedule"), id, data: scheduleFields }),
  z.strictObject({ type: z.literal("scheduleStatus"), id, status: schedule.shape.status }),
  z.strictObject({ type: z.literal("generate") }),
  z.strictObject({
    type: z.literal("recordPayment"), customerId: id, amountPaise: paymentAmount,
    method: z.enum(["cash", "upi"]), date: calendarDate, reference: text.optional(), notes: z.string().optional(),
  }),
  z.strictObject({ type: z.literal("reversePayment"), id, reason: text }),
  z.strictObject({ type: z.literal("settings"), data: settings.omit({ lastBackupAt: true }).partial() }),
  z.strictObject({ type: z.literal("backupSaved"), exportedAt: timestamp }),
  z.strictObject({ type: z.literal("restore"), json: text, confirmed: z.literal(true) }),
]);

export type Command = z.input<typeof commandSchema>;

export interface WorkspaceRepository {
  initialize(): Promise<Workspace>;
  load(): Promise<Workspace>;
  execute(command: Command, expectedRevision: number): Promise<Workspace>;
  backup(expectedRevision: number): Promise<string>;
  preview(json: string): Promise<ReturnType<typeof previewBackup>>;
}

function find<T extends { id: string }>(items: T[], id: string) {
  const item = items.find((row) => row.id === id);
  if (!item) throw new Error(`Record not found: ${id}`);
  return item;
}

// The adapter supplies a private draft. Only a fully validated result may be committed.
export function applyCommand(w: Workspace, input: Command, now: Date): Workspace {
  const cmd = commandSchema.parse(input);
  const today = businessDate(now);
  const at = now.toISOString();
  const times = { createdAt: at, updatedAt: at };
  const newId = () => crypto.randomUUID();
  function active(id: string) {
    const c = find(w.customers, id);
    if (c.status !== "active") throw new Error("Restore the customer before scheduling or ordering");
    return c;
  }

  switch (cmd.type) {
    case "createCustomer":
      w.customers.push({ ...cmd.data, id: newId(), status: "active", ...times });
      break;
    case "editCustomer":
      Object.assign(find(w.customers, cmd.id), cmd.data, { updatedAt: at });
      break;
    case "customerStatus":
      Object.assign(find(w.customers, cmd.id), { status: cmd.status, updatedAt: at });
      break;
    case "deleteCustomer": {
      const customer = find(w.customers, cmd.id);
      if ([...w.orders, ...w.payments, ...w.schedules].some((row) => row.customerId === cmd.id) ||
          customer.openingBalancePaise !== 0) {
        throw new Error("Customer has financial or scheduling history. Archive instead.");
      }
      w.customers = w.customers.filter((c) => c.id !== cmd.id);
      break;
    }
    case "createOrder": {
      const customer = active(cmd.customerId);
      w.orders.push({
        ...cmd.data, id: newId(), customerId: customer.id, source: "manual", status: "pending",
        unitPricePaise: unitPrice(w.settings, customer, cmd.data.meal, cmd.unitPricePaise), ...times,
      });
      break;
    }
    case "editOrder": {
      const order = find(w.orders, cmd.id);
      if (order.status !== "pending") throw new Error("Only pending orders may be edited");
      if (order.source === "recurring" && (cmd.data.meal || cmd.data.date)) {
        throw new Error("Cannot change a recurring order's date or meal");
      }
      if (cmd.data.meal && cmd.data.meal !== order.meal && cmd.data.unitPricePaise === undefined) {
        order.unitPricePaise = unitPrice(w.settings, active(order.customerId), cmd.data.meal);
      }
      Object.assign(order, cmd.data, { updatedAt: at });
      break;
    }
    case "orderStatus":
      for (const orderId of new Set(cmd.ids)) {
        const order = find(w.orders, orderId);
        if (order.status !== "pending") throw new Error("Only pending orders can change status");
        if (cmd.status === "delivered" && order.date > today) throw new Error("Cannot deliver a future order");
        Object.assign(order, { status: cmd.status, updatedAt: at });
      }
      break;
    case "createSchedule":
      active(cmd.customerId);
      w.schedules.push({ ...cmd.data, id: newId(), customerId: cmd.customerId, status: "active", ...times });
      break;
    case "editSchedule": {
      const old = find(w.schedules, cmd.id);
      Object.assign(old, { lunch: undefined, dinner: undefined }, cmd.data, { updatedAt: at });
      break;
    }
    case "scheduleStatus":
      Object.assign(find(w.schedules, cmd.id), { status: cmd.status, updatedAt: at });
      break;
    case "generate":
      w.orders.push(...generateOrders(w, today, at));
      break;
    case "recordPayment":
      if (cmd.date > today) throw new Error("Cannot record a future payment");
      w.payments.push({ ...cmd, type: "payment", id: newId(), createdAt: at });
      break;
    case "reversePayment": {
      const original = find(w.payments, cmd.id);
      if (original.type !== "payment") throw new Error("Cannot reverse a reversal");
      w.payments.push({
        type: "reversal", id: newId(), customerId: original.customerId, method: original.method,
        amountPaise: original.amountPaise, originalPaymentId: original.id,
        date: today, reason: cmd.reason, createdAt: at,
      });
      break;
    }
    case "settings":
      Object.assign(w.settings, cmd.data);
      break;
    case "backupSaved":
      if (cmd.exportedAt > at) throw new Error("Invalid backup time");
      w.settings.lastBackupAt = cmd.exportedAt;
      break;
    case "restore":
      return previewBackup(cmd.json).workspace;
  }
  return w;
}
