import type { Order, Payment, Schedule, Workspace } from "@/types";
import { LocalWorkspace } from "@/services/local-storage";

export const today = "2026-12-18"; // Friday
export const now = "2026-12-18T05:00:00.000Z";
const times = { createdAt: now, updatedAt: now };
export const order: Order = {
  id: "order", customerId: "c", date: today, meal: "lunch", quantity: 2, unitPricePaise: 7550,
  status: "delivered", source: "manual", notes: "", ...times,
};
export const payment: Payment = {
  id: "payment", type: "payment", amountPaise: 5000, customerId: "c", date: today,
  method: "upi", createdAt: now,
};
export const schedule: Schedule = {
  id: "s", customerId: "c", weekdays: [5], lunch: { quantity: 2 }, dinner: { quantity: 1, unitPricePaise: 8300 },
  status: "active", startDate: today, ...times,
};

export function fixture(): Workspace {
  return {
    schemaVersion: 1, revision: 7,
    customers: [{
      id: "c", name: "Test & Co", phone: "+12025550123", address: "Demo Colony",
      openingBalancePaise: 0, lunchPricePaise: 7700, status: "active", dueDate: today, notes: "", ...times,
    }],
    orders: [], payments: [], schedules: [],
    settings: { businessName: "A & B #1", lunchPricePaise: 8000, dinnerPricePaise: 9000 },
  };
}

export function setup(w: Workspace = fixture()) {
  const storage = {
    raw: JSON.stringify(w) as string | null,
    getItem() { return this.raw; },
    setItem(key: string, value: string) { this.raw = value; },
  };
  const repo = new LocalWorkspace(storage, () => new Date(now));
  return { repo, storage };
}
