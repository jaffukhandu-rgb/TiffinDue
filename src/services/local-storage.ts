import { demoData } from "@/data/demo-data";
import { businessDate } from "@/lib/dates";
import { parseWorkspace, readJson } from "@/lib/validation";
import type { Workspace } from "@/types";
import { exportBackup, previewBackup } from "./backup";
import { applyCommand, type Command, type WorkspaceRepository } from "./repository";

export const workspaceKey = "tiffindue:workspace:v1";
type StoragePort = Pick<Storage, "getItem" | "setItem">;

export class RevisionConflict extends Error {
  constructor() {
    super("Workspace changed. Refresh and review before submitting again.");
  }
}

export class LocalWorkspace implements WorkspaceRepository {
  constructor(
    private storage: StoragePort,
    private clock: () => Date = () => new Date(),
  ) {}

  private read() {
    try {
      return this.storage.getItem(workspaceKey);
    } catch (cause) {
      throw new Error("Browser storage unavailable. Check site permissions.", { cause });
    }
  }

  private current(raw: string | null, expected?: number) {
    if (raw === null) throw new Error("Saved workspace missing. Check storage before continuing.");
    const w = parseWorkspace(readJson(raw));
    if (expected !== undefined && w.revision !== expected) throw new RevisionConflict();
    return w;
  }

  private commit(before: string | null, draft: Workspace) {
    const next = parseWorkspace(draft);
    const json = JSON.stringify(next);
    if (this.read() !== before) throw new RevisionConflict();
    try {
      this.storage.setItem(workspaceKey, json);
    } catch (cause) {
      throw new Error("Save failed. Check browser storage space and permissions.", { cause });
    }
    return next;
  }

  async initialize() {
    const raw = this.read();
    const now = this.clock();
    const w = raw === null ? demoData(businessDate(now)) : this.current(raw);
    const count = w.orders.length;
    applyCommand(w, { type: "generate" }, now);
    if (raw !== null && count === w.orders.length) return w;
    w.revision++;
    return this.commit(raw, w);
  }

  async load() {
    return this.current(this.read());
  }

  async execute(command: Command, expectedRevision: number) {
    const raw = this.read();
    const w = this.current(raw, expectedRevision);
    const count = w.orders.length;
    const draft = applyCommand(w, command, this.clock());
    if (command.type === "generate" && count === draft.orders.length) return w;
    draft.revision = w.revision + 1;
    return this.commit(raw, draft);
  }

  async backup(expectedRevision: number) {
    return exportBackup(this.current(this.read(), expectedRevision), this.clock());
  }

  async preview(json: string) {
    return previewBackup(json);
  }
}
