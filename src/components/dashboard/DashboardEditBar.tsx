// src/components/dashboard/DashboardEditBar.tsx
"use client";

import React from "react";
import { SlidersHorizontal, Check, RotateCcw, Sparkles, LayoutGrid, Eye } from "lucide-react";
import Link from "next/link";

interface DashboardEditBarProps {
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onResetLayout?: () => void;
  settingsHref?: string;
  className?: string;
}

export default function DashboardEditBar({
  isEditMode,
  onToggleEditMode,
  onResetLayout,
  settingsHref,
  className = "",
}: DashboardEditBarProps) {
  return (
    <div className={`space-y-3 ${className}`}>
      {/* Top action row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isEditMode ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/30">
            <Sparkles className="h-4 w-4 animate-pulse" />
            <span>Editing Dashboard Layout</span>
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2 ml-auto">
          {isEditMode && onResetLayout && (
            <button
              type="button"
              onClick={onResetLayout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/80 px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:bg-card transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Layout</span>
            </button>
          )}

          {isEditMode && settingsHref && (
            <Link
              href={settingsHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/80 px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:bg-card transition"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>All Settings</span>
            </Link>
          )}

          <button
            type="button"
            onClick={onToggleEditMode}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-sm transition ${
              isEditMode
                ? "bg-emerald-500 text-white hover:bg-emerald-600 ring-2 ring-emerald-500/30"
                : "border border-border bg-card/80 text-foreground hover:border-emerald-500/50 hover:bg-card"
            }`}
          >
            {isEditMode ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Done Customizing</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                <span>Customize Layout</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Edit Mode Instruction Strip */}
      {isEditMode && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-foreground">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <span className="font-semibold text-emerald-400">Interactive Rearrange Active:</span>{" "}
              <span>
                Drag any widget handle <span className="font-mono bg-background/60 px-1 py-0.5 rounded text-[10px]">⠿</span> to reposition, use the arrow buttons to shift items, resize charts with size pills, or hide items directly.
              </span>
            </div>
          </div>
          <span className="text-[11px] text-muted shrink-0">
            Changes save instantly
          </span>
        </div>
      )}
    </div>
  );
}
