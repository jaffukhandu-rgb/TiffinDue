"use client";

import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Inbox, Search, X } from "lucide-react";

export function Button({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={"btn " + className} {...props} />;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field">{label}{children}</label>;
}

export function SearchBox({ value, onChange, placeholder = "Search name or phone" }: {
  value: string; onChange: (value: string) => void; placeholder?: string;
}) {
  return <div className="searchbox"><Search size={16} />
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value}
      onChange={e => onChange(e.target.value)} /></div>;
}

export function Filter({ label, value, options, onChange }: {
  label: string; value: string; options: Record<string, string>; onChange: (value: string) => void;
}) {
  return <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
    {Object.entries(options).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
  </select>;
}

export function Tabs({ value, options, onChange }: {
  value: string; options: Record<string, string>; onChange: (value: string) => void;
}) {
  return <div className="tabs">{Object.entries(options).map(([key, title]) =>
    <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{title}</button>)}</div>;
}

export function Badge({ status }: { status: string }) {
  const labels: Record<string, string> = { today: "Due today", advance: "Credit", unconfigured: "No due date" };
  return <span className={"badge " + status}>{labels[status] ?? status}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty"><Inbox size={22} />{children}</div>;
}

export function Table({ columns, children, empty = "No matching records", className }: {
  columns: string[]; children: ReactNode[][]; empty?: string; className?: string;
}) {
  if (!children.length) return <Empty>{empty}</Empty>;
  return <table className={className}><thead><tr>{columns.map(c => <th key={c} className={c.startsWith("#") ? "numeric" : ""}>{c.replace(/^#/, "")}</th>)}</tr></thead>
    <tbody>{children.map((row, i) => <tr key={i}>{row.map((cell, j) =>
      <td key={columns[j]} data-label={columns[j].replace(/^#/, "")}
        className={columns[j].startsWith("#") ? "numeric" : ""}>{cell}</td>)}</tr>)}</tbody></table>;
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); close(); }}>
    <div className="dialog-head"><h2 id={id}>{title}</h2>
      <Button className="quiet icon" aria-label="Close" onClick={close}><X /></Button>
    </div>{children}
  </dialog>;
}
