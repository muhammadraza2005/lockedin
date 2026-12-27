import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { RegisterWorker } from "@/components/install";
import { themeScript } from "@/components/theme";

export const metadata: Metadata = {
  title: { default: "LockedIn", template: "%s | LockedIn" },
  description: "Log your prayers, gym, study and habits, and watch the total climb.",
  appleWebApp: { capable: true, title: "LockedIn", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before React starts, hence the suppressed warning.
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}<RegisterWorker /></body>
    </html>
  );
}
