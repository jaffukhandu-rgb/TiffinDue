import type { customerAccounts } from "./billing";
import { matches } from "./customers";
import { paymentAmount } from "./models";
import { toPaise } from "./formatting";

type Accounts = ReturnType<typeof customerAccounts>;

export function collectionRows(accounts: Accounts, filter: string, query = "") {
  return accounts.filter(({ customer, balance, status }) =>
    matches(customer, query) && (filter === "all" ? balance > 0 : status === filter)
  ).sort((a, b) => (a.customer.dueDate ?? "z").localeCompare(b.customer.dueDate ?? "z")
      || b.balance - a.balance || a.customer.name.localeCompare(b.customer.name));
}

export function dueToday(accounts: Accounts) {
  // Positive subset of the validated total receivables.
  return accounts.reduce((sum, row) => row.status === "today" ? sum + row.balance : sum, 0);
}

export function paymentPreview(balance: number, input: string) {
  const amountPaise = paymentAmount.parse(toPaise(input));
  const remaining = balance - amountPaise;
  if (!Number.isSafeInteger(remaining)) throw new Error("Result exceeds the supported balance range.");
  return { amountPaise, remaining };
}
