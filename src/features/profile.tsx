"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Empty, Table, Tabs } from "@/components/ui/controls";
import { useReady } from "@/components/ui/forms";
import { customerBalance, customerLedger, ledgerTotals, unitPrice } from "@/lib/billing";
import { dateText, money } from "@/lib/formatting";
import { CustomerActions } from "./customers";
import { NewOrder, OrderList } from "./orders";
import { Generate, NewSchedule, Schedules } from "./recurring";
import { RecordPayment } from "./record-payment";
import { Message } from "./messages";

export function Profile({ id }: { id: string }) {
  const { workspace, today } = useReady();
  const [tab, setTab] = useState("ledger");
  const c = workspace.customers.find(customer => customer.id === id);
  if (!c) return <Empty>Customer not found <Link className="btn" href="/customers">View customers</Link></Empty>;
  const balance = customerBalance(workspace, id);
  const { rows, openingBalancePaise } = customerLedger(workspace, id);
  const { billed, paid } = ledgerTotals(rows);
  const active = c.status === "active";
  const history = rows.map(row => {
    const o = workspace.orders.find(o => o.id === row.id);
    const p = workspace.payments.find(p => p.id === row.id);
    const description = o ? o.meal + " × " + o.quantity : p?.type === "reversal" ?
      "Reversal · " + p.reason : "Payment · " + p?.method.toUpperCase();
    return [dateText(row.date), description, money(row.changePaise), money(row.balancePaise)];
  });
  return <>
    <div className="heading">
      <div><div className="row"><h1>{c.name}</h1><Badge status={c.status} /></div><small>{c.phone}</small></div>
      <div className="row">{balance > 0 && <Message id={id} />}
        {active && <NewOrder date={today} customerId={id} />}<RecordPayment customer={c} /></div>
    </div>
    <div className="strip">
      <div>{balance < 0 ? "Advance credit" : "Current balance"}<strong>{money(Math.abs(balance))}</strong></div>
      <div>Total billed<strong>{money(billed)}</strong></div><div>Net payments<strong>{money(paid)}</strong></div>
      <div>Collection date<strong className="!text-base">{dateText(c.dueDate)}</strong></div>
    </div>
    <Tabs value={tab} onChange={setTab} options={{ ledger: "Ledger", orders: "Orders", schedule: "Schedule", details: "Details" }} />
    {tab === "ledger" && <Table className="ledger" columns={["Date", "Transaction", "#Change", "#Balance"]}>
      {[["—", "Opening balance", "—", money(openingBalancePaise)], ...history]}
    </Table>}
    {tab === "orders" && <OrderList profile orders={workspace.orders.filter(o => o.customerId === id).reverse()} />}
    {tab === "schedule" && <>
      {active && <div className="toolbar"><Generate /><NewSchedule id={id} /></div>}
      <Schedules rows={workspace.schedules.filter(s => s.customerId === id)} />
    </>}
    {tab === "details" && <>
      <div className="toolbar"><CustomerActions customer={c} /></div>
      <dl className="details">{Object.entries({
        Phone: c.phone, Address: c.address, Notes: c.notes || "—", "Opening balance": money(openingBalancePaise),
        Lunch: money(unitPrice(workspace.settings, c, "lunch")), Dinner: money(unitPrice(workspace.settings, c, "dinner")),
        "Collection date": dateText(c.dueDate),
      }).map(([k, value]) => <div key={k}><dt>{k}</dt><dd>{value}</dd></div>)}</dl>
    </>}
  </>;
}
