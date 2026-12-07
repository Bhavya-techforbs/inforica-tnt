// src/components/settings/CustomizeDashboardForm.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useUser } from "@/components/UserProvider";
import {
  useDashboardCustomization,
  WidgetCategory,
  ChartSize,
  WidgetConfig,
  DashboardPreferences,
} from "@/lib/dashboardCustomization";
import { toast } from "react-hot-toast";
import Link from "next/link";
import {
  LayoutDashboard,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Check,
  Maximize2,
  Minimize2,
  Sliders,
  ExternalLink,
  PieChart,
  BarChart3,
  ListTodo,
  FolderKanban,
  Clock,
  Filter,
  Layers,
  Sparkles,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

const CATEGORY_LABELS: Record<WidgetCategory, { label: string; icon: any; description: string }> = {
  kpi_cards: {
    label: "Summary & KPI Stat Cards",
    icon: Layers,
    description: "Quick metric cards displayed at the top of your dashboard",
  },
  overview_widgets: {
    label: "Activity & Schedule Overview",
    icon: Sparkles,
    description: "Notifications, Calendar & Birthdays, and Available / Completed Tasks Employees card",
  },
  filters: {
    label: "Filters & Controls",
    icon: Filter,
    description: "Date selectors, employee pickers, and live time tracker widgets",
  },
  weekly_charts: {
    label: "Weekly & Status Charts",
    icon: PieChart,
    description: "Project/Task pie distributions and weekly hours line/bar charts",
  },
  monthly_charts: {
    label: "Monthly Breakdown",
    icon: BarChart3,
    description: "Day-by-day billable vs non-billable hours and task count for the entire month",
  },
  yearly_charts: {
    label: "Yearly Breakdown",
    icon: BarChart3,
    description: "12-month (Jan–Dec) billable vs non-billable hours and annual task count",
  },
  tables: {
    label: "Tables & Lists",
    icon: ListTodo,
    description: "Detailed projects and coordinator workload tables",
  },
};

export default function CustomizeDashboardForm() {
  const { user } = useUser();
  const userRole = user?.role || "employee";
  const userId = user?.id;

  const {
    defaultWidgets,
    preferences,
    saveAll,
    resetAll,
    isLoaded,
    getOrderedWidgets,
    moveWidget,
  } = useDashboardCustomization(userId, userRole);

  const [localPrefs, setLocalPrefs] = useState<DashboardPreferences>({});
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      // Build initial state combining default values with existing saved preferences
      const initial: DashboardPreferences = {};
      defaultWidgets.forEach((w) => {
        initial[w.id] = {
          visible: preferences[w.id]?.visible !== undefined ? preferences[w.id].visible : w.visible,
          size: preferences[w.id]?.size || (w.size as ChartSize) || "normal",
          order: preferences[w.id]?.order,
        };
      });
      setLocalPrefs(initial);
      setHasChanges(false);
    }
  }, [isLoaded, preferences, defaultWidgets]);

  const handleToggle = (id: string) => {
    setLocalPrefs((prev) => {
      const current = prev[id] || { visible: true, size: "normal" };
      const updated = {
        ...prev,
        [id]: {
          ...current,
          visible: !current.visible,
        },
      };
      setHasChanges(true);
      return updated;
    });
  };

  const handleSizeChange = (id: string, size: ChartSize) => {
    setLocalPrefs((prev) => {
      const current = prev[id] || { visible: true, size: "normal" };
      const updated = {
        ...prev,
        [id]: {
          ...current,
          size,
        },
      };
      setHasChanges(true);
      return updated;
    });
  };

  const handleToggleCategory = (category: WidgetCategory, makeVisible: boolean) => {
    const categoryWidgets = defaultWidgets.filter((w) => w.category === category);
    setLocalPrefs((prev) => {
      const updated = { ...prev };
      categoryWidgets.forEach((w) => {
        updated[w.id] = {
          visible: makeVisible,
          size: prev[w.id]?.size || w.size || "normal",
        };
      });
      setHasChanges(true);
      return updated;
    });
  };

  const handleSave = () => {
    saveAll(localPrefs);
    setHasChanges(false);
    toast.success("Dashboard layout preferences saved successfully!");
  };

  const handleReset = () => {
    resetAll();
    const defaults: DashboardPreferences = {};
    defaultWidgets.forEach((w) => {
      defaults[w.id] = { visible: w.visible, size: (w.size as ChartSize) || "normal" };
    });
    setLocalPrefs(defaults);
    setHasChanges(false);
    toast.success("Dashboard layout reset to defaults.");
  };

  // Group widgets by category
  const categoriesPresent = Array.from(new Set(defaultWidgets.map((w) => w.category))) as WidgetCategory[];

  const dashboardUrl =
    userRole === "admin"
      ? "/admin"
      : userRole === "coordinator"
      ? "/coordinator"
      : userRole === "client"
      ? "/client"
      : "/employee";

  const totalWidgets = defaultWidgets.length;
  const visibleCount = Object.values(localPrefs).filter((p) => p.visible).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-500/10 via-card to-card p-5 rounded-2xl border border-border">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-foreground">
              Customize Your Dashboard
            </h2>
            <p className="text-xs text-muted">
              Choose which cards, filters, and graphs to display, reorder them, and customize chart display widths.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={dashboardUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-background text-xs font-medium text-foreground hover:bg-card hover:border-emerald-500/50 transition-colors"
          >
            <span>View Dashboard</span>
            <ExternalLink className="h-3.5 w-3.5 text-muted" />
          </Link>
        </div>
      </div>

      {/* Summary Stat & Global Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-card/60 p-4 rounded-xl border border-border">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 font-semibold text-xs border border-emerald-500/20">
            {visibleCount} of {totalWidgets} active
          </span>
          <span>widgets visible on your dashboard</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-card text-xs text-muted hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={!hasChanges}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-all ${
              hasChanges
                ? "bg-emerald-500 text-white hover:bg-emerald-400"
                : "bg-emerald-500/40 text-white/60 cursor-not-allowed"
            }`}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{hasChanges ? "Save Changes" : "Saved"}</span>
          </button>
        </div>
      </div>

      {/* Categorized Widget List */}
      <div className="space-y-6">
        {categoriesPresent.map((category) => {
          const catInfo = CATEGORY_LABELS[category] || {
            label: category,
            icon: Layers,
            description: "",
          };
          const Icon = catInfo.icon;
          const widgets = getOrderedWidgets(category);

          return (
            <div
              key={category}
              className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm"
            >
              {/* Category Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-background/50 px-4 py-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {catInfo.label}
                    </h3>
                    <p className="text-[11px] text-muted">{catInfo.description}</p>
                  </div>
                </div>

                {/* Batch Category Actions */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleToggleCategory(category, true)}
                    className="text-[11px] text-muted hover:text-emerald-500 px-2 py-0.5 rounded hover:bg-card transition-colors"
                  >
                    Show all
                  </button>
                  <span className="text-muted/40">•</span>
                  <button
                    type="button"
                    onClick={() => handleToggleCategory(category, false)}
                    className="text-[11px] text-muted hover:text-rose-400 px-2 py-0.5 rounded hover:bg-card transition-colors"
                  >
                    Hide all
                  </button>
                </div>
              </div>

              {/* Widgets Grid */}
              <div className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {widgets.map((widget, idx) => {
                  const pref = localPrefs[widget.id] || {
                    visible: widget.visible,
                    size: widget.size || "normal",
                  };
                  const isVisible = pref.visible;

                  return (
                    <div
                      key={widget.id}
                      className={`flex flex-col justify-between p-3.5 rounded-xl border transition-all ${
                        isVisible
                          ? "border-border bg-card/90 hover:border-emerald-500/40"
                          : "border-border/40 bg-background/40 opacity-60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                isVisible ? "bg-emerald-500" : "bg-muted"
                              }`}
                            />
                            <p className="text-xs font-semibold text-foreground leading-snug">
                              {widget.name}
                            </p>
                          </div>
                          <p className="text-[11px] text-muted mt-1 leading-relaxed line-clamp-2">
                            {widget.description}
                          </p>
                        </div>

                        {/* Reorder Buttons & Visibility Toggle Button */}
                        <div className="flex items-center gap-1 shrink-0">
                          <div className="flex items-center border border-border/80 rounded-md bg-background/80 overflow-hidden mr-1">
                            <button
                              type="button"
                              onClick={() => moveWidget(widget.id, "up")}
                              disabled={idx === 0}
                              className="p-1 text-muted hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed hover:bg-card transition-colors"
                              title="Move Earlier"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                            <div className="w-[1px] h-3 bg-border" />
                            <button
                              type="button"
                              onClick={() => moveWidget(widget.id, "down")}
                              disabled={idx === widgets.length - 1}
                              className="p-1 text-muted hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed hover:bg-card transition-colors"
                              title="Move Later"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggle(widget.id)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none items-center ${
                              isVisible ? "bg-emerald-500" : "bg-muted/40"
                            }`}
                            title={isVisible ? "Click to hide" : "Click to show"}
                          >
                            <span
                              className={`pointer-events-none flex items-center justify-center h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                isVisible ? "translate-x-5 text-emerald-600" : "translate-x-0 text-slate-500"
                              }`}
                            >
                              {isVisible ? (
                                <Eye className="h-3 w-3" />
                              ) : (
                                <EyeOff className="h-3 w-3" />
                              )}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Sizing options for charts */}
                      {widget.isChart && (
                        <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between">
                          <span className="text-[10px] uppercase font-semibold text-muted tracking-wider">
                            Chart Size:
                          </span>
                          <div className="inline-flex rounded-lg bg-background p-0.5 border border-border text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleSizeChange(widget.id, "normal")}
                              disabled={!isVisible}
                              className={`px-2 py-0.5 rounded transition-colors ${
                                pref.size === "normal"
                                  ? "bg-emerald-500 text-white font-semibold"
                                  : "text-muted hover:text-foreground"
                              }`}
                            >
                              Standard
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSizeChange(widget.id, "full")}
                              disabled={!isVisible}
                              className={`px-2 py-0.5 rounded transition-colors ${
                                pref.size === "full"
                                  ? "bg-emerald-500 text-white font-semibold"
                                  : "text-muted hover:text-foreground"
                              }`}
                            >
                              Full Width
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSizeChange(widget.id, "compact")}
                              disabled={!isVisible}
                              className={`px-2 py-0.5 rounded transition-colors ${
                                pref.size === "compact"
                                  ? "bg-emerald-500 text-white font-semibold"
                                  : "text-muted hover:text-foreground"
                              }`}
                            >
                              Compact
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Save Footer when there are unsaved changes */}
      {hasChanges && (
        <div className="sticky bottom-4 z-20 flex items-center justify-between bg-card p-4 rounded-2xl border border-emerald-500/40 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
            <p className="text-xs text-foreground font-medium">
              You have unsaved dashboard customization changes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-card text-xs text-muted hover:text-foreground transition-colors"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-400 transition-colors shadow"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
