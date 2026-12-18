"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ThemeSwitch } from "@/components/layout/shell";
import { Button, Field } from "@/components/ui/controls";
import { errorText, useReady } from "@/components/ui/forms";
import { decimal, toPaise } from "@/lib/formatting";
import { BackupControls } from "./backup-controls";

function BusinessForm() {
  const { workspace, execute, saveStatus } = useReady();
  const { settings } = workspace;
  const [error, setError] = useState("");
  return <form className="stack" onSubmit={async e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (name: string) => String(data.get(name)).trim();
    try {
      await execute({ type: "settings", data: {
        businessName: read("business"), contact: read("contact") || undefined,
        lunchPricePaise: toPaise(read("lunch")), dinnerPricePaise: toPaise(read("dinner")),
      } });
      setError("");
      toast.success("Business settings saved");
    } catch (err) { setError(errorText(err)); }
  }}>
    <div className="pair">
      <Field label="Business name"><input required name="business" defaultValue={settings.businessName} /></Field>
      <Field label="Contact (optional)"><input name="contact" defaultValue={settings.contact} /></Field>
      <Field label="Default lunch price (₹)"><input inputMode="decimal" name="lunch" defaultValue={decimal(settings.lunchPricePaise)} required /></Field>
      <Field label="Default dinner price (₹)"><input inputMode="decimal" name="dinner" defaultValue={decimal(settings.dinnerPricePaise)} required /></Field>
    </div>
    <small>Price changes apply to new orders only. Customer and order overrides take priority.</small>
    {error && <p className="alert" role="alert">{error}</p>}
    <div><Button className="primary" type="submit" disabled={saveStatus === "saving"}>Save changes</Button></div>
  </form>;
}

export function Settings() {
  const { workspace } = useReady();
  const s = workspace.settings;
  return <main className="preferences">
    <h1>Settings</h1>
    <section><h2>Business preferences</h2>
      <BusinessForm key={JSON.stringify([s.businessName, s.contact, s.lunchPricePaise, s.dinnerPricePaise])} />
    </section>
    <section><h2>Appearance</h2><div className="row"><ThemeSwitch /><small>Light, dark or system</small></div></section>
    <section><div><h2>Data management</h2><p className="hint">Back up regularly and before switching devices or clearing browser data.</p></div>
      <BackupControls /></section>
    <section><h2>About TiffinDue</h2>
      <div className="stack"><p>This local demo stores records in this browser on this site only. There is no sign-in or cloud sync. Keep a private copy of your backups.</p>
        <p>All seeded contacts are fictional. WhatsApp previews use click-to-chat for real contacts. Messages are never sent automatically.</p>
      </div>
    </section>
  </main>;
}
