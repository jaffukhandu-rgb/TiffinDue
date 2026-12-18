"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { Button, Field } from "@/components/ui/controls";
import { Action, CustomerPicker, Editor, needed, useReady, type Close } from "@/components/ui/forms";
import { decimal, money } from "@/lib/formatting";
import { customerBalance } from "@/lib/billing";
import { paymentPreview } from "@/lib/collections";
import type { Customer } from "@/types";

function PaymentEditor({ customer, close }: { customer?: Customer; close: Close }) {
  const { today, workspace } = useReady();
  const [id, setId] = useState(customer?.id ?? "");
  const [amount, setAmount] = useState("");
  const selected = workspace.customers.find(c => c.id === id);
  const balance = selected ? customerBalance(workspace, id) : 0;
  function preview() {
    if (!amount || !selected) return null;
    try {
      const { remaining } = paymentPreview(balance, amount);
      return <div className="preview" aria-live="polite">
        {remaining < 0 ? <>Advance credit after payment <strong>{money(-remaining)}</strong>
          <small>The excess will be held as customer credit.</small></> :
          <>Balance after payment <strong>{money(remaining)}</strong>{remaining === 0 && " · Settled"}</>}
      </div>;
    } catch { return <small className="danger">Enter a positive amount within range, with at most two decimal places.</small>; }
  }
  return <Editor title="Record payment" close={close} submit="Record payment" success="Payment recorded"
    build={form => ({
      type: "recordPayment", customerId: needed(id), date: String(form.get("date")),
      method: form.get("method") === "upi" ? "upi" : "cash",
      amountPaise: paymentPreview(balance, amount).amountPaise,
      reference: String(form.get("reference")).trim() || undefined,
      notes: String(form.get("notes")).trim() || undefined,
    })}>
    <CustomerPicker all id={id} select={next => { setId(next); setAmount(""); }} />
    {selected && <div className="row justify-between">
      <div>{balance < 0 ? "Advance credit" : "Outstanding"} <strong>{money(Math.abs(balance))}</strong></div>
      {balance > 0 && <Button className="quiet" onClick={() => setAmount(decimal(balance))}>Fill outstanding</Button>}
    </div>}
    <div className="pair">
      <Field label="Amount (₹)"><input inputMode="decimal" required placeholder="0.00" value={amount}
        onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Method"><select name="method"><option value="cash">Cash</option><option value="upi">UPI</option></select></Field>
    </div>
    {preview()}
    <div className="pair">
      <Field label="Payment date"><input type="date" name="date" defaultValue={today} max={today} required /></Field>
      <Field label="Reference (optional)"><input name="reference" /></Field>
    </div>
    <Field label="Notes (optional)"><textarea rows={2} name="notes" /></Field>
  </Editor>;
}

export function RecordPayment({ customer, compact, secondary }: {
  customer?: Customer; compact?: boolean; secondary?: boolean;
}) {
  return <Action label="Record payment" icon={<Wallet />} iconOnly={compact}
    className={secondary || compact ? "" : "primary"}>
    {close => <PaymentEditor customer={customer} close={close} />}
  </Action>;
}
