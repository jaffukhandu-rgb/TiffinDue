import { expect, it } from "vitest";
import { metrics } from "@/lib/billing";
import { parseWorkspace } from "@/lib/validation";
import { LocalWorkspace } from "@/services/local-storage";
import { fixture, now, order, payment, schedule, setup, today } from "./fixtures";

const receipt = {
  type: "recordPayment", customerId: "c", amountPaise: 1000, method: "cash", date: today,
} as const;

it("seeds only missing workspaces, with realistic records and reproducible totals", async () => {
  const { repo, storage } = setup();
  storage.raw = null;
  const w = await repo.initialize();
  expect(w.customers).toHaveLength(80);
  expect(w.customers.every((c) => c.phone.startsWith("DEMO-"))).toBe(true);
  expect(w.orders.some((o) => o.source === "recurring")).toBe(true);
  const summary = metrics(w, today);
  expect(summary.overduePaise).toBeGreaterThan(0);
  expect(summary.advancePaise).toBeGreaterThan(0);
  expect(summary.quantities.cancelled).toBeGreaterThan(0);
  const raw = storage.raw;
  expect(await repo.initialize()).toEqual(w);
  expect(storage.raw).toBe(raw);
  storage.raw = null;
  expect(await repo.initialize()).toEqual(w);
});

it("preserves saved data even when it contains no customers", async () => {
  const empty = { ...fixture(), customers: [] };
  const { repo, storage } = setup(empty);
  storage.setItem = () => { throw new Error("Unexpected write"); };
  expect(await repo.initialize()).toEqual(empty);
});

it.each(["", "{", "null", '{"schemaVersion":42}', '{"schemaVersion":1,"customers":[]}'])(
  "leaves unreadable storage intact for recovery: %s", async (raw) => {
    const { repo, storage } = setup();
    storage.raw = raw;
    await expect(repo.initialize()).rejects.toThrow();
    expect(storage.raw).toBe(raw);
  },
);

it("surfaces unavailable storage and quota errors without publishing changes", async () => {
  const { repo, storage } = setup();
  storage.setItem = () => { throw new Error("Quota"); };
  await expect(repo.execute(receipt, 7)).rejects.toThrow(/Save failed/);
  expect(await repo.load()).toEqual(fixture());
  storage.getItem = () => { throw new Error("Blocked"); };
  await expect(repo.initialize()).rejects.toThrow(/unavailable/);
});

it("rejects concurrent submissions from one revision and detects a change before writing", async () => {
  const { repo, storage } = setup();
  const other = new LocalWorkspace(storage, () => new Date(now));
  const results = await Promise.allSettled([repo.execute(receipt, 7), other.execute(receipt, 7)]);
  expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
  expect((await repo.load()).payments).toHaveLength(1);
  let reads = 0;
  storage.getItem = () => ++reads === 1 ? storage.raw : null;
  await expect(repo.execute(receipt, 8)).rejects.toThrow(/Workspace changed/);
});

it("creates, normalizes, edits, archives, restores and explicitly deletes a history-free customer", async () => {
  const { repo } = setup();
  const w = await repo.execute({
    type: "createCustomer", data: {
      name: " Sample ", phone: "+1 (202) 555-0123", address: "Demo", openingBalancePaise: 0, notes: "",
    },
  }, 7);
  const c = w.customers[1];
  expect(c).toMatchObject({ name: "Sample", phone: "+12025550123" });
  const id = c.id;
  await repo.execute({ type: "editCustomer", id, data: { name: "Sample B" } }, 8);
  await repo.execute({ type: "customerStatus", id, status: "archived" }, 9);
  const active = await repo.execute({ type: "customerStatus", id, status: "active" }, 10);
  expect(active.customers[1]).toMatchObject({ name: "Sample B", status: "active" });
  const result = await repo.execute({ type: "deleteCustomer", id, confirmed: true }, 11);
  expect(result.customers).toEqual(fixture().customers);
});

it.each(["orders", "payments", "schedules", "opening"])("blocks deletion with %s history", async (kind) => {
  const w = fixture();
  if (kind === "orders") w.orders.push(order);
  if (kind === "payments") w.payments.push(payment);
  if (kind === "schedules") w.schedules.push(schedule);
  if (kind === "opening") w.customers[0].openingBalancePaise = -10;
  const { repo } = setup(w);
  await expect(repo.execute({ type: "deleteCustomer", id: "c", confirmed: true }, 7)).rejects.toThrow(/Archive/);
  expect(await repo.load()).toEqual(w);
});

