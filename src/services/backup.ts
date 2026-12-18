import { z } from "zod";
import { timestamp } from "@/lib/models";
import { parseWorkspace, readJson } from "@/lib/validation";
import type { Workspace } from "@/types";

const envelope = z.strictObject({ exportedAt: timestamp, workspace: z.unknown() });

export function exportBackup(workspace: Workspace, now: Date) {
  return JSON.stringify({ exportedAt: now.toISOString(), workspace: parseWorkspace(workspace) }, null, 2);
}

// Preview is read-only. Restoration revalidates the original JSON on confirmation.
export function previewBackup(json: string) {
  const { exportedAt, workspace } = envelope.parse(readJson(json));
  return { exportedAt, workspace: parseWorkspace(workspace) };
}
