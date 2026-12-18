import type { Customer, Workspace } from "@/types";
import { customerFields } from "./models";
import { optionalPrice, toPaise } from "./formatting";
import type { Command } from "@/services/repository";

export function matches(c: Customer, query: string) {
  const term = query.trim().toLowerCase();
  return c.name.toLowerCase().includes(term) || c.phone.toLowerCase().includes(term) ||
    (/^[+\d ()-]+$/.test(term) && c.phone.includes(term.replace(/[ ()-]/g, "")));
}

export function deletable(w: Workspace, c: Customer) {
  return c.openingBalancePaise === 0 && ![...w.orders, ...w.schedules, ...w.payments].some(row => row.customerId === c.id);
}

export function customerCommand(form: FormData, c?: Customer): Command {
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const data = {
    name: get("name"), address: get("address"), notes: get("notes"),
    lunchPricePaise: optionalPrice(get("lunch")), dinnerPricePaise: optionalPrice(get("dinner")),
    dueDate: get("due") || undefined, phone: get("phone"),
  };
  if (!c) return { type: "createCustomer", data: customerFields.parse({
    ...data, openingBalancePaise: toPaise(get("opening"), true),
  }) };
  const changes = Object.fromEntries(Object.entries(data).filter(([key, value]) => c[key as keyof Customer] !== value));
  return { type: "editCustomer", id: c.id, data: customerFields.omit({ openingBalancePaise: true }).partial().parse(changes) };
}
