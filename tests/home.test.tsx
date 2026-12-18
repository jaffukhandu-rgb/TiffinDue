import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Home from "@/app/page";
import { WorkspaceProvider } from "@/providers/workspace-provider";
import { Kitchen, Summary } from "@/features/overview";
import { metrics } from "@/lib/billing";
import { kitchen } from "@/lib/kitchen";
import { fixture, today, order, payment, setup, now } from "./fixtures";

it("renders the overview heading without reading browser storage before hydration", () => {
  const html = renderToStaticMarkup(<WorkspaceProvider><Home /></WorkspaceProvider>);
  expect(html).toContain("<h1>Overview</h1>");
  expect(html).not.toContain("₹");
});

it("renders real receivables, collections and meal progress without cancelled or prior-day meals", () => {
  const workspace = fixture();
  workspace.orders.push(
    order,
    { ...order, id: "later", status: "pending", quantity: 3 },
    { ...order, id: "dinner", meal: "dinner", status: "pending", quantity: 1 },
    { ...order, id: "void", status: "cancelled", quantity: 16 },
    { ...order, id: "older", status: "pending", date: "2026-12-17", quantity: 10 },
  );
  workspace.payments.push(payment);
  expect(kitchen(workspace, today)).toEqual({
    lunch: { pending: 3, delivered: 2 }, dinner: { pending: 1, delivered: 0 },
  });
  const html = renderToStaticMarkup(<>
    <Summary data={metrics(workspace, today)} />
    <Kitchen workspace={workspace} today={today} />
  </>);
  expect(html).toContain("₹101");
  expect(html).toContain("₹50");
  expect(html).toContain("<strong>6</strong>");
  expect(html).toContain("4 pending");
  expect(html).toContain('aria-label="Lunch delivered" value="2" max="5"');
  expect(html).toContain('aria-label="Dinner delivered" value="0" max="1"');
});

it("keeps backup confirmation separate from generating and validating the export", async () => {
  const { repo } = setup();
  const original = await repo.load();
  const file = await repo.backup(original.revision);
  const checked = await repo.preview(file);
  expect(await repo.load()).toEqual(original);
  expect(checked.workspace.settings.lastBackupAt).toBeUndefined();
  const confirmed = await repo.execute({ type: "backupSaved", exportedAt: checked.exportedAt }, original.revision);
  expect(confirmed.settings.lastBackupAt).toBe(now);
});
