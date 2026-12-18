import { expect, it } from "vitest";
import { customerCommand, matches } from "@/lib/customers";
import { decimal, money, toPaise } from "@/lib/formatting";
import { fixture, setup } from "./fixtures";

it("parses exact signed paise and formats Indian currency up to the safe limit", () => {
  for (const value of [0, 1, 29, -9, 12345678, Number.MAX_SAFE_INTEGER]) {
    expect(toPaise(decimal(value), true)).toBe(value);
  }
  expect(money(12345678)).toBe("₹1,23,456.78");
  for (const bad of ["-3", "1.000", "", "1e2", "1,10", "90071992547409.92"]) expect(() => toPaise(bad)).toThrow();
});

it("matches formatted phone numbers and case-insensitive names", () => {
  const c = fixture().customers[0];
  expect(matches(c, "(202) 555")).toBe(true);
  expect(matches(c, "TEST")).toBe(true);
  expect(matches(c, "other")).toBe(false);
});

it("clears demo overrides without submitting a synthetic phone or changing opening funds", async () => {
  const w = fixture();
  const c = w.customers[0];
  Object.assign(c, { id: "demo-001", phone: "DEMO-001", openingBalancePaise: -99, dinnerPricePaise: 4000 });
  const form = new FormData();
  for (const key of ["phone", "name", "address", "notes"] as const) form.set(key, c[key]);
  const command = customerCommand(form, c);
  expect(command).toStrictEqual({ type: "editCustomer", id: c.id, data: {
    lunchPricePaise: undefined, dinnerPricePaise: undefined, dueDate: undefined,
  } });
  const { repo } = setup(w);
  await repo.execute(command, w.revision);
  const saved = (await repo.load()).customers[0];
  expect(saved.phone).toBe(c.phone);
  expect(saved.openingBalancePaise).toBe(-99);
  expect([saved.lunchPricePaise, saved.dinnerPricePaise, saved.dueDate]).toEqual([undefined, undefined, undefined]);
});
