import type { BusinessSettings, Customer, Meal, Order, Payment, Workspace } from "@/types";
import { paymentAmount, price, quantity } from "./models";

function checked(value: number) {
  if (!Number.isSafeInteger(value)) throw new Error("Amount or quantity exceeds safe integer range");
  return value;
}

export function unitPrice(settings: BusinessSettings, customer: Customer, meal: Meal, override?: number) {
  const field = meal === "lunch" ? "lunchPricePaise" : "dinnerPricePaise";
  return price.parse(override ?? customer[field] ?? settings[field]);
}

export function orderTotal(order: Pick<Order, "quantity" | "unitPricePaise">) {
  return checked(quantity.parse(order.quantity) * price.parse(order.unitPricePaise));
}

function received(payment: Payment) {
  const amount = paymentAmount.parse(payment.amountPaise);
  return payment.type === "payment" ? amount : -amount;
}

export function dueStatus(balance: number, dueDate: string | undefined, today: string) {
  if (balance < 0) return "advance";
  if (balance === 0) return "settled";
  if (!dueDate) return "unconfigured";
  if (dueDate === today) return "today";
  return dueDate < today ? "overdue" : "upcoming";
}

type Entry = {
  type: "order" | Payment["type"];
  id: string;
  date: string;
  createdAt: string;
  changePaise: number;
};

function entries(workspace: Workspace) {
  const grouped = new Map<string, Entry[]>();
  function add(customerId: string, entry: Entry) {
    const list = grouped.get(customerId) ?? [];
    list.push(entry);
    grouped.set(customerId, list);
  }
  for (const o of workspace.orders) {
    if (o.status === "delivered") {
      add(o.customerId, {
        type: "order", id: o.id, date: o.date, createdAt: o.createdAt, changePaise: orderTotal(o),
      });
    }
  }
  for (const p of workspace.payments) {
    add(p.customerId, {
      type: p.type, id: p.id, date: p.date, createdAt: p.createdAt, changePaise: -received(p),
    });
  }
  return grouped;
}

function ledger(customer: Customer, transactions: Entry[] = []) {
  let balancePaise = checked(customer.openingBalancePaise);
  transactions.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const rows = transactions.map((entry) => {
    balancePaise = checked(balancePaise + entry.changePaise);
    return { ...entry, balancePaise };
  });
  return { openingBalancePaise: customer.openingBalancePaise, rows, balancePaise };
}

export function customerLedger(workspace: Workspace, id: string) {
  const customer = workspace.customers.find((c) => c.id === id);
  if (!customer) throw new Error("Customer not found");
  return ledger(customer, entries(workspace).get(id));
}

export function ledgerTotals(rows: ReturnType<typeof customerLedger>["rows"]) {
  let billed = 0, paid = 0;
  for (const row of rows) {
    if (row.type === "order") billed = checked(billed + row.changePaise);
    else paid = checked(paid - row.changePaise);
  }
  return { billed, paid };
}

export function customerAccounts(workspace: Workspace, today: string) {
  const grouped = entries(workspace);
  return workspace.customers.map(customer => {
    const balance = ledger(customer, grouped.get(customer.id)).balancePaise;
    return { customer, balance, status: dueStatus(balance, customer.dueDate, today) };
  });
}

export function customerBalance(workspace: Workspace, id: string) {
  return customerLedger(workspace, id).balancePaise;
}

function emptyDay() {
  return {
    quantities: { lunch: 0, dinner: 0, pending: 0, delivered: 0, cancelled: 0 },
    collectionsPaise: 0,
  };
}

// Validate all dates during import, including days other than the visible business date.
export function dailyTotals(workspace: Workspace, onlyDate?: string) {
  const days = new Map<string, ReturnType<typeof emptyDay>>();
  function day(date: string) {
    const totals = days.get(date) ?? emptyDay();
    days.set(date, totals);
    return totals;
  }
  for (const o of workspace.orders) {
    if (onlyDate && o.date !== onlyDate) continue;
    const { quantities } = day(o.date);
    quantities[o.status] = checked(quantities[o.status] + o.quantity);
    if (o.status !== "cancelled") quantities[o.meal] = checked(quantities[o.meal] + o.quantity);
  }
  for (const p of workspace.payments) {
    if (onlyDate && p.date !== onlyDate) continue;
    const totals = day(p.date);
    totals.collectionsPaise = checked(totals.collectionsPaise + received(p));
  }
  return days;
}

export function accountTotals(workspace: Workspace, today?: string) {
  const grouped = entries(workspace);
  const recurring = new Set(workspace.schedules.filter((s) => s.status === "active").map((s) => s.customerId));
  let receivablesPaise = 0, overduePaise = 0, advancePaise = 0;
  let activeCustomers = 0, recurringCustomers = 0;
  const reminders: Customer[] = [];
  for (const customer of workspace.customers) {
    if (customer.status === "active") {
      activeCustomers++;
      if (recurring.has(customer.id)) recurringCustomers++;
    }
    const { balancePaise } = ledger(customer, grouped.get(customer.id));
    const status = today && dueStatus(balancePaise, customer.dueDate, today);
    if (balancePaise > 0) receivablesPaise = checked(receivablesPaise + balancePaise);
    if (balancePaise < 0) advancePaise = checked(advancePaise - balancePaise);
    if (status === "overdue") overduePaise = checked(overduePaise + balancePaise);
    if (status === "overdue" || status === "today") reminders.push(customer);
  }

  return {
    receivablesPaise, overduePaise, advancePaise,
    activeCustomers, recurringCustomers, reminders,
  };
}

export function metrics(workspace: Workspace, today: string) {
  return {
    ...accountTotals(workspace, today),
    ...(dailyTotals(workspace, today).get(today) ?? emptyDay()),
  };
}
