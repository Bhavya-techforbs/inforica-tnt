"use client";

import { ThemeProvider } from "next-themes";
import { UserProvider } from "@/components/UserProvider";
import { UnsavedChangesProvider } from "@/components/UnsavedChangesProvider";
import { useEffect } from "react";

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // When someone opens the web app in a new session/window, default to light theme
    const hasVisitedSession = sessionStorage.getItem("app_session_initialized");
    if (!hasVisitedSession) {
      sessionStorage.setItem("app_session_initialized", "true");
      localStorage.setItem("theme", "light");
      document.documentElement.setAttribute("data-theme", "light");
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => console.log("Service Worker registered successfully with scope:", reg.scope))
        .catch((err) => console.error("Service Worker registration failed:", err));
    }
  }, []);

  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      themes={["light", "dark"]}
    >
      <UserProvider>
        <UnsavedChangesProvider>{children}</UnsavedChangesProvider>
      </UserProvider>
    </ThemeProvider>
  );
}
