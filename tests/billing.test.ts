import { expect, it } from "vitest";
import { customerBalance, customerLedger, dueStatus, metrics, orderTotal, unitPrice } from "@/lib/billing";
import { fixture, order, payment, setup, today } from "./fixtures";

it("bills only delivered quantities on top of a signed opening balance", () => {
  const w = fixture();
  w.customers[0].openingBalancePaise = -1000;
  w.orders = [order, { ...order, id: "p", status: "pending" }, { ...order, id: "x", status: "cancelled" }];
  expect(customerBalance(w, "c")).toBe(14100);
  expect(metrics(w, today).quantities).toEqual({ lunch: 4, dinner: 0, pending: 2, delivered: 2, cancelled: 2 });
});

it.each([[5000, 10100], [15100, 0], [20000, -4900]])("applies a payment of %i paise", (amountPaise, result) => {
  const w = fixture();
  w.orders.push(order);
  w.payments.push({ ...payment, amountPaise });
  expect(customerBalance(w, "c")).toBe(result);
});

it("keeps the original receipt, reverses it once and nets collections by payment date", async () => {
  const w = fixture();
  w.orders.push(order);
  w.payments.push({ ...payment, date: "2026-12-17" });
  const { repo } = setup(w);
  const cmd = { type: "reversePayment", id: "payment", reason: "Duplicate receipt" } as const;
  const next = await repo.execute(cmd, w.revision);
  expect(next.payments[0]).toEqual(w.payments[0]);
  expect(next.payments[1]).toMatchObject({ type: "reversal", reason: cmd.reason, amountPaise: 5000 });
  expect(metrics(next, today).collectionsPaise).toBe(-5000);
  expect(customerLedger(next, "c").rows.map((r) => r.balancePaise)).toEqual([-5000, 10100, 15100]);
  await expect(repo.execute(cmd, next.revision)).rejects.toThrow(/already reversed/);
  expect((await repo.load()).payments).toHaveLength(2);
});

it("keeps archived debts and credits separate and reminds only due or overdue debtors", () => {
  const w = fixture();
  const c = w.customers[0];
  c.openingBalancePaise = 1234;
  w.customers.push(
    { ...c, id: "old", status: "archived", dueDate: "2026-12-17", openingBalancePaise: 8000 },
    { ...c, id: "credit", openingBalancePaise: -3000 },
    { ...c, id: "later", dueDate: "2026-12-19" },
  );
  const result = metrics(w, today);
  expect(result).toMatchObject({ receivablesPaise: 10468, overduePaise: 8000, advancePaise: 3000, activeCustomers: 3 });
  expect(result.reminders.map((row) => row.id)).toEqual(["c", "old"]);
  expect(customerLedger(w, "old").balancePaise).toBe(8000);
});

it("distinguishes all six collection states", () => {
  expect([dueStatus(1, "2026-12-17", today), dueStatus(1, today, today), dueStatus(1, "2026-12-19", today),
    dueStatus(1, undefined, today), dueStatus(0, today, today), dueStatus(-1, today, today)])
    .toEqual(["overdue", "today", "upcoming", "unconfigured", "settled", "advance"]);
});

it("resolves overrides including zero, customer prices and business defaults", () => {
  const { customers: [c], settings } = fixture();
  expect(unitPrice(settings, c, "lunch", 0)).toBe(0);
  expect(unitPrice(settings, c, "lunch")).toBe(7700);
  expect(unitPrice(settings, c, "dinner")).toBe(9000);
});

it("freezes historical prices and prevents repeated delivery or edits", async () => {
  const { repo } = setup();
  const first = await repo.execute({
    type: "createOrder", customerId: "c", data: { date: today, meal: "dinner", quantity: 2, notes: "" },
  }, 7);
  const id = first.orders[0].id;
  const deliver = { type: "orderStatus", ids: [id], status: "delivered" } as const;
  await repo.execute({ ...deliver, ids: [id] }, 8);
  const next = await repo.execute({ type: "settings", data: { dinnerPricePaise: 9999 } }, 9);
  expect(customerBalance(next, "c")).toBe(18000);
  await expect(repo.execute({ ...deliver, ids: [id] }, 10)).rejects.toThrow(/pending/);
  await expect(repo.execute({ type: "editOrder", id, data: { quantity: 4 } }, 10)).rejects.toThrow(/pending/);
});

it.each([-1, 1.1, NaN, Infinity, 2 ** 53])("rejects invalid unit price or quantity %s", (bad) => {
  expect(() => orderTotal({ ...order, unitPricePaise: bad })).toThrow();
  expect(() => orderTotal({ ...order, quantity: bad })).toThrow();
});

it("rejects zero quantity, multiplication overflow and unsafe balances", () => {
  expect(() => orderTotal({ ...order, quantity: 0 })).toThrow();
  expect(() => orderTotal({ ...order, unitPricePaise: Number.MAX_SAFE_INTEGER })).toThrow();
  const w = fixture();
  w.customers[0].openingBalancePaise = Number.MAX_SAFE_INTEGER;
  w.orders.push(order);
  expect(() => customerBalance(w, "c")).toThrow(/safe integer/);
});
