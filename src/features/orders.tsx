"use client";

import { useState } from "react";
import { Ban, Check, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Field, Filter, SearchBox, Table } from "@/components/ui/controls";
import { Action, CustomerLink, CustomerPicker, Editor, errorText, needed, useReady, type Close } from "@/components/ui/forms";
import { dailyTotals, orderTotal, unitPrice } from "@/lib/billing";
import { dateText, decimal, money, toPaise } from "@/lib/formatting";
import { matches } from "@/lib/customers";
import type { Meal, Order } from "@/types";
import { Message } from "./messages";

function OrderEditor({ close, order, initialId, date }: {
  close: Close; order?: Order; initialId?: string; date: string;
}) {
  const { workspace } = useReady();
  const [id, setId] = useState(order?.customerId ?? initialId ?? "");
  const [meal, setMeal] = useState<Meal>(order?.meal ?? "lunch");
  const [qty, setQty] = useState(String(order?.quantity ?? 1));
  const [override, setOverride] = useState<string>();
  const customer = workspace.customers.find(c => c.id === id);
  const locked = order?.source === "recurring";
  const price = override ?? (order && meal === order.meal ? decimal(order.unitPricePaise) :
    customer ? decimal(unitPrice(workspace.settings, customer, meal)) : "");
  function total() {
    try { return money(orderTotal({ quantity: Number(qty), unitPricePaise: toPaise(price) })); }
    catch { return "—"; }
  }
  return <Editor title={order ? "Edit pending order" : "New order"} close={close}
    submit={order ? "Save changes" : "Create order"} success={order ? "Order updated" : "Pending order created"}
    build={form => {
      needed(id);
      const base = { quantity: Number(qty), notes: String(form.get("notes")) };
      const data = { ...base, date: String(form.get("date")), meal };
      const unitPricePaise = toPaise(price);
      if (order) return { type: "editOrder", id: order.id, data: { ...(locked ? base : data), unitPricePaise } };
      return { type: "createOrder", customerId: id, data, unitPricePaise };
    }}>
    {order ? <strong>{customer?.name}</strong> :
      <CustomerPicker id={id} select={value => { setId(value); setOverride(undefined); }} />}
    <div className="pair">
      <Field label="Meal"><select disabled={locked} value={meal}
        onChange={e => { setMeal(e.target.value as Meal); setOverride(undefined); }}>
        <option value="lunch">Lunch</option><option value="dinner">Dinner</option></select></Field>
      <Field label="Order date"><input name="date" type="date" defaultValue={date} required disabled={locked} /></Field>
      <Field label="Quantity"><input required type="number" min="1" step="1" value={qty} onChange={e => setQty(e.target.value)} /></Field>
      <Field label="Unit price (₹)"><input required inputMode="decimal" value={price} onChange={e => setOverride(e.target.value)} /></Field>
    </div>
    <Field label="Notes"><textarea name="notes" defaultValue={order?.notes} /></Field>
    <div className="preview row justify-between">Order total<strong>{total()}</strong></div>
    <small>Charges apply only after delivery.</small>
  </Editor>;
}

export function NewOrder({ customerId, date, primary }: { customerId?: string; date: string; primary?: boolean }) {
  return <Action label="New order" icon={<Plus />} className={primary ? "primary" : ""}>
    {close => <OrderEditor close={close} initialId={customerId} date={date} />}</Action>;
}

