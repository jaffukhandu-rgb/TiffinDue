"use client";

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from "react";
import { metrics } from "@/lib/billing";
import { businessDate, untilNextBusinessDay } from "@/lib/dates";
import { LocalWorkspace, workspaceKey } from "@/services/local-storage";
import type { Command, WorkspaceRepository } from "@/services/repository";
import type { Workspace } from "@/types";

type State = {
  status: "initializing" | "ready" | "error";
  saveStatus: "idle" | "saving" | "saved" | "error";
  workspace: Workspace | null;
  today: string;
  error: string | null;
};

type Context = State & {
  metrics: ReturnType<typeof metrics> | null;
  execute: (command: Command) => Promise<Workspace>;
  backup: () => Promise<string>;
  readCurrent: () => Promise<Workspace>;
  preview: WorkspaceRepository["preview"];
  refresh: () => Promise<void>;
};

const WorkspaceContext = createContext<Context | null>(null);

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Missing WorkspaceProvider");
  return value;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Workspace operation failed";
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({
    status: "initializing", saveStatus: "idle", workspace: null, today: "", error: null,
  });
  const repository = useRef<WorkspaceRepository | null>(null);
  const busy = useRef(false);
  const loaded = useRef(false);
  const previousDay = useRef("");

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const repo = repository.current ??= new LocalWorkspace(window.localStorage);
      const today = businessDate(new Date());
      let workspace = loaded.current ? await repo.load() : await repo.initialize();
      if (loaded.current && today !== previousDay.current) {
        workspace = await repo.execute({ type: "generate" }, workspace.revision);
      }
      loaded.current = true;
      previousDay.current = today;
      setState({ status: "ready", saveStatus: "idle", workspace, today, error: null });
    } catch (error) {
      setState((s) => ({ ...s, status: "error", error: message(error) }));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void refresh();
        schedule();
      }, untilNextBusinessDay(new Date()) + 50);
    }
    function wake() {
      if (document.visibilityState === "visible") {
        if (previousDay.current !== businessDate(new Date())) void refresh();
        schedule();
      }
    }
    function storage(event: StorageEvent) {
      if (event.key === workspaceKey || event.key === null) void refresh();
    }
    void refresh();
    schedule();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("storage", storage);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("storage", storage);
    };
  }, [refresh]);

  const { workspace, today, status } = state;
  const ready = useCallback(() => {
    if (!repository.current || !workspace || status !== "ready") throw new Error("Workspace unavailable");
    return { repo: repository.current, revision: workspace.revision };
  }, [workspace, status]);

  const execute = useCallback(async (command: Command) => {
    const { repo, revision } = ready();
    if (busy.current) throw new Error("Workspace operation already in progress");
    busy.current = true;
    setState((s) => ({ ...s, saveStatus: "saving", error: null }));
    try {
      const next = await repo.execute(command, revision);
      setState((s) => ({ ...s, workspace: next, saveStatus: "saved" }));
      return next;
    } catch (error) {
      setState((s) => ({ ...s, saveStatus: "error", error: message(error) }));
      throw error;
    } finally {
      busy.current = false;
    }
  }, [ready]);

  const summary = useMemo(() => workspace ? metrics(workspace, today) : null, [workspace, today]);
  const value = useMemo<Context>(() => ({
    ...state, metrics: summary, execute, refresh,
    readCurrent: async () => ready().repo.load(),
    backup: async () => {
      const { repo, revision } = ready();
      return repo.backup(revision);
    },
    preview: async (json) => ready().repo.preview(json),
  }), [state, summary, execute, refresh, ready]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
