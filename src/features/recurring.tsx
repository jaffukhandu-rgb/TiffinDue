"use client";

import { useState } from "react";
import { Pause, Pencil, Play, Plus, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Field, SearchBox, Table } from "@/components/ui/controls";
import { Action, CustomerLink, CustomerPicker, Editor, errorText, needed, useReady, type Close } from "@/components/ui/forms";
import { unitPrice } from "@/lib/billing";
import { matches } from "@/lib/customers";
import { meals } from "@/lib/models";
import { dateText, decimal, money, optionalPrice } from "@/lib/formatting";
import type { Meal, Schedule } from "@/types";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ScheduleEditor({ schedule, close, initialId }: { schedule?: Schedule; close: Close; initialId?: string }) {
  const { today, workspace } = useReady();
  const [id, choose] = useState(schedule?.customerId ?? initialId ?? "");
  const c = workspace.customers.find(c => c.id === id);
  return <Editor title={schedule ? "Edit schedule" : "New schedule"} close={close} submit="Save schedule"
    success="Schedule saved. Use Generate today to add eligible orders."
    build={form => {
      needed(id);
      const item = (meal: Meal) => {
        const quantity = Number(form.get(meal));
        return quantity ? { quantity, unitPricePaise: optionalPrice(String(form.get(meal + "Price"))) } : undefined;
      };
      const weekdays = form.getAll("weekday").map(Number);
      if (!weekdays.length) throw new Error("Select at least one weekday.");
      const data = { weekdays, startDate: String(form.get("date")), lunch: item("lunch"), dinner: item("dinner") };
      if (!data.lunch && !data.dinner) throw new Error("Choose a positive quantity for at least one meal.");
      return schedule ? { type: "editSchedule", id: schedule.id, data } : { type: "createSchedule", customerId: id, data };
    }}>
    {schedule ? <strong>{c?.name}</strong> : <CustomerPicker id={id} select={choose} />}
    <Field label="Start date"><input type="date" name="date" defaultValue={schedule?.startDate ?? today} required /></Field>
    <fieldset><legend className="hint">Delivery days</legend>
      <div className="days">{days.map((day, index) => <label key={day}>{day}
        <input type="checkbox" name="weekday" value={index} defaultChecked={schedule?.weekdays.includes(index)} /></label>)}</div></fieldset>
    {meals.map(meal => <div className="pair" key={meal}>
      <Field label={meal === "lunch" ? "Lunch quantity" : "Dinner quantity"}>
        <input type="number" name={meal} min="0" step="1" defaultValue={schedule?.[meal]?.quantity ?? 0} /></Field>
      <Field label="Custom price (₹)"><input inputMode="decimal" name={meal + "Price"}
        placeholder={c ? decimal(unitPrice(workspace.settings, c, meal)) : "Default"}
        defaultValue={decimal(schedule?.[meal]?.unitPricePaise)} /></Field>
    </div>)}
    <small>Use zero to skip a meal. Leave prices blank to follow customer or business pricing. Existing orders stay unchanged.</small>
  </Editor>;
}

export function NewSchedule({ id }: { id?: string }) {
  return <Action label="New schedule" className="primary" icon={<Plus />}>{close =>
    <ScheduleEditor close={close} initialId={id} />}</Action>;
}

export function Generate() {
  const { execute, workspace, saveStatus } = useReady();
  return <Button disabled={saveStatus === "saving"} onClick={async () => {
    try {
      const next = await execute({ type: "generate" });
      const count = next.orders.length - workspace.orders.length;
      toast.success(count ? "Pending orders created · " + count : "No new eligible orders today");
    } catch (err) { toast.error(errorText(err)); }
  }}><Repeat2 />Generate today</Button>;
}

export function Schedules({ rows }: { rows: Schedule[] }) {
  const { workspace } = useReady();
  return <Table columns={["Customer", "Weekdays", "Lunch", "Dinner", "Starts", "Status", "Actions"]} empty="No recurring schedules">
    {rows.map(s => {
      const c = workspace.customers.find(c => c.id === s.customerId)!;
      const active = s.status === "active";
      const action = active ? "Pause" : "Resume";
      return [
        <div key={s.id}><CustomerLink customer={c} />{c.status === "archived" && <small>Archived</small>}</div>,
        s.weekdays.length === 7 ? "Daily" : days.filter((_, i) => s.weekdays.includes(i)).join(" · "),
        ...meals.map(meal => <span key={meal}><span className="mobile-label">{meal} </span>
          {s[meal] ? s[meal].quantity + " × " + money(unitPrice(workspace.settings, c, meal, s[meal].unitPricePaise)) : "—"}</span>),
        dateText(s.startDate), <Badge key="status" status={s.status} />,
        <div key={s.id} className="actions">
          <Action label="Edit schedule" iconOnly icon={<Pencil />}>{close => <ScheduleEditor schedule={s} close={close} />}</Action>
          <Action label={action} icon={active ? <Pause /> : <Play />}>{close =>
            <Editor title={action + " schedule?"} close={close} submit={action} success={active ? "Schedule paused" : "Schedule resumed. Use Generate today for new orders."}
              build={() => ({ type: "scheduleStatus", id: s.id, status: active ? "paused" : "active" })}>
              <p>{c.name} · Existing orders will stay unchanged. {active ? "No new orders will be generated while paused." : "Use Generate today to add eligible pending orders."}</p>
            </Editor>}</Action>
        </div>,
      ];
    })}
  </Table>;
}

export function Recurring() {
  const { workspace } = useReady();
  const [query, search] = useState("");
  const ids = new Set(workspace.customers.filter(c => matches(c, query)).map(c => c.id));
  return <>
    <div className="heading"><h1>Recurring orders</h1><div className="row"><Generate /><NewSchedule /></div></div>
    <p className="hint">Eligible orders start as pending and are billed only on delivery. After adding or resuming a schedule, use Generate today.</p>
    <div className="toolbar"><SearchBox value={query} onChange={search} /></div>
    <Schedules rows={workspace.schedules.filter(s => ids.has(s.customerId)).reverse()} />
  </>;
}
