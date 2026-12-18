"use client";

import { Wallet } from "lucide-react";
import { Field } from "@/components/ui/controls";
import { Action, Editor, useReady } from "@/components/ui/forms";
import { money, toPaise } from "@/lib/formatting";
import { customerBalance } from "@/lib/billing";
import type { Customer } from "@/types";

export function RecordPayment({ customer, compact }: { customer: Customer; compact?: boolean }) {
  const { today, workspace } = useReady();
  return <Action label="Record payment" icon={<Wallet />} iconOnly={compact}>{close =>
    <Editor title="Record payment" close={close} submit="Record payment" success="Payment recorded"
      build={form => ({ type: "recordPayment", customerId: customer.id, date: String(form.get("date")),
        method: form.get("method") === "upi" ? "upi" : "cash", amountPaise: toPaise(String(form.get("amount"))) })}>
      <p>{customer.name} · Balance {money(customerBalance(workspace, customer.id))}</p>
      <Field label="Amount (₹)"><input name="amount" inputMode="decimal" required /></Field>
      <Field label="Method"><select name="method"><option value="cash">Cash</option><option value="upi">UPI</option></select></Field>
      <Field label="Payment date"><input type="date" name="date" defaultValue={today} max={today} required /></Field>
    </Editor>}</Action>;
}