it("applies bulk delivery atomically", async () => {
  const w = fixture();
  w.orders = ["one", "two"].map((id) => ({ ...order, id, status: "pending" }));
  const { repo } = setup(w);
  await expect(repo.execute({ type: "orderStatus", ids: ["one", "missing"], status: "delivered" }, 7)).rejects.toThrow();
  expect(await repo.load()).toEqual(w);
  const next = await repo.execute({ type: "orderStatus", ids: ["one", "two"], status: "delivered" }, 7);
  expect(metrics(next, today).receivablesPaise).toBe(30200);
});

it("rejects invalid mutations, dates, weekdays, duplicate IDs and foreign references", async () => {
  const { repo } = setup();
  for (const amountPaise of [-1, 0, 0.1, 2 ** 53]) {
    await expect(repo.execute({ ...receipt, amountPaise }, 7)).rejects.toThrow();
  }
  await expect(repo.execute({ ...receipt, customerId: "missing" }, 7)).rejects.toThrow(/Unknown customer/);
  const w = fixture();
  for (const changes of [
    { customers: [...w.customers, ...w.customers] },
    { orders: [{ ...order, date: "2025-02-29" }] },
    { schedules: [{ ...schedule, weekdays: [7] }] },
    { schedules: [{ ...schedule, lunch: undefined, dinner: undefined }] },
    { payments: [{ ...payment, type: "reversal", originalPaymentId: "unknown", reason: "Correction" }] },
  ]) expect(() => parseWorkspace({ ...w, ...changes })).toThrow();
  expect(await repo.load()).toEqual(w);
});

it("rejects unsafe daily totals even when each individual account settles", () => {
  const w = fixture();
  const max = Number.MAX_SAFE_INTEGER;
  w.customers[0].openingBalancePaise = max;
  w.customers.push({ ...w.customers[0], id: "other" });
  w.payments = [
    { ...payment, amountPaise: max },
    { ...payment, id: "other-payment", customerId: "other", amountPaise: max },
  ];
  expect(() => parseWorkspace(w)).toThrow(/Unsafe/);
  const free = { ...order, quantity: max, unitPricePaise: 0 };
  expect(() => parseWorkspace({ ...fixture(), orders: [free, { ...free, id: "extra" }] })).toThrow(/Unsafe/);
  const plan = { ...schedule, lunch: { quantity: max } };
  expect(() => parseWorkspace({ ...fixture(), schedules: [plan] })).toThrow(/Unsafe/);
});

it("rejects a reversal that changes customer or amount", () => {
  const w = fixture();
  w.customers.push({ ...w.customers[0], id: "other" });
  const reversal = { ...payment, id: "r", type: "reversal", originalPaymentId: payment.id, reason: "Error" };
  for (const changed of [{ customerId: "other" }, { amountPaise: 1 }]) {
    expect(() => parseWorkspace({ ...w, payments: [payment, { ...reversal, ...changed }] })).toThrow(/Invalid reversal/);
  }
});

it("round trips complete backups with explicit confirmation and a new local revision", async () => {
  const { repo, storage } = setup();
  storage.raw = null;
  const w = await repo.initialize();
  const json = await repo.backup(w.revision);
  expect(await repo.preview(json)).toEqual({ exportedAt: now, workspace: w });
  const marked = await repo.execute({ type: "backupSaved", exportedAt: now }, w.revision);
  expect(marked.settings.lastBackupAt).toBe(now);
  const restored = await repo.execute({ type: "restore", json, confirmed: true }, marked.revision);
  expect(restored).toEqual({ ...w, revision: marked.revision + 1 });
  expect(await repo.load()).toEqual(restored);
});

it("rejects broken or incompatible backups without overwriting saved records", async () => {
  const { repo, storage } = setup();
  const raw = storage.raw;
  const invalid = [
    { ...fixture(), schemaVersion: 2 },
    { ...fixture(), orders: [{ ...order, customerId: "unknown" }] },
    { ...fixture(), payments: [{ ...payment, amountPaise: -1 }] },
  ];
  for (const json of ["{", ...invalid.map((workspace) => JSON.stringify({ exportedAt: now, workspace }))]) {
    await expect(repo.execute({ type: "restore", json, confirmed: true }, 7)).rejects.toThrow();
    expect(storage.raw).toBe(raw);
  }
});
