import { shiftDate } from "@/lib/dates";
import { orderTotal, unitPrice } from "@/lib/billing";
import type { Customer, Order, Workspace } from "@/types";

const names = ["Asha", "Imran", "Neha", "Rohan", "Diya", "Karan", "Meera", "Kabir", "Isha", "Dev"];
const blocks = ["Gulmohar", "Lotus", "Peepal", "Jasmine", "Neem", "Mango", "Rose", "Banyan"];

export function demoData(today: string): Workspace {
  const startDate = shiftDate(today, -30);
  const createdAt = startDate + "T04:00:00.000Z";
  const w: Workspace = {
    schemaVersion: 1, revision: 0, customers: [], orders: [], payments: [], schedules: [],
    settings: { businessName: "Annapurna Demo Tiffins", lunchPricePaise: 8500, dinnerPricePaise: 9500 },
  };
  for (let i = 0; i < 80; i++) {
    const code = String(i + 1).padStart(3, "0");
    const customer: Customer = {
      id: "demo-" + code, name: `${names[i % 10]} (Demo ${code})`,
      phone: "DEMO-" + code, address: `Flat ${101 + i}, ${blocks[Math.floor(i / 10)]} Block, Demo Colony`,
      notes: i % 9 === 0 ? "Less spicy" : "",
      openingBalancePaise: i % 6 === 0 ? 15000 : 0,
      lunchPricePaise: i % 4 === 0 ? 7500 : undefined,
      dinnerPricePaise: i % 5 === 0 ? 9000 : undefined,
      dueDate: shiftDate(today, (i % 7) - 3),
      status: i < 75 ? "active" : "archived", createdAt, updatedAt: createdAt,
    };
    w.customers.push(customer);
    if (i < 52) {
      w.schedules.push({
        id: "plan-" + code, customerId: customer.id, weekdays: i % 3 ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6],
        lunch: { quantity: i % 7 === 0 ? 2 : 1 },
        dinner: i % 2 ? undefined : { quantity: 1, unitPricePaise: 8800 },
        status: i % 10 === 0 ? "paused" : "active", startDate, createdAt, updatedAt: createdAt,
      });
    }
    let charges = customer.openingBalancePaise;
    for (let day = 3; day >= 0; day--) {
      if (!day && (i < 52 || i >= 75)) continue;
      const date = shiftDate(today, -day);
      const at = shiftDate(date, -1) + "T18:30:00.000Z";
      const meal = (i + day) % 2 ? "lunch" : "dinner";
      const order: Order = {
        id: `manual-${code}-${day}`, customerId: customer.id, date, meal,
        quantity: i % 11 === 0 ? 2 : 1, unitPricePaise: unitPrice(w.settings, customer, meal),
        source: "manual", status: day ? "delivered" : i % 6 === 0 ? "cancelled" : i % 3 ? "pending" : "delivered",
        notes: "", createdAt: at, updatedAt: at,
      };
      w.orders.push(order);
      if (order.status === "delivered") charges += orderTotal(order);
    }
    if (i % 4 !== 0) {
      const date = i % 5 === 0 || i >= 75 ? shiftDate(today, -1) : today;
      w.payments.push({
        id: "receipt-" + code, customerId: customer.id, type: "payment",
        amountPaise: i % 4 === 1 ? 10000 : i % 4 === 2 ? charges : charges + 20000,
        method: i % 3 ? "upi" : "cash", date, createdAt: shiftDate(date, -1) + "T18:30:00.000Z",
      });
    }
  }
  return w;
}
