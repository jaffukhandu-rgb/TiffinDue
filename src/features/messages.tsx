"use client";

import { MessageCircle } from "lucide-react";
import { orderConfirmation, paymentReminder } from "@/lib/whatsapp";
import { Button, Dialog } from "@/components/ui/controls";
import { Action, useReady } from "@/components/ui/forms";
import { toast } from "sonner";
import type { Workspace } from "@/types";

export function Message({ id, order = false, compact = false }: { id: string; order?: boolean; compact?: boolean }) {
  const { workspace, readCurrent, refresh } = useReady();
  const build = (w: Workspace) => order ? orderConfirmation(w, id) : paymentReminder(w, id);
  const label = order ? "Order confirmation" : "Remind";
  return <Action label={label} icon={<MessageCircle />} iconOnly={compact}>{close => {
    const { message, url } = build(workspace);
    return <Dialog title="WhatsApp preview" close={close}>
      <div className="pad stack"><p className="preview">{message}</p>
        {!url && <p>Preview only — fictional contact. WhatsApp is disabled for demo customers.</p>}
        <small>Review the message before opening WhatsApp. You decide whether to send it.</small>
      </div>
      <div className="foot"><Button onClick={async () => {
        try { await navigator.clipboard.writeText(message); toast.success("Message copied"); }
        catch { toast.error("Copy unavailable. Select the preview text to copy."); }
      }}>Copy message</Button>
        <Button className="primary" disabled={!url} onClick={async () => {
          try {
            const current = build(await readCurrent());
            if (current.url && current.url === url) {
              window.open(current.url, "_blank", "noopener,noreferrer");
              return;
            }
          } catch {
            // Storage failure, cancelled order or a balance that is no longer due.
          }
          close();
          await refresh();
          toast.error("Could not verify the message. Review the latest records and try again.");
        }}>Open WhatsApp</Button></div>
    </Dialog>;
  }}</Action>;
}
