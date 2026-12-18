"use client";

import { MessageCircle } from "lucide-react";
import { orderConfirmation, paymentReminder } from "@/lib/whatsapp";
import { Button, Dialog } from "@/components/ui/controls";
import { Action, useReady } from "@/components/ui/forms";
import { toast } from "sonner";

export function Message({ id, order = false, compact = false }: { id: string; order?: boolean; compact?: boolean }) {
  const { workspace } = useReady();
  const build = () => order ? orderConfirmation(workspace, id) : paymentReminder(workspace, id);
  const label = order ? "Order confirmation" : "Remind";
  return <Action label={label} icon={<MessageCircle />} iconOnly={compact}>{close => {
    const { message, url } = build();
    return <Dialog title="WhatsApp preview" close={close}>
      <div className="pad stack"><p className="preview">{message}</p>
        {!url && <p>Preview only — fictional contact. WhatsApp is disabled for demo customers.</p>}
        <small>Review the message before opening WhatsApp. You decide whether to send it.</small>
      </div>
      <div className="foot"><Button onClick={async () => {
        try { await navigator.clipboard.writeText(message); toast.success("Message copied"); }
        catch { toast.error("Copy unavailable. Select the preview text to copy."); }
      }}>Copy message</Button>
        <Button className="primary" disabled={!url} onClick={() => {
          const current = build();
          if (current.url === url && current.url) window.open(current.url, "_blank", "noopener,noreferrer");
        }}>Open WhatsApp</Button></div>
    </Dialog>;
  }}</Action>;
}
