import type { Workspace } from "@/types";

export function kitchen(workspace: Workspace, date: string) {
  const counts = {
    lunch: { pending: 0, delivered: 0 },
    dinner: { pending: 0, delivered: 0 },
  };
  for (const order of workspace.orders) {
    if (order.date === date && order.status !== "cancelled") {
      counts[order.meal][order.status] += order.quantity;
    }
  }
  return counts;
}
