import type { Meal, Order, Workspace } from "@/types";
import { calendarDate } from "./dates";
import { meals } from "./models";
import { unitPrice } from "./billing";

export function generationKey(scheduleId: string, date: string, meal: Meal) {
  return `${scheduleId}_${date}_${meal}`;
}

export function generateOrders(workspace: Workspace, date: string, timestamp: string): Order[] {
  const weekday = new Date(calendarDate.parse(date)).getUTCDay();
  const customers = new Map(workspace.customers.map((customer) => [customer.id, customer]));
  const existing = new Set(workspace.orders.map((order) => order.generationKey));
  const result: Order[] = [];
  for (const schedule of workspace.schedules) {
    const customer = customers.get(schedule.customerId);
    if (customer?.status !== "active" || schedule.status !== "active" ||
        schedule.startDate > date || !schedule.weekdays.includes(weekday)) continue;
    for (const meal of meals) {
      const item = schedule[meal];
      const key = generationKey(schedule.id, date, meal);
      if (!item || existing.has(key)) continue;
      result.push({
        id: "auto_" + key, customerId: customer.id, date, meal,
        quantity: item.quantity,
        unitPricePaise: unitPrice(workspace.settings, customer, meal, item.unitPricePaise),
        source: "recurring", scheduleId: schedule.id, generationKey: key, status: "pending",
        notes: "", createdAt: timestamp, updatedAt: timestamp,
      });
      existing.add(key);
    }
  }
  return result;
}
