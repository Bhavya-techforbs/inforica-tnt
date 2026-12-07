"use client";

import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertTriangle, Save, Loader2, X } from "lucide-react";

export type CustomDialogOptions = {
  title?: string;
  message?: string;
  saveButtonText?: string;
  discardButtonText?: string;
  cancelButtonText?: string;
};

type UnsavedChangesContextType = {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (hasChanges: boolean) => void;
  registerSaveHandler: (handler: (() => Promise<boolean>) | null) => void;
  registerDiscardHandler: (handler: (() => void) | null) => void;
  confirmNavigation: (
    action: () => void | Promise<void>,
    options?: CustomDialogOptions
  ) => void;
  isSaving: boolean;
};

const UnsavedChangesContext = createContext<UnsavedChangesContextType | undefined>(
  undefined
);

export function UnsavedChangesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [hasUnsavedChanges, _setHasUnsavedChanges] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dialogOptions, setDialogOptions] = useState<CustomDialogOptions>({});
  const [mounted, setMounted] = useState(false);

  const hasUnsavedChangesRef = useRef(false);
  const saveHandlerRef = useRef<(() => Promise<boolean>) | null>(null);
  const discardHandlerRef = useRef<(() => void) | null>(null);
  const pendingActionRef = useRef<(() => void | Promise<void>) | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const setHasUnsavedChanges = useCallback((hasChanges: boolean) => {
    hasUnsavedChangesRef.current = hasChanges;
    _setHasUnsavedChanges(hasChanges);
  }, []);

  const registerSaveHandler = useCallback(
    (handler: (() => Promise<boolean>) | null) => {
      saveHandlerRef.current = handler;
    },
    []
  );

  const registerDiscardHandler = useCallback(
    (handler: (() => void) | null) => {
      discardHandlerRef.current = handler;
    },
    []
  );

  const confirmNavigation = useCallback(
    (action: () => void | Promise<void>, options?: CustomDialogOptions) => {
      if (!hasUnsavedChangesRef.current) {
        action();
        return;
      }
      pendingActionRef.current = action;
      setDialogOptions(options || {});
      setIsModalOpen(true);
    },
    []
  );

  const handleKeepEditing = useCallback(() => {
    if (isSaving) return;
    setIsModalOpen(false);
    pendingActionRef.current = null;
  }, [isSaving]);

  const handleLeaveWithoutSaving = useCallback(() => {
    if (isSaving) return;
    try {
      if (discardHandlerRef.current) {
        discardHandlerRef.current();
      }
    } catch (e) {
      console.error("Error executing discard handler:", e);
    }
    setHasUnsavedChanges(false);
    setIsModalOpen(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) {
      action();
    }
  }, [isSaving, setHasUnsavedChanges]);

  const handleSaveAndLeave = useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      let success = true;
      if (saveHandlerRef.current) {
        success = await saveHandlerRef.current();
      }
      if (success) {
        setHasUnsavedChanges(false);
        setIsModalOpen(false);
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        if (action) {
          await action();
        }
      }
    } catch (err) {
      console.error("Failed to save before leaving:", err);
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, setHasUnsavedChanges]);

  // Handle browser tab close / refresh
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChangesRef.current) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Intercept click on any regular anchor tags (<a>) across the page
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (!hasUnsavedChangesRef.current) return;
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("javascript:") ||
        target.target === "_blank"
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      e.preventDefault();
      e.stopPropagation();
      confirmNavigation(() => {
        router.push(href);
      });
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, [confirmNavigation, router]);

  // Intercept browser back/forward buttons
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handlePopState = () => {
      if (hasUnsavedChangesRef.current) {
        // Push the URL back into history to prevent moving away prematurely
        window.history.pushState(null, "", window.location.href);
        confirmNavigation(() => {
          setHasUnsavedChanges(false);
          window.history.back();
        });
      }
    };

    // Push dummy state to catch the pop event
    window.history.pushState({ unsavedChangesGuard: true }, "", window.location.href);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasUnsavedChanges, confirmNavigation, setHasUnsavedChanges]);

  // Close modal on Escape
  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) {
        handleKeepEditing();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, isSaving, handleKeepEditing]);

  const modalElement =
    mounted && isModalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={handleKeepEditing}
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-modal-title"
          >
            <div
              className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-150 text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={handleKeepEditing}
                disabled={isSaving}
                className="absolute top-4 right-4 h-7 w-7 inline-flex items-center justify-center rounded-full border border-border text-muted hover:bg-background hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Header with warning icon */}
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/20">
                  <AlertTriangle className="h-5 w-5" />
                </div>

                <div className="flex-1 min-w-0 pr-6">
                  <h3
                    id="unsaved-modal-title"
                    className="text-base font-semibold text-foreground tracking-tight"
                  >
                    {dialogOptions.title || "Unsaved Timesheet Changes"}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-muted leading-relaxed">
                    {dialogOptions.message ||
                      "You have unsaved task hours and descriptions. If you leave without saving, your changes will not be saved. Would you like to save your timesheet before leaving?"}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleKeepEditing}
                  disabled={isSaving}
                  className="w-full sm:w-auto px-4 py-2 text-xs font-medium rounded-xl border border-border bg-background hover:bg-card text-foreground transition-colors cursor-pointer text-center disabled:opacity-50"
                >
                  {dialogOptions.cancelButtonText || "Keep Editing"}
                </button>

                <button
                  type="button"
                  onClick={handleLeaveWithoutSaving}
                  disabled={isSaving}
                  className="w-full sm:w-auto px-4 py-2 text-xs font-medium rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-500 transition-colors cursor-pointer text-center disabled:opacity-50"
                >
                  {dialogOptions.discardButtonText || "Leave Without Saving"}
                </button>

                <button
                  type="button"
                  onClick={handleSaveAndLeave}
                  disabled={isSaving}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white transition-all shadow-sm hover:shadow disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>{dialogOptions.saveButtonText || "Save & Leave"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <UnsavedChangesContext.Provider
      value={{
        hasUnsavedChanges,
        setHasUnsavedChanges,
        registerSaveHandler,
        registerDiscardHandler,
        confirmNavigation,
        isSaving,
      }}
    >
      {children}
      {modalElement}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  const context = useContext(UnsavedChangesContext);
  if (!context) {
    throw new Error(
      "useUnsavedChanges must be used within an UnsavedChangesProvider"
    );
  }
  return context;
}
