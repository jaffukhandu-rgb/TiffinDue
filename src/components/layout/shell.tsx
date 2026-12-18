"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { ChevronRight, Ellipsis, House, Monitor, Moon, PanelLeft, Repeat2, Settings,
  Sun, Users, Utensils, Wallet, ClipboardList, HardDrive } from "lucide-react";
import { Toaster, toast } from "sonner";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button, Dialog, Empty } from "@/components/ui/controls";

const pages = [
  ["/", "Overview", House], ["/customers", "Customers", Users], ["/orders", "Orders", ClipboardList],
  ["/payments", "Payments", Wallet], ["/recurring", "Recurring orders", Repeat2], ["/settings", "Settings", Settings],
] as const;
export type Theme = "light" | "dark" | "system";
const Appearance = createContext<{ theme: Theme; choose: (value: Theme) => void } | null>(null);

export function ThemeSwitch() {
  const { theme, choose } = useContext(Appearance)!;
  return <div className="themes" role="group" aria-label="Appearance">
    {([["light", Sun], ["dark", Moon], ["system", Monitor]] as const).map(([value, Icon]) =>
      <button key={value} title={value + " theme"} aria-label={value + " theme"}
        aria-pressed={theme === value} onClick={() => choose(value)}><Icon size={16} /></button>)}
  </div>;
}

function preference(key: string, value: string) {
  document.cookie = "td-" + key + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
}

export function Shell({ children, initialTheme, collapsed }: {
  children: ReactNode; initialTheme: Theme; collapsed: boolean;
}) {
  const { workspace, status, error, saveStatus, refresh } = useWorkspace();
  const path = usePathname();
  const [small, setSmall] = useState(collapsed);
  const [more, setMore] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const current = pages.find(([url]) => path === url || path.startsWith(url + "/")) ?? pages[0];
  function choose(value: Theme) {
    document.documentElement.dataset.theme = value;
    preference("theme", value);
    setTheme(value);
    toast.success(value[0].toUpperCase() + value.slice(1) + " theme selected");
  }
  function item([href, name, Icon]: typeof pages[number], mobile = false) {
    return <Link key={href} href={href} onClick={() => setMore(false)} title={name}
      aria-current={current[0] === href ? "page" : undefined}>
      <Icon size={18} /><span>{mobile && href === "/" ? "Home" : name}</span></Link>;
  }
  const profile = path.startsWith("/customers/");
  return <Appearance.Provider value={{ theme, choose }}>
    <div className={small ? "frame narrow" : "frame"}>
      <aside>
        <Link href="/" className="brand" aria-label="TiffinDue"><b><Utensils size={18} /></b><span>TiffinDue</span></Link>
        <nav aria-label="Workspace">{pages.map(page => item(page))}</nav>
        <div className="device" title="Local workspace · Demo mode"><HardDrive size={18} />
          <span>Local workspace<small>Demo mode</small></span></div>
      </aside>
      <header className="topbar">
        <Button className="quiet icon collapse-nav" aria-label={small ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => { preference("small", String(!small)); setSmall(!small); }}><PanelLeft /></Button>
        <div className="crumb"><Link href="/">Workspace</Link><ChevronRight size={14} />
          <Link href={current[0]}>{current[1]}</Link>{profile && <><ChevronRight size={14} />Profile</>}</div>
        <Link className="mobile-brand" href="/"><Utensils size={18} />TiffinDue</Link>
        <span className="local">Local demo</span>
        <span className={"save " + saveStatus} role="status">{saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "Saved" : ""}</span>
        <ThemeSwitch />
      </header>
      <div className="content">
        {(status === "error" || saveStatus === "error") && <div role="alert" className="alert">
          {error?.slice(0, 300)} <Button onClick={refresh}>Reload workspace</Button></div>}
        {workspace ? children : status === "initializing" ? <Empty>Loading workspace…</Empty> : null}
      </div>
      <nav aria-label="Mobile navigation" className="bottom">
        {pages.slice(0, 4).map(page => item(page, true))}
        <button aria-expanded={more} className={["/recurring", "/settings"].includes(path) ? "selected" : ""}
          onClick={() => setMore(true)}><Ellipsis size={19} />More</button>
      </nav>
      {more && <Dialog title="More" close={() => setMore(false)}><nav className="pad">{pages.slice(4).map(page => item(page))}</nav></Dialog>}
      <Toaster theme={theme} position="top-center" duration={2300} />
    </div>
  </Appearance.Provider>;
}
