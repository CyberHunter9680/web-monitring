import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PageTransition } from "@/components/layout/page-transition";
import { SiteShell } from "@/components/layout/site-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShieldScope AI",
  description: "AI-powered high-risk website detection and reporting platform."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <SiteShell>
            <PageTransition>{children}</PageTransition>
          </SiteShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
