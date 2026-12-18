"use client";

import Link from "next/link";
import { ArrowUpRight, Moon, Sun, Wallet, Users, Utensils, Banknote } from "lucide-react";
import { meals } from "@/lib/models";
import { kitchen } from "@/lib/kitchen";
import { dateText, money } from "@/lib/formatting";
import type { metrics } from "@/lib/billing";
import type { Workspace } from "@/types";
import { useWorkspace } from "@/providers/workspace-provider";
import { CustomerForm } from "./customers";
import { RecordPayment } from "./record-payment";
import { NewOrder } from "./orders";
import { Collections } from "./collections";

export function Summary({ data }: { data: ReturnType<typeof metrics> }) {
  const { quantities } = data;
  return <section className="strip overview-metrics" aria-label="Today's summary">
    <div><span><Wallet />Outstanding balance</span><strong>{money(data.receivablesPaise)}</strong>
      <small className={data.overduePaise ? "danger" : ""}>{money(data.overduePaise)} overdue</small></div>
    <div><span><Banknote />Net collections</span><strong>{money(data.collectionsPaise)}</strong>
      <small>Today, after reversals</small></div>
    <div><span><Users />Active customers</span><strong>{data.activeCustomers}</strong>
      <small>{data.recurringCustomers} recurring</small></div>
    <div><span><Utensils />Today’s meals</span><strong>{quantities.delivered + quantities.pending}</strong>
      <small>{quantities.pending} pending</small></div>
  </section>;
}

export function Kitchen({ workspace, today }: { workspace: Workspace; today: string }) {
  const counts = kitchen(workspace, today);
  return <section aria-label="Kitchen operations" className="kitchen">
    <div className="row justify-between">
      <h2>Kitchen operations</h2>
      <Link className="btn quiet" href="/orders">View orders <ArrowUpRight /></Link>
    </div>
    <div className="meals">
      {meals.map(meal => {
        const { delivered, pending } = counts[meal];
        const total = delivered + pending;
        const title = meal === "lunch" ? "Lunch" : "Dinner";
        return <div key={meal}>
          <div className="row justify-between">
            <h3 className="row">{meal === "lunch" ? <Sun size={17} /> : <Moon size={17} />}{title} <b>{total}</b></h3>
            <span>{delivered} delivered <span aria-hidden="true">·</span> {pending} pending</span>
          </div>
          <progress aria-label={title + " delivered"} value={delivered} max={total || 1} />
        </div>;
      })}
    </div>
  </section>;
}

export function Overview() {
  const { workspace, metrics, today } = useWorkspace();
  return <main className="overview">
    <div className="heading">
      <div><h1>Overview</h1>{today && <p className="business-date">
        {new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" }).format(new Date(today))}, {dateText(today)}
      </p>}</div>
      {workspace && <div className="row quick">
        <CustomerForm secondary /><NewOrder date={today} /><RecordPayment />
      </div>}
    </div>
    {workspace && metrics && <>
      <Summary data={metrics} />
      <Kitchen workspace={workspace} today={today} />
      <Collections compact />
    </>}
  </main>;
}
