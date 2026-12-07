import type { Metadata } from "next";
import "./globals.css";
import { AppThemeProvider } from "./providers";
import { Toaster } from "react-hot-toast";
import InstallPwa from "@/components/InstallPwa";

export const dynamic = "force-dynamic";

// EDIT SITE TITLE, DESCRIPTION AND FAVICON/ICONS PATH DIRECTLY HERE:
export const metadata: Metadata = {
  title: "Time-N-Trace",
  description: "Time and attendance tracking system",
  manifest: "/manifest.json",
  icons: {
    icon: "/tnt logos/inforica.png", // Path to the new favicon file in public directory
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      {/* body just hooks into background / foreground tokens */}
      <body className="min-h-screen bg-background text-foreground" suppressHydrationWarning>
        <AppThemeProvider>
          {children}
          <Toaster position="top-right" />
          <InstallPwa />
        </AppThemeProvider>
      </body>
    </html>
  );
}
