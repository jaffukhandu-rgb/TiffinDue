"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ZodError } from "zod";
import Link from "next/link";
import { useWorkspace } from "@/providers/workspace-provider";
import { matches } from "@/lib/customers";
import type { Customer, Workspace } from "@/types";
import type { Command } from "@/services/repository";
import { Button, Dialog, Field } from "./controls";

export type Close = () => void;

export function useReady() {
  const state = useWorkspace();
  if (!state.workspace || !state.metrics) throw new Error("Workspace not initialized");
  return { ...state, workspace: state.workspace, metrics: state.metrics };
}

export function errorText(error: unknown) {
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return [issue.path.at(-1), issue.message].filter(Boolean).join(" · ");
  }
  return error instanceof Error ? error.message : "Unable to complete the action.";
}

export function Action({ label, children, icon, className = "", iconOnly, disabled }: {
  label: string; children: (close: Close) => ReactNode; icon?: ReactNode; className?: string;
  iconOnly?: boolean; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <><Button aria-label={label} title={label} disabled={disabled}
    className={className + (iconOnly ? " quiet icon" : "")} onClick={() => setOpen(true)}>
    {icon}{!iconOnly && label}</Button>{open && children(() => setOpen(false))}</>;
}

export function Editor({ title, close, children, submit, build, success, danger, after }: {
  title: string; close: Close; children: ReactNode; submit: string; success: string;
  build: (form: FormData) => Command; danger?: boolean; after?: (w: Workspace) => void;
}) {
  const { execute, workspace, saveStatus, status, refresh } = useReady();
  const [revision] = useState(workspace.revision);
  const [problem, setProblem] = useState("");
  const lock = useRef(false);
  const saving = saveStatus === "saving";
  const stale = workspace.revision !== revision;
  return <Dialog title={title} close={() => { if (!lock.current) close(); }}>
    <form onSubmit={async e => {
      e.preventDefault();
      if (lock.current || stale) return;
      lock.current = true;
      try {
        const result = await execute(build(new FormData(e.currentTarget)));
        close();
        toast.success(success);
        after?.(result);
      } catch (err) {
        setProblem(errorText(err));
      } finally { lock.current = false; }
    }}>
      <div className="pad stack">
        {children}
        {stale && <p role="alert" className="alert">Records changed while this form was open. Close and review the latest values before trying again.</p>}
        {problem && <p role="alert" className="alert">{problem}</p>}
        {(status === "error" || saveStatus === "error") && <Button onClick={refresh}>Refresh saved data</Button>}
      </div>
      <div className="foot"><Button onClick={close} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving || stale || status !== "ready"} className={danger ? "danger" : "primary"}>
          {saving ? "Saving…" : submit}</Button></div>
    </form>
  </Dialog>;
}

export function CustomerLink({ customer }: { customer: Customer }) {
  return <Link className="name" href={"/customers/" + customer.id}>{customer.name}</Link>;
}

export function CustomerPicker({ id, select, all = false }: {
  id: string; select: (id: string) => void; all?: boolean;
}) {
  const { workspace } = useReady();
  const [query, setQuery] = useState("");
  const eligible = workspace.customers.filter(c => all || c.status === "active");
  const current = eligible.find(c => c.id === id);
  const results = eligible.filter(c => matches(c, query)).slice(0, 8);
  return <div>
    {current ? <div className="row justify-between"><div><strong>{current.name}</strong><small>{current.phone}</small></div>
      <Button onClick={() => { select(""); setQuery(""); }}>Change customer</Button></div> :
      <><Field label="Customer"><input type="search" value={query} placeholder="Search name or phone"
        onChange={e => setQuery(e.target.value)} /></Field>
        <div className="choices">{results.map(c => <Button key={c.id} className="quiet" onClick={() => select(c.id)}>
          {c.name} · {c.phone}{c.status === "archived" && " (archived)"}</Button>)}
          {!results.length && <small>No matching customers</small>}</div></>}
  </div>;
}

export function needed(id: string) {
  if (!id) throw new Error("Choose a customer from the search results.");
  return id;
}
