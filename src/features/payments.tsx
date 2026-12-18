"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Badge, Field, SearchBox, Table, Tabs } from "@/components/ui/controls";
import { Action, CustomerLink, Editor, useReady } from "@/components/ui/forms";
import { customerAccounts } from "@/lib/billing";
import { dueToday } from "@/lib/collections";
import { matches } from "@/lib/customers";
import { dateText, money } from "@/lib/formatting";
import { Collections } from "./collections";
import { RecordPayment } from "./record-payment";

function History() {
  const { workspace } = useReady();
  const [query, search] = useState("");
  const customers = new Map(workspace.customers.map(c => [c.id, c]));
  const reversed = new Set(workspace.payments.flatMap(p => p.type === "reversal" ? [p.originalPaymentId] : []));
  const payments = workspace.payments.filter(p => matches(customers.get(p.customerId)!, query) ||
    p.reference?.toLowerCase().includes(query.toLowerCase())).reverse().sort((a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return <>
    <div className="toolbar"><SearchBox placeholder="Customer, phone or reference" value={query} onChange={search} /></div>
    <Table columns={["Customer", "Date", "Method", "Reference", "Type", "#Amount", "Actions"]} empty="No matching payments">
      {payments.map(p => {
        const c = customers.get(p.customerId)!;
        return [
          <CustomerLink key={c.id} customer={c} />, dateText(p.date), p.method === "upi" ? "UPI" : "Cash",
          <div key="ref">{p.reference ?? "—"}<small>{p.notes}</small></div>,
          <div key="type"><Badge status={p.type} />{p.type === "reversal" && <small>{p.reason}</small>}</div>,
          <span key="amount" className={p.type === "reversal" ? "danger" : ""}>{p.type === "reversal" && "−"}{money(p.amountPaise)}</span>,
          p.type === "reversal" ? null : reversed.has(p.id) ? <small key="done">Reversed</small> :
            <Action key={p.id} label="Reverse" icon={<Undo2 />} className="quiet">{close =>
              <Editor title="Reverse payment?" close={close} submit="Confirm reversal" danger success="Reversal recorded"
                build={form => ({ type: "reversePayment", id: p.id, reason: String(form.get("reason")) })}>
                <p><strong>{c.name}</strong> · {money(p.amountPaise)} · {p.method.toUpperCase()} · {dateText(p.date)}</p>
                <p>This adds the amount back to the customer’s balance today. The original payment stays in history. A reversal is final.</p>
                <Field label="Correction reason"><textarea name="reason" required rows={3} /></Field>
              </Editor>}
            </Action>,
        ];
      })}
    </Table>
  </>;
}

export function Payments() {
  const { metrics, workspace, today } = useReady();
  const [tab, setTab] = useState("queue");
  return <>
    <div className="heading"><h1>Payments</h1><RecordPayment /></div>
    <div className="strip financial">
      <div>Receivables<strong>{money(metrics.receivablesPaise)}</strong></div>
      <div>Overdue<strong className="danger">{money(metrics.overduePaise)}</strong></div>
      <div>Due today<strong>{money(dueToday(customerAccounts(workspace, today)))}</strong></div>
      <div>Net collected today<strong>{money(metrics.collectionsPaise)}</strong></div>
      <div>Advance credits<strong>{money(metrics.advancePaise)}</strong></div>
    </div>
    <Tabs value={tab} options={{ queue: "Collection queue", history: "Payment history" }} onChange={setTab} />
    {tab === "queue" ? <Collections /> : <History />}
  </>;
}
