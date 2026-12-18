import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/providers/workspace-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "TiffinDue",
  description: "Manage tiffin orders and customer payments.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="bg-canvas font-sans text-sm text-foreground">
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