export function OrderList({ orders, profile = false }: { orders: Order[]; profile?: boolean }) {
  const { workspace, execute, today, saveStatus } = useReady();
  const [selected, setSelected] = useState<string[]>([]);
  const customers = new Map(workspace.customers.map(c => [c.id, c]));
  const eligible = orders.filter(o => o.status === "pending" && o.date <= today).map(o => o.id);
  const saving = saveStatus === "saving";
  async function deliver(ids: string[]) {
    try {
      await execute({ type: "orderStatus", ids, status: "delivered" });
      setSelected([]);
      toast.success("Delivery recorded");
    } catch (err) { toast.error(errorText(err)); }
  }
  return <>
    {!profile && !!eligible.length && <div className="row bulk">
      <label className="row"><input type="checkbox" checked={selected.length === eligible.length}
        onChange={e => setSelected(e.target.checked ? eligible : [])} />Select eligible ({eligible.length})</label>
      {selected.length > 0 && <Button className="primary" disabled={saving} onClick={() => deliver(selected)}>
        Deliver selected ({selected.length})</Button>}</div>}
    <Table columns={[profile ? "Date" : "Customer", "Meal", "Source", "#Total", "Status", "Actions"]} empty="No orders match this selection">
      {orders.map(o => {
        const c = customers.get(o.customerId)!;
        return [
          profile ? dateText(o.date) : <div className="row" key={o.id}>
            {eligible.includes(o.id) && <label className="check"><input type="checkbox" aria-label={"Select " + c.name + " " + o.meal}
              checked={selected.includes(o.id)} onChange={e => setSelected(e.target.checked ?
                [...selected, o.id] : selected.filter(id => id !== o.id))} /></label>}
            <CustomerLink customer={c} /></div>,
          <div key="meal"><span className="capitalize">{o.meal} × {o.quantity}</span><small>{money(o.unitPricePaise)} each</small>
            {o.notes && <small>{o.notes}</small>}</div>,
          <span className="capitalize" key="source">{o.source}</span>, money(orderTotal(o)), <Badge key="status" status={o.status} />,
          <div className="actions" key={o.id}>
            {o.status !== "cancelled" && <Message id={o.id} order compact />}
            {o.status === "pending" && <>
              <Action label="Edit order" icon={<Pencil />} iconOnly>{close => <OrderEditor order={o} date={o.date} close={close} />}</Action>
              <Action label="Cancel order" icon={<Ban />} iconOnly>{close =>
                <Editor title="Cancel order?" submit="Cancel order" danger success="Order cancelled" close={close}
                  build={() => ({ type: "orderStatus", ids: [o.id], status: "cancelled" })}>
                  <p>{c.name} · {dateText(o.date)} · {o.meal} × {o.quantity}</p>
                  <p>This order will stay in history without a charge. Cancellation is final.</p>
                </Editor>}</Action>
              {eligible.includes(o.id) && <Button disabled={saving} onClick={() => deliver([o.id])}><Check />Deliver</Button>}
            </>}
          </div>,
        ];
      })}
    </Table></>;
}

export function Orders() {
  const { workspace, today } = useReady();
  const [chosen, setDate] = useState("");
  const date = chosen || today;
  const [query, search] = useState("");
  const [meal, setMeal] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const ids = new Set(workspace.customers.filter(c => matches(c, query)).map(c => c.id));
  const orders = workspace.orders.filter(o => o.date === date && ids.has(o.customerId) &&
    (!meal || o.meal === meal) && (!status || o.status === status) && (!source || o.source === source)).reverse();
  const counts = dailyTotals(workspace, date).get(date)?.quantities;
  return <>
    <div className="heading"><h1>Orders</h1><div className="row">
      <input type="date" aria-label="Business date" value={date} onChange={e => setDate(e.target.value)} />
      {date !== today && <Button onClick={() => setDate("")}>Today</Button>}<NewOrder date={date} primary /></div></div>
    <div className="strip">{(["lunch", "dinner", "pending", "delivered"] as const).map(key =>
      <div key={key}><span className="capitalize">{key}</span><strong>{counts?.[key] ?? 0}</strong></div>)}</div>
    <div className="toolbar">
      <SearchBox value={query} onChange={search} />
      <Filter label="Meal" value={meal} onChange={setMeal} options={{ "": "All meals", lunch: "Lunch", dinner: "Dinner" }} />
      <Filter label="Status" value={status} onChange={setStatus} options={{ "": "All statuses", pending: "Pending", delivered: "Delivered", cancelled: "Cancelled" }} />
      <Filter label="Source" value={source} onChange={setSource} options={{ "": "All sources", manual: "Manual", recurring: "Recurring" }} />
    </div>
    <OrderList orders={orders} key={JSON.stringify([workspace.revision, date, query, meal, status, source])} />
  </>;
}
