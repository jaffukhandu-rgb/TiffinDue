import { expect, it } from "vitest";
import { businessDate, untilNextBusinessDay } from "@/lib/dates";
import { generateOrders } from "@/lib/scheduling";
import { metrics } from "@/lib/billing";
import { parseWorkspace } from "@/lib/validation";
import { LocalWorkspace } from "@/services/local-storage";
import { fixture, now, schedule, setup, today } from "./fixtures";

function scheduled() {
  const w = fixture();
  w.schedules.push(structuredClone(schedule));
  return w;
}

it("switches to the next business day at midnight in Kolkata", () => {
  const before = new Date("2026-12-31T18:29:59.999Z");
  expect(businessDate(before)).toBe("2026-12-31");
  expect(untilNextBusinessDay(before)).toBe(1);
  expect(businessDate(new Date(before.getTime() + 1))).toBe("2027-01-01");
});

it("creates pending meals with separate quantities and prices on the selected weekday only", () => {
  const w = scheduled();
  expect(generateOrders(w, "2026-12-19", now)).toEqual([]);
  const orders = generateOrders(w, today, now);
  expect(orders).toMatchObject([
    { meal: "lunch", quantity: 2, unitPricePaise: 7700, status: "pending", generationKey: "s_2026-12-18_lunch" },
    { meal: "dinner", quantity: 1, unitPricePaise: 8300, status: "pending", generationKey: "s_2026-12-18_dinner" },
  ]);
  expect(metrics(w, today).recurringCustomers).toBe(1);
});

it("excludes paused, archived and future enrollments", () => {
  const w = scheduled();
  w.schedules[0].status = "paused";
  expect(generateOrders(w, today, now)).toEqual([]);
  w.schedules[0].status = "active";
  w.customers[0].status = "archived";
  expect(generateOrders(w, today, now)).toEqual([]);
  w.customers[0].status = "active";
  w.schedules[0].startDate = "2026-12-19";
  expect(generateOrders(w, today, now)).toEqual([]);
});

it("generates once at initialization and once on a later Friday without backfill or replacing cancellations", async () => {
  const { repo, storage } = setup(scheduled());
  const first = await repo.initialize();
  expect(first.orders).toHaveLength(2);
  expect(await repo.initialize()).toEqual(first);
  const cancelled = await repo.execute({ type: "orderStatus", ids: [first.orders[0].id], status: "cancelled" }, 8);
  expect(await repo.execute({ type: "generate" }, 9)).toEqual(cancelled);
  const future = new LocalWorkspace(storage, () => new Date("2027-01-01T02:00:00Z"));
  const next = await future.execute({ type: "generate" }, 9);
  expect(next.orders.map((o) => o.date)).toEqual([today, today, "2027-01-01", "2027-01-01"]);
  expect(next.orders[0].status).toBe("cancelled");
});

it("preserves delivered and pending history across pause, edit and resume", async () => {
  const { repo } = setup(scheduled());
  const w = await repo.initialize();
  const delivered = await repo.execute({ type: "orderStatus", ids: [w.orders[0].id], status: "delivered" }, 8);
  await repo.execute({ type: "scheduleStatus", id: "s", status: "paused" }, 9);
  await repo.execute({
    type: "editSchedule", id: "s", data: { weekdays: [1], startDate: today, dinner: { quantity: 3 } },
  }, 10);
  const resumed = await repo.execute({ type: "scheduleStatus", id: "s", status: "active" }, 11);
  expect(resumed.orders).toEqual(delivered.orders);
  expect(resumed.schedules[0].lunch).toBeUndefined();
});

it("rejects overlapping active slots, including on resume", async () => {
  const w = scheduled();
  w.schedules.push({ ...schedule, id: "other", status: "paused" });
  const { repo } = setup(w);
  await expect(repo.execute({ type: "scheduleStatus", id: "other", status: "active" }, 7)).rejects.toThrow(/Conflicting/);
  await expect(repo.execute({
    type: "createSchedule", customerId: "c", data: { startDate: today, weekdays: [5], lunch: { quantity: 1 } },
  }, 7)).rejects.toThrow(/Conflicting/);
  expect(await repo.load()).toEqual(w);
});

it("rejects duplicate generation keys and invalid schedule references", () => {
  const w = scheduled();
  const [o] = generateOrders(w, today, now);
  w.orders = [o, { ...o, id: "copy" }];
  expect(() => parseWorkspace(w)).toThrow(/Duplicate recurring/);
  w.orders = [{ ...o, scheduleId: "unknown" }];
  expect(() => parseWorkspace(w)).toThrow(/schedule reference/);
});
