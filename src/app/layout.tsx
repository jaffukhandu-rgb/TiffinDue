import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/providers/workspace-provider";
import { cookies } from "next/headers";
import { Shell } from "@/components/layout/shell";
import "./globals.css";
import "./workspace.css";
import "./operations.css";
import "./overview.css";

export const metadata: Metadata = {
  title: "TiffinDue",
  description: "Manage tiffin orders and customer payments.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const prefs = await cookies();
  const value = prefs.get("td-theme")?.value;
  const theme = value === "light" || value === "dark" ? value : "system";
  return (
    <html lang="en" data-theme={theme} className={GeistSans.variable}>
      <body className="bg-canvas font-sans text-sm text-foreground">
        <WorkspaceProvider>
          <Shell initialTheme={theme} collapsed={prefs.get("td-small")?.value === "true"}>{children}</Shell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
