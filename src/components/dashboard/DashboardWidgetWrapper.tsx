// src/components/dashboard/DashboardWidgetWrapper.tsx
"use client";

import React, { useState, useRef } from "react";
import {
  GripVertical,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Columns,
  ArrowUpDown,
} from "lucide-react";
import type { ChartSize, WidgetCategory } from "@/lib/dashboardCustomization";

interface DashboardWidgetWrapperProps {
  widgetId: string;
  category: WidgetCategory;
  name: string;
  isEditMode: boolean;
  isVisible?: boolean;
  isChart?: boolean;
  currentSize?: ChartSize;
  size?: ChartSize;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onToggleVisibility?: () => void;
  onSetSize?: (size: ChartSize) => void;
  onSizeChange?: (size: ChartSize) => void;
  onDropReorder?: (sourceId: string, targetId: string) => void;
  className?: string;
  children: React.ReactNode;
}

export default function DashboardWidgetWrapper({
  widgetId,
  category,
  name,
  isEditMode,
  isVisible = true,
  isChart,
  currentSize,
  size,
  onMoveLeft,
  onMoveRight,
  onMoveUp,
  onMoveDown,
  onToggleVisibility,
  onSetSize,
  onSizeChange,
  onDropReorder,
  className = "",
  children,
}: DashboardWidgetWrapperProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDraggingSelf, setIsDraggingSelf] = useState(false);
  const dragEnterCounter = useRef(0);

  const activeSize = currentSize || size || "normal";
  const handleSizeChange = onSetSize || onSizeChange;
  const isAChart = isChart ?? (category.includes("charts"));

  if (!isEditMode) {
    return <div className={className}>{children}</div>;
  }

  const handleDragStart = (e: React.DragEvent) => {
    e.stopPropagation();
    setIsDraggingSelf(true);
    e.dataTransfer.effectAllowed = "move";
    
    // Set both application/json and plain text for maximum compatibility
    const payload = JSON.stringify({ widgetId, category });
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.setData("text/plain", payload);
  };

  const handleDragEnd = () => {
    setIsDraggingSelf(false);
    setIsDragOver(false);
    dragEnterCounter.current = 0;
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragEnterCounter.current += 1;
    if (dragEnterCounter.current === 1) {
      setIsDragOver(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    if (!isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragEnterCounter.current -= 1;
    if (dragEnterCounter.current <= 0) {
      dragEnterCounter.current = 0;
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    setIsDraggingSelf(false);
    dragEnterCounter.current = 0;

    let sourceId: string | null = null;

    try {
      const rawData =
        e.dataTransfer.getData("application/json") ||
        e.dataTransfer.getData("text/plain");
      if (rawData) {
        if (rawData.startsWith("{")) {
          const parsed = JSON.parse(rawData);
          sourceId = parsed?.widgetId ?? null;
        } else {
          sourceId = rawData.trim();
        }
      }
    } catch {
      // fallback to plain text
      sourceId = e.dataTransfer.getData("text/plain");
    }

    if (sourceId && sourceId !== widgetId) {
      onDropReorder?.(sourceId, widgetId);
    }
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative group transition-all duration-200 rounded-2xl border-2 select-none ${
        isDragOver
          ? "border-emerald-500 bg-emerald-500/10 scale-[1.01] shadow-xl shadow-emerald-500/20 ring-2 ring-emerald-500/40 z-20"
          : isDraggingSelf
          ? "opacity-35 border-dashed border-emerald-500 scale-[0.99] bg-background/50 cursor-grabbing"
          : !isVisible
          ? "border-dashed border-rose-500/40 hover:border-rose-500/70 bg-rose-950/5 hover:bg-rose-950/10"
          : "border-dashed border-emerald-500/50 hover:border-emerald-500 bg-emerald-950/5 hover:bg-emerald-950/10"
      } p-1.5 ${className}`}
    >
      {/* Drop Target Visual Overlay Badge */}
      {isDragOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-emerald-500/15 backdrop-blur-[1px] rounded-2xl border-2 border-dashed border-emerald-500 pointer-events-none transition-all">
          <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/30 flex items-center gap-2 animate-bounce">
            <ArrowUpDown className="h-4 w-4" />
            <span>Drop here to swap & place</span>
          </div>
        </div>
      )}

      {/* Edit Overlay Header Controls (Also acts as primary grab bar) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 mb-1.5 rounded-xl bg-card/95 backdrop-blur border border-emerald-500/30 text-foreground text-xs shadow-sm cursor-grab active:cursor-grabbing hover:border-emerald-500/60 transition">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="p-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0"
            title="Drag from here or anywhere in card header"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <span className="font-semibold text-xs truncate text-foreground max-w-[150px] sm:max-w-[220px]">
            {name}
          </span>
        </div>

        <div
          className="flex items-center gap-1 ml-auto shrink-0"
          onMouseDown={(e) => e.stopPropagation()} // Prevent drag start when clicking control buttons
        >
          {/* Chart Size Switcher */}
          {isAChart && handleSizeChange && (
            <div className="inline-flex items-center rounded-md bg-background/80 p-0.5 border border-border text-[10px] mr-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSizeChange("compact");
                }}
                className={`px-1.5 py-0.5 rounded transition ${
                  activeSize === "compact"
                    ? "bg-emerald-500 text-white font-bold shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
                title="Compact size"
              >
                <Minimize2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSizeChange("normal");
                }}
                className={`px-1.5 py-0.5 rounded transition ${
                  activeSize === "normal"
                    ? "bg-emerald-500 text-white font-bold shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
                title="Standard size"
              >
                <Columns className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSizeChange("full");
                }}
                className={`px-1.5 py-0.5 rounded transition ${
                  activeSize === "full"
                    ? "bg-emerald-500 text-white font-bold shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
                title="Full width size"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Directional Move Buttons (Up, Down, Left, Right) */}
          <div className="flex items-center gap-0.5">
            {onMoveUp && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveUp();
                }}
                className="p-1 rounded-md bg-background/80 hover:bg-emerald-500/20 text-muted hover:text-foreground border border-border transition"
                title="Move up"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
            )}

            {onMoveDown && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDown();
                }}
                className="p-1 rounded-md bg-background/80 hover:bg-emerald-500/20 text-muted hover:text-foreground border border-border transition"
                title="Move down"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            )}

            {onMoveLeft && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveLeft();
                }}
                className="p-1 rounded-md bg-background/80 hover:bg-emerald-500/20 text-muted hover:text-foreground border border-border transition"
                title="Move left"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}

            {onMoveRight && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveRight();
                }}
                className="p-1 rounded-md bg-background/80 hover:bg-emerald-500/20 text-muted hover:text-foreground border border-border transition"
                title="Move right"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Hide/Visibility switch button */}
          {onToggleVisibility && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility();
              }}
              className={`group/eye p-1 rounded-md transition ml-0.5 border ${
                isVisible
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-rose-500/20 hover:border-rose-500/50 hover:text-rose-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 hover:text-emerald-300"
              }`}
              title={isVisible ? "Visible on dashboard (Click to hide)" : "Hidden from dashboard (Click to show)"}
            >
              {isVisible ? (
                <>
                  <Eye className="h-3.5 w-3.5 block group-hover/eye:hidden" />
                  <EyeOff className="h-3.5 w-3.5 hidden group-hover/eye:block" />
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5 block group-hover/eye:hidden" />
                  <Eye className="h-3.5 w-3.5 hidden group-hover/eye:block" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Widget Content */}
      <div className={`pointer-events-none transition-opacity duration-200 ${!isVisible ? "opacity-30 grayscale-[50%]" : "opacity-90"}`}>
        {children}
      </div>
    </div>
  );
}
