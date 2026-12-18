import { expect, it } from "vitest";
import { collectionRows, dueToday, paymentPreview } from "@/lib/collections";
import { customerAccounts } from "@/lib/billing";
import { fixture, today } from "./fixtures";

it("prioritizes archived overdue balances and isolates credits and undated dues", () => {
  const w = fixture();
  const c = w.customers[0];
  c.openingBalancePaise = 500;
  w.customers.push(
    { ...c, id: "early", status: "archived", dueDate: "2026-12-10" },
    { ...c, id: "none", dueDate: undefined },
    { ...c, id: "later", dueDate: "2027-02-03" },
    { ...c, id: "paid", openingBalancePaise: 0 },
    { ...c, id: "credit", openingBalancePaise: -500 },
  );
  const accounts = customerAccounts(w, today);
  const ids = (filter: string) => collectionRows(accounts, filter).map(row => row.customer.id);
  expect(ids("all")).toEqual(["early", "c", "later", "none"]);
  expect(ids("unconfigured")).toEqual(["none"]);
  expect(ids("advance")).toEqual(["credit"]);
  expect(ids("settled")).toEqual(["paid"]);
  expect(dueToday(accounts)).toBe(500);
});

it("previews partial payment, settlement and credit without accepting unsafe results", () => {
  expect(paymentPreview(40000, "250").remaining).toBe(15000);
  expect(paymentPreview(15000, "150").remaining).toBe(0);
  expect(paymentPreview(15000, "150.01").remaining).toBe(-1);
  expect(() => paymentPreview(0, "0")).toThrow();
  expect(() => paymentPreview(-Number.MAX_SAFE_INTEGER, "1")).toThrow();
});
