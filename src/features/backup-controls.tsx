"use client";

import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/controls";
import { Action, Editor, errorText, useReady } from "@/components/ui/forms";
import type { WorkspaceRepository } from "@/services/repository";

const stamp = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

function when(value: string) {
  return stamp.format(new Date(value)) + " IST";
}

type Restoration = Awaited<ReturnType<WorkspaceRepository["preview"]>> & { json: string; file: string };

export function BackupControls() {
  const { workspace, backup, preview, execute, saveStatus } = useReady();
  const input = useRef<HTMLInputElement>(null);
  const [download, setDownload] = useState<{ exportedAt: string; revision: number }>();
  const [pending, setPending] = useState<Restoration>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const disabled = busy || saveStatus === "saving";
  const last = workspace.settings.lastBackupAt;

  async function run(task: () => Promise<void>) {
    if (disabled) return;
    setBusy(true);
    setError("");
    try { await task(); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  }

  function exportFile() {
    return run(async () => {
      setDownload(undefined);
      const json = await backup();
      const { exportedAt, workspace: exported } = await preview(json);
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "TiffinDue-" + exportedAt.replaceAll(":", "-") + ".json";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setDownload({ exportedAt, revision: exported.revision });
    });
  }

  function inspect(file: File) {
    return run(async () => {
      setPending(undefined);
      const json = await file.text();
      const validated = await preview(json);
      setPending({ ...validated, json, file: file.name });
    });
  }

  return <div className="stack">
    <p>Last confirmed backup <strong>{last ? when(last) : "Never"}</strong></p>
    <div className="row">
      <Button disabled={disabled} onClick={exportFile}><Download />Export JSON</Button>
      <Button disabled={disabled} onClick={() => input.current?.click()}><Upload />Import JSON</Button>
      <input type="file" ref={input} hidden aria-label="Select JSON backup" accept=".json,application/json"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void inspect(file);
        }} />
    </div>
    {busy && <p role="status">Checking workspace…</p>}
    {error && <p role="alert" className="alert">{error}</p>}
    {download && <div className="preview stack">
      <p>Check that the backup from {when(download.exportedAt)} was saved on your device before confirming.</p>
      <div className="row">
        {download.revision === workspace.revision ?
          <Button disabled={disabled} onClick={() => run(async () => {
            await execute({ type: "backupSaved", exportedAt: download.exportedAt });
            setDownload(undefined);
            toast.success("Backup confirmed");
          })}>I saved the file</Button> : <p>Records changed. Export a fresh backup.</p>}
        <Button className="quiet" onClick={() => setDownload(undefined)}>Dismiss</Button>
      </div>
    </div>}
    {pending && <div className="preview stack">
      <div><h3>Validated backup · {pending.workspace.settings.businessName}</h3>
        <small>{pending.file} · {when(pending.exportedAt)} · Schema {pending.workspace.schemaVersion}</small></div>
      <div className="pair">
        <span>{pending.workspace.customers.length} customers</span><span>{pending.workspace.orders.length} orders</span>
        <span>{pending.workspace.payments.length} payment records</span><span>{pending.workspace.schedules.length} schedules</span>
      </div>
      <p className="danger">Restoring replaces all workspace records and settings. Export your current records first to keep a copy.</p>
      <div className="row">
        <Button disabled={disabled} onClick={exportFile}>Back up current data</Button>
        <Action label="Restore backup" disabled={disabled} className="danger">{close =>
          <Editor title="Replace this workspace?" submit="Confirm replacement" danger close={close}
            success="Backup restored" build={() => ({ type: "restore", confirmed: true, json: pending.json })}
            after={() => { setPending(undefined); setDownload(undefined); }}>
            <p>Replace the saved data for {workspace.settings.businessName} with {pending.file} from {when(pending.exportedAt)}?</p>
            <label className="row"><input type="checkbox" required />I understand that all current records will be replaced.</label>
          </Editor>}</Action>
        <Button className="quiet" onClick={() => setPending(undefined)}>Cancel import</Button>
      </div>
    </div>}
  </div>;
}
