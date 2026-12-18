"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge, SearchBox, Table, Tabs } from "@/components/ui/controls";
import { CustomerLink, useReady } from "@/components/ui/forms";
import { customerAccounts } from "@/lib/billing";
import { collectionRows } from "@/lib/collections";
import { dateText, money } from "@/lib/formatting";
import { Message } from "./messages";
import { RecordPayment } from "./record-payment";

const shortFilters = { all: "All dues", overdue: "Overdue", today: "Due today" };
const filters = { ...shortFilters, all: "All outstanding", upcoming: "Upcoming",
  unconfigured: "No due date", settled: "Settled", advance: "Advance credit" };

export function Collections({ compact = false }: { compact?: boolean }) {
  const { workspace, today } = useReady();
  const [filter, choose] = useState("all");
  const [query, search] = useState("");
  const accounts = useMemo(() => customerAccounts(workspace, today), [workspace, today]);
  const rows = collectionRows(accounts, filter, query);
  return <section className="queue" aria-label="Collection queue">
    {compact && <div className="row justify-between">
      <h2>Collection queue</h2>
      <Link className="btn quiet" href="/payments">View payments <ArrowUpRight /></Link>
    </div>}
    {!compact && <div className="toolbar"><SearchBox value={query} onChange={search} />
      <small>{rows.length} customers</small></div>}
    <Tabs value={filter} options={compact ? shortFilters : filters} onChange={choose} />
    <Table columns={["Customer", "Collection date", "Status", "#Balance", "Actions"]} empty="No customers in this view">
      {(compact ? rows.slice(0, 8) : rows).map(({ customer, status, balance }) => [
        <div key={customer.id}><CustomerLink customer={customer} />{customer.status === "archived" && <small>Archived</small>}</div>,
        dateText(customer.dueDate), <Badge key="state" status={status} />,
        <span key="balance" className={status === "overdue" ? "danger" : ""}>{money(balance)}</span>,
        <div key={customer.id} className="actions">{balance > 0 && <Message id={customer.id} />}
          <RecordPayment customer={customer} secondary /></div>,
      ])}
    </Table>
    {compact && rows.length > 8 && <Link className="btn quiet" href="/payments">View full collection queue <ArrowUpRight /></Link>}
  </section>;
}
