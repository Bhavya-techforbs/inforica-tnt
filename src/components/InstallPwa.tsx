"use client";

import { useEffect, useState } from "react";
import { X, Download, Smartphone, Monitor } from "lucide-react";

export default function InstallPwa() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Detect if already installed / running in standalone mode
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches 
      || (window.navigator as any).standalone === true;

    if (isStandalone) {
      return;
    }

    // Detect device type
    const ua = navigator.userAgent;
    const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    setIsMobile(mobile);

    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(ios);

    // Check if user has dismissed the prompt recently
    const isDismissedRecently = () => {
      const dismissedTime = localStorage.getItem("pwa-install-dismissed");
      if (!dismissedTime) return false;
      const elapsed = Date.now() - parseInt(dismissedTime, 10);
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
      return elapsed < SEVEN_DAYS_MS;
    };

    // Handle standard beforeinstallprompt (Android / Desktop Chrome / Edge / etc.)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);

      if (!isDismissedRecently()) {
        // Show the prompt after a 4 second delay to not interrupt initial load
        const timer = setTimeout(() => {
          setShowPrompt(true);
        }, 4000);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // For iOS Safari, we can't listen to beforeinstallprompt, but we can show instructions
    if (ios) {
      if (!isDismissedRecently()) {
        const timer = setTimeout(() => {
          setShowPrompt(true);
        }, 4000);
        return () => clearTimeout(timer);
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Show the browser install prompt
    deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`PWA install outcome: ${outcome}`);

    // We no longer need the prompt, clear it
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    // Save current timestamp to local storage for cooldown comparison
    localStorage.setItem("pwa-install-dismissed", Date.now().toString());
    setShowPrompt(false);
  };

  if (!mounted || !showPrompt) return null;

  return (
    <div className="fixed bottom-6 right-6 left-6 md:left-auto md:w-[380px] z-50 animate-slide-up">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card/90 p-5 shadow-2xl backdrop-blur-md transition-all duration-300">
        
        {/* Decorative ambient background glow */}
        <div className="absolute -top-10 -right-10 h-24 w-24 rounded-full bg-emerald-500/10 blur-xl pointer-events-none" />
        
        {/* Close button */}
        <button 
          onClick={handleDismiss}
          className="absolute top-4 right-4 text-muted hover:text-foreground transition-colors p-1 rounded-full hover:bg-accent-100"
          aria-label="Close panel"
        >
          <X size={18} />
        </button>

        <div className="flex gap-4 items-start pr-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
            {isMobile ? <Smartphone size={24} /> : <Monitor size={24} />}
          </div>
          
          <div className="flex-1">
            <h3 className="text-base font-semibold text-foreground">
              Install Time-N-Trace
            </h3>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              {isIOS 
                ? "Add our app to your home screen for quick, offline-ready tracking access."
                : "Install our app on your device for seamless attendance tracking and access."}
            </p>
          </div>
        </div>

        {isIOS ? (
          /* iOS Safari instructions */
          <div className="mt-4 border-t border-border pt-4 text-xs text-muted">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-100 font-medium text-emerald-500">1</span>
              <span>Tap the <strong>Share</strong> button at the bottom of Safari.</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-100 font-medium text-emerald-500">2</span>
              <span>Select <strong>Add to Home Screen</strong>.</span>
            </div>
            <button 
              onClick={handleDismiss}
              className="mt-4 w-full rounded-xl bg-accent-100 py-2 text-xs font-semibold text-foreground hover:bg-accent-200 transition-colors"
            >
              Got it
            </button>
          </div>
        ) : (
          /* Android / Desktop native PWA Install buttons */
          <div className="mt-4 flex gap-2">
            <button
              onClick={handleDismiss}
              className="flex-1 rounded-xl border border-border bg-transparent py-2 text-xs font-semibold text-foreground hover:bg-accent-100 transition-colors"
            >
              Later
            </button>
            <button
              onClick={handleInstallClick}
              disabled={!deferredPrompt}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-white hover:bg-emerald-600 active:scale-95 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
            >
              <Download size={14} />
              Install
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
