"use client";

import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Field, Filter, SearchBox, Table } from "@/components/ui/controls";
import { Action, CustomerLink, Editor, useReady } from "@/components/ui/forms";
import { customerAccounts } from "@/lib/billing";
import { matches, customerCommand, deletable } from "@/lib/customers";
import { dateText, decimal, money } from "@/lib/formatting";
import type { Customer } from "@/types";
import { Message } from "./messages";
import { RecordPayment } from "./record-payment";

export function CustomerForm({ customer: c, compact, secondary }: {
  customer?: Customer; compact?: boolean; secondary?: boolean;
}) {
  const title = c ? "Edit customer" : "Add customer";
  const { workspace } = useReady();
  return <Action label={title} icon={c ? <Pencil /> : <Plus />} iconOnly={compact} className={c || secondary ? "" : "primary"}>
    {close => <Editor title={title} close={close} submit={c ? "Save changes" : title} success={c ? "Customer updated" : "Customer added"}
      build={form => customerCommand(form, c)}>
      <Field label="Name"><input required name="name" defaultValue={c?.name} autoComplete="off" /></Field>
      <Field label="Phone"><input type="tel" name="phone" required defaultValue={c?.phone} placeholder="Mobile number with country code" /></Field>
      <Field label="Delivery address"><textarea required rows={2} name="address" defaultValue={c?.address} /></Field>
      <div className="pair">
        {!c && <Field label="Opening balance (₹)"><input name="opening" inputMode="text" required defaultValue="0" /></Field>}
        <Field label="Collection due date"><input name="due" type="date" defaultValue={c?.dueDate} /></Field>
      </div>
      {!c && <small>Use a negative opening balance for credit. This value cannot be edited later.</small>}
      <div className="pair">
        <Field label="Lunch price (₹)"><input name="lunch" inputMode="decimal" defaultValue={decimal(c?.lunchPricePaise)}
          placeholder={decimal(workspace.settings.lunchPricePaise)} /></Field>
        <Field label="Dinner price (₹)"><input name="dinner" inputMode="decimal" defaultValue={decimal(c?.dinnerPricePaise)}
          placeholder={decimal(workspace.settings.dinnerPricePaise)} /></Field>
      </div>
      <small>Leave custom prices blank to use business defaults.</small>
      <Field label="Notes"><textarea name="notes" defaultValue={c?.notes} rows={2} /></Field>
    </Editor>}
  </Action>;
}

export function CustomerActions({ customer: c, compact }: { customer: Customer; compact?: boolean }) {
  const { workspace } = useReady();
  const active = c.status === "active";
  const action = active ? "Archive" : "Restore";
  return <>
    <CustomerForm customer={c} compact={compact} />
    <Action label={action} iconOnly={compact} icon={active ? <Archive /> : <ArchiveRestore />}>{close =>
      <Editor title={action + " customer?"} close={close} submit={action} success={active ? "Customer archived" : "Customer restored"}
        build={() => ({ type: "customerStatus", id: c.id, status: active ? "archived" : "active" })}>
        <p>{c.name}</p><p>{active ? "New orders and recurring generation will stop. Existing orders, payments and balances stay in history." :
          "New orders and active schedules will be available again. No missed days will be generated."}</p>
      </Editor>}</Action>
    {deletable(workspace, c) && <Action label="Delete" className="danger" iconOnly={compact} icon={<Trash2 />}>{close =>
      <Editor title="Permanently delete customer?" close={close} submit="Delete permanently" danger success="Customer deleted"
        build={() => ({ type: "deleteCustomer", id: c.id, confirmed: true })}>
        <p>{c.name} has no history or opening balance. Deleting this contact cannot be undone.</p>
      </Editor>}</Action>}
  </>;
}

export function Directory() {
  const { workspace, today } = useReady();
  const [query, search] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("name");
  const accounts = useMemo(() => customerAccounts(workspace, today), [workspace, today]);
  const rows = accounts.filter(({ customer, balance, status }) => matches(customer, query) &&
    (!filter || customer.status === filter || status === filter || (filter === "outstanding" && balance > 0)));
  rows.sort((a, b) => {
    if (sort === "balance") return b.balance - a.balance;
    if (sort === "date") return (a.customer.dueDate ?? "z").localeCompare(b.customer.dueDate ?? "z");
    if (sort === "recent") return b.customer.createdAt.localeCompare(a.customer.createdAt);
    return a.customer.name.localeCompare(b.customer.name);
  });
  return <>
    <div className="heading"><h1>Customers</h1><CustomerForm /></div>
    <div className="toolbar">
      <SearchBox value={query} onChange={search} />
      <Filter label="Customer status" value={filter} onChange={setFilter} options={{ "": "All customers", active: "Active",
        archived: "Archived", outstanding: "Outstanding", overdue: "Overdue", settled: "Settled", advance: "Advance credit" }} />
      <Filter label="Sort customers" value={sort} onChange={setSort} options={{ name: "Name A–Z", balance: "Highest balance", date: "Earliest due", recent: "Newest first" }} />
      <small>{rows.length} customers</small>
    </div>
    <Table columns={["Customer", "Phone", "Collection date", "Status", "#Balance", "Actions"]} empty="No matching customers">
      {rows.map(({ customer: c, balance, status }) => [
        <div key={c.id}><CustomerLink customer={c} />{c.status === "archived" && <small>Archived</small>}</div>,
        c.phone, dateText(c.dueDate), <Badge key="state" status={status} />, money(balance),
        <div className="actions" key={c.id}>
          {balance > 0 && <Message id={c.id} compact />}
          <RecordPayment customer={c} compact /><CustomerActions customer={c} compact />
        </div>,
      ])}
    </Table>
  </>;
}
