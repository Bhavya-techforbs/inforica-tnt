// src/lib/dashboardCustomization.ts
"use client";

import { useState, useEffect, useCallback } from "react";

export type WidgetCategory =
  | "kpi_cards"
  | "overview_widgets"
  | "filters"
  | "weekly_charts"
  | "monthly_charts"
  | "yearly_charts"
  | "tables";

export type ChartSize = "normal" | "full" | "compact";

export interface WidgetConfig {
  id: string;
  name: string;
  description: string;
  category: WidgetCategory;
  visible: boolean;
  size?: ChartSize;
  isChart?: boolean;
  order?: number;
}

export type DashboardPreferences = Record<
  string,
  { visible: boolean; size?: ChartSize; order?: number }
>;

// Default widget configurations per role
export const ADMIN_DEFAULT_WIDGETS: WidgetConfig[] = [
  // KPI Cards
  {
    id: "card_total_employees",
    name: "Total Employees Card",
    description: "Summary metric card showing total count of registered employees",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_active_projects",
    name: "Active Projects Card",
    description: "Summary metric card showing active project count",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_open_tasks",
    name: "Open Tasks Card",
    description: "Summary metric card showing count of non-completed tasks",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_in_progress_tasks",
    name: "In Progress Tasks Card",
    description: "Summary metric card showing tasks currently in progress",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_not_started_tasks",
    name: "Not Started Tasks Card",
    description: "Summary metric card showing tasks that have not started yet",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_employee_filter",
    name: "Employee Filter Card",
    description: "Dropdown filter card to switch between all employees and specific staff",
    category: "kpi_cards",
    visible: true,
  },
  // Overview Widgets (Notifications & Calendar)
  {
    id: "card_notifications",
    name: "Latest Notifications Widget",
    description: "Panel displaying latest unread notifications that automatically clears seen items",
    category: "overview_widgets",
    visible: true,
  },
  /*
  {
    id: "card_calendar",
    name: "Calendar & Birthdays Widget",
    description: "Interactive monthly calendar with today highlight and member birthday alerts",
    category: "overview_widgets",
    visible: true,
  },
  */
  {
    id: "card_completed_onhold_employees",
    name: "Completed & On-Hold Tasks Employees Card",
    description: "Panel displaying employee names and count who have all tasks completed or on-hold with no in-progress or not-started tasks",
    category: "overview_widgets",
    visible: true,
  },
  {
    id: "card_time_tracker",
    name: "Time Tracker Widget",
    description: "Live interactive clock-in / clock-out widget in dashboard header",
    category: "filters",
    visible: true,
  },
  // Filters & Top Controls
  {
    id: "filter_header_date_range",
    name: "Top Week Date Range Filter",
    description: "Week switcher and calendar date picker in dashboard header",
    category: "filters",
    visible: true,
  },
  {
    id: "filter_analytics_bar",
    name: "Analytics & Trends Unified Filter Bar",
    description: "Main analytics header with View Tabs, Month selector, and Year selector",
    category: "filters",
    visible: true,
  },
  // Weekly & Status Charts
  {
    id: "chart_projects_by_status",
    name: "Projects by Status Pie Chart",
    description: "Donut / Pie breakdown of projects by status (Active, On Hold, Completed)",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_clients_by_status",
    name: "Clients by Status Pie Chart",
    description: "Donut / Pie breakdown of clients by active and archived status",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_tasks_by_status",
    name: "Tasks by Status Pie Chart",
    description: "Donut / Pie distribution of tasks across all progress statuses",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_tasks_by_date",
    name: "Tasks Created by Date Chart",
    description: "Bar chart displaying daily task creation count for the week",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_timesheet_by_date",
    name: "Timesheet Total Hours by Date Chart",
    description: "Line chart plotting total logged timesheet hours across weekly dates",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_billable_by_date",
    name: "Billable Hours by Date Chart",
    description: "Line chart showing daily billable hours logged in the weekly range",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_non_billable_by_date",
    name: "Non-Billable Hours by Date Chart",
    description: "Line chart showing daily non-billable hours logged in the weekly range",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  // Monthly Breakdown
  {
    id: "section_monthly_metrics",
    name: "Monthly Summary Metric Strip",
    description: "Top 4 metric summary pills (Total Hours, Billable, Non-Billable, Tasks)",
    category: "monthly_charts",
    visible: true,
  },
  {
    id: "chart_monthly_billable",
    name: "Monthly Billable Hours Chart",
    description: "Day-by-day bar chart showing billable hours logged for each day of the month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_monthly_non_billable",
    name: "Monthly Non-Billable Hours Chart",
    description: "Day-by-day bar chart showing non-billable hours logged for each day of the month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_monthly_task_count",
    name: "Monthly Daily Task Count Chart",
    description: "Day-by-day bar chart showing unique active tasks across the entire month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  // Yearly Breakdown
  {
    id: "section_yearly_metrics",
    name: "Yearly Summary Metric Strip",
    description: "Annual summary metric pills (Annual Hours, Billable, Non-Billable, Tasks)",
    category: "yearly_charts",
    visible: true,
  },
  {
    id: "chart_yearly_billable_vs_non_billable",
    name: "Yearly 12-Month Billable vs Non-Billable Chart",
    description: "12-month (Jan–Dec) bar chart of billable vs non-billable hours for the full year",
    category: "yearly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_yearly_task_count",
    name: "Yearly 12-Month Task Count Chart",
    description: "12-month (Jan–Dec) bar chart displaying active tasks count for the full year",
    category: "yearly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
];

export const EMPLOYEE_DEFAULT_WIDGETS: WidgetConfig[] = [
  // KPI Cards
  {
    id: "card_total_projects",
    name: "Total Projects Card",
    description: "Card showing number of projects assigned to you",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_total_tasks",
    name: "Total Tasks Card",
    description: "Card showing all unique tasks assigned to you",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_in_progress_tasks",
    name: "In Progress Tasks Card",
    description: "Card showing your tasks currently in progress",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_not_started_tasks",
    name: "Not Started Tasks Card",
    description: "Card showing your tasks that are not started yet",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_timesheet_week",
    name: "Timesheet (Week) Card",
    description: "Card displaying total hours logged by you during the selected week",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_logged_today",
    name: "Logged Today Card",
    description: "Card displaying total hours logged by you today",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_total_logged",
    name: "Total All-Time Logged Card",
    description: "Card displaying all-time total hours logged",
    category: "kpi_cards",
    visible: true,
  },
  // Overview Widgets (Notifications & Calendar)
  {
    id: "card_notifications",
    name: "Latest Notifications Widget",
    description: "Panel displaying latest unread notifications that automatically clears seen items",
    category: "overview_widgets",
    visible: true,
  },
  /*
  {
    id: "card_calendar",
    name: "Calendar & Birthdays Widget",
    description: "Interactive monthly calendar with today highlight and member birthday alerts",
    category: "overview_widgets",
    visible: true,
  },
  */
  {
    id: "card_time_tracker",
    name: "Time Tracker Widget",
    description: "Live interactive clock-in / clock-out widget in dashboard header",
    category: "filters",
    visible: true,
  },
  // Filters
  {
    id: "filter_header_week",
    name: "Header Week Date Range Filter",
    description: "Week switcher and calendar date picker in dashboard header",
    category: "filters",
    visible: true,
  },
  {
    id: "filter_analytics_bar",
    name: "Analytics & Trends Unified Filter Bar",
    description: "Main personal analytics header with View Tabs, Month selector, and Year selector",
    category: "filters",
    visible: true,
  },
  // Weekly Charts
  {
    id: "chart_projects_by_status",
    name: "Projects by Status Pie Chart",
    description: "Donut chart showing status breakdown of your assigned projects",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_tasks_by_status",
    name: "Tasks by Status Pie Chart",
    description: "Donut chart showing status breakdown of your assigned tasks",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_tasks_by_date",
    name: "Tasks Worked by Date Chart",
    description: "Bar chart displaying your daily active tasks for the week",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_hours_by_date",
    name: "Total Hours by Date Chart",
    description: "Line chart plotting your total daily logged hours across the week",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_billable_by_date",
    name: "Billable Hours by Date Chart",
    description: "Line chart showing daily billable hours logged in the weekly range",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_non_billable_by_date",
    name: "Non-Billable Hours by Date Chart",
    description: "Line chart showing daily non-billable hours logged in the weekly range",
    category: "weekly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  // Monthly Breakdown
  {
    id: "section_monthly_metrics",
    name: "Monthly Summary Metric Strip",
    description: "Your monthly total hours, billable, non-billable, and tasks summary strip",
    category: "monthly_charts",
    visible: true,
  },
  {
    id: "chart_monthly_billable",
    name: "Monthly Billable Hours Chart",
    description: "Daily breakdown of your billable hours for each day of the month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_monthly_non_billable",
    name: "Monthly Non-Billable Hours Chart",
    description: "Daily breakdown of your non-billable hours for each day of the month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_monthly_task_count",
    name: "Monthly Daily Task Count Chart",
    description: "Daily count of your active tasks worked across the entire month",
    category: "monthly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  // Yearly Breakdown
  {
    id: "section_yearly_metrics",
    name: "Yearly Summary Metric Strip",
    description: "Your annual summary metric strip (Annual Hours, Billable, Non-Billable, Tasks)",
    category: "yearly_charts",
    visible: true,
  },
  {
    id: "chart_yearly_billable_vs_non_billable",
    name: "Yearly 12-Month Billable vs Non-Billable Chart",
    description: "12-month (Jan–Dec) bar chart of your annual billable vs non-billable hours",
    category: "yearly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
  {
    id: "chart_yearly_task_count",
    name: "Yearly 12-Month Task Count Chart",
    description: "12-month (Jan–Dec) bar chart of your annual active tasks volume",
    category: "yearly_charts",
    visible: true,
    isChart: true,
    size: "normal",
  },
];

export const COORDINATOR_DEFAULT_WIDGETS: WidgetConfig[] = [
  {
    id: "card_coordinated_projects",
    name: "Coordinated Projects Card",
    description: "Summary metric card showing projects you coordinate",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_coordinated_tasks",
    name: "Coordinated Tasks Card",
    description: "Summary metric card showing tasks in your coordinated projects",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_in_progress_tasks",
    name: "In Progress Tasks Card",
    description: "Summary metric card showing coordinated tasks currently in progress",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_not_started_tasks",
    name: "Not Started Tasks Card",
    description: "Summary metric card showing coordinated tasks not yet started",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_pending_approvals",
    name: "Pending Approvals Card",
    description: "Summary metric card showing pending timesheets awaiting review",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_weekly_hours",
    name: "Weekly Logged Hours Card",
    description: "Summary metric card showing team logged hours this week",
    category: "kpi_cards",
    visible: true,
  },
  // Overview Widgets
  {
    id: "card_notifications",
    name: "Latest Notifications Widget",
    description: "Panel displaying latest unread notifications that automatically clears seen items",
    category: "overview_widgets",
    visible: true,
  },
  /*
  {
    id: "card_calendar",
    name: "Calendar & Birthdays Widget",
    description: "Interactive monthly calendar with today highlight and member birthday alerts",
    category: "overview_widgets",
    visible: true,
  },
  */
  {
    id: "widget_coordinated_projects_table",
    name: "Coordinated Projects List",
    description: "Detailed list of all projects under your coordination",
    category: "tables",
    visible: true,
  },
  {
    id: "widget_pending_approvals_list",
    name: "Pending Approvals List",
    description: "List of pending timesheets awaiting your review",
    category: "tables",
    visible: true,
  },
];

export const CLIENT_DEFAULT_WIDGETS: WidgetConfig[] = [
  {
    id: "card_total_projects",
    name: "Total Projects Card",
    description: "Summary metric card showing all projects created for your account",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_active_projects",
    name: "Active Projects Card",
    description: "Summary metric card showing your currently active projects",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_completed_projects",
    name: "Completed Projects Card",
    description: "Summary metric card showing your completed projects",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_in_progress_tasks",
    name: "In Progress Tasks Card",
    description: "Summary metric card showing tasks in progress across your projects",
    category: "kpi_cards",
    visible: true,
  },
  {
    id: "card_not_started_tasks",
    name: "Not Started Tasks Card",
    description: "Summary metric card showing tasks not yet started across your projects",
    category: "kpi_cards",
    visible: true,
  },
  /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
  {
    id: "card_coordinators",
    name: "Assigned Coordinators Card",
    description: "Summary metric card showing assigned project coordinators",
    category: "kpi_cards",
    visible: true,
  },
  */
  // Overview Widgets
  {
    id: "card_notifications",
    name: "Latest Notifications Widget",
    description: "Panel displaying latest unread notifications that automatically clears seen items",
    category: "overview_widgets",
    visible: true,
  },
  /*
  {
    id: "card_calendar",
    name: "Calendar & Birthdays Widget",
    description: "Interactive monthly calendar with today highlight and member birthday alerts",
    category: "overview_widgets",
    visible: true,
  },
  */
  {
    id: "widget_client_projects_table",
    name: "Projects Overview Table",
    description: "Interactive table listing your projects and progress details",
    category: "tables",
    visible: true,
  },
  /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
  {
    id: "widget_client_coordinators_table",
    name: "Coordinators Overview Table",
    description: "Interactive list of coordinators assigned to your projects",
    category: "tables",
    visible: true,
  },
  */
];

export function getDefaultDashboardWidgets(role: string = "employee"): WidgetConfig[] {
  const normRole = role.toLowerCase();
  if (normRole === "admin" || normRole === "super_admin" || normRole === "superadmin") return ADMIN_DEFAULT_WIDGETS;
  // if (normRole === "coordinator") return COORDINATOR_DEFAULT_WIDGETS; // COORDINATOR FEATURE COMMENTED OUT
  if (normRole === "client") return CLIENT_DEFAULT_WIDGETS;
  return EMPLOYEE_DEFAULT_WIDGETS;
}

function getStorageKey(userId?: number | string | null, role?: string): string {
  const r = (role || "employee").toLowerCase();
  const u = userId || "default";
  return `dashboard_customization_${u}_${r}`;
}

export function loadDashboardPreferences(
  userId?: number | string | null,
  role?: string
): DashboardPreferences {
  if (typeof window === "undefined") return {};
  try {
    const key = getStorageKey(userId, role);
    const stored = localStorage.getItem(key);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (err) {
    console.error("Failed to load dashboard preferences:", err);
  }
  return {};
}

export function saveDashboardPreferences(
  userId: number | string | null | undefined,
  role: string | undefined,
  prefs: DashboardPreferences
): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, role);
    localStorage.setItem(key, JSON.stringify(prefs));
    // Trigger custom event so all open tabs / components update immediately
    window.dispatchEvent(new CustomEvent("dashboard_customization_changed", { detail: { key, prefs } }));
  } catch (err) {
    console.error("Failed to save dashboard preferences:", err);
  }
}

export function resetDashboardPreferences(userId?: number | string | null, role?: string): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, role);
    localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent("dashboard_customization_changed", { detail: { key, prefs: {} } }));
  } catch (err) {
    console.error("Failed to reset dashboard preferences:", err);
  }
}

export function useDashboardCustomization(userId?: number | string | null, role?: string) {
  const [preferences, setPreferences] = useState<DashboardPreferences>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  const reload = useCallback(() => {
    const loaded = loadDashboardPreferences(userId, role);
    setPreferences(loaded);
    setIsLoaded(true);
  }, [userId, role]);

  useEffect(() => {
    reload();

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      const expectedKey = getStorageKey(userId, role);
      if (customEvent.detail?.key === expectedKey) {
        setPreferences(customEvent.detail.prefs || {});
      } else {
        reload();
      }
    };

    window.addEventListener("dashboard_customization_changed", handleCustomEvent);
    window.addEventListener("storage", reload);

    return () => {
      window.removeEventListener("dashboard_customization_changed", handleCustomEvent);
      window.removeEventListener("storage", reload);
    };
  }, [userId, role, reload]);

  const defaultWidgets = getDefaultDashboardWidgets(role);

  const isWidgetVisible = useCallback(
    (widgetId: string): boolean => {
      if (preferences[widgetId]?.visible !== undefined) {
        return preferences[widgetId].visible;
      }
      const def = defaultWidgets.find((w) => w.id === widgetId);
      return def ? def.visible : true;
    },
    [preferences, defaultWidgets]
  );

  const getWidgetSize = useCallback(
    (widgetId: string): ChartSize => {
      if (preferences[widgetId]?.size) {
        return preferences[widgetId].size as ChartSize;
      }
      const def = defaultWidgets.find((w) => w.id === widgetId);
      return (def?.size as ChartSize) || "normal";
    },
    [preferences, defaultWidgets]
  );

  const getWidgetOrder = useCallback(
    (widgetId: string, defaultIdx: number): number => {
      if (preferences[widgetId]?.order !== undefined) {
        return preferences[widgetId].order as number;
      }
      return defaultIdx;
    },
    [preferences]
  );

  // Return widgets merged with user prefs and sorted by order
  const getOrderedWidgets = useCallback(
    (category?: WidgetCategory | WidgetCategory[]): WidgetConfig[] => {
      let list = defaultWidgets;
      if (category) {
        if (Array.isArray(category)) {
          list = list.filter((w) => category.includes(w.category));
        } else {
          list = list.filter((w) => w.category === category);
        }
      }
      return list
        .map((w, idx) => {
          const userPref = preferences[w.id];
          return {
            ...w,
            visible: userPref?.visible !== undefined ? userPref.visible : w.visible,
            size: (userPref?.size as ChartSize) || w.size || "normal",
            order: userPref?.order !== undefined ? userPref.order : idx,
          };
        })
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    },
    [defaultWidgets, preferences]
  );

  const updateWidget = useCallback(
    (widgetId: string, visible: boolean, size?: ChartSize, order?: number) => {
      const newPrefs: DashboardPreferences = {
        ...preferences,
        [widgetId]: {
          visible,
          size: size || preferences[widgetId]?.size || "normal",
          order: order !== undefined ? order : preferences[widgetId]?.order,
        },
      };
      setPreferences(newPrefs);
      saveDashboardPreferences(userId, role, newPrefs);
    },
    [preferences, userId, role]
  );

  const toggleWidgetVisibility = useCallback(
    (widgetId: string) => {
      const current = isWidgetVisible(widgetId);
      updateWidget(widgetId, !current);
    },
    [isWidgetVisible, updateWidget]
  );

  const setWidgetSize = useCallback(
    (widgetId: string, size: ChartSize) => {
      const currentVisible = isWidgetVisible(widgetId);
      updateWidget(widgetId, currentVisible, size);
    },
    [isWidgetVisible, updateWidget]
  );

  // Move widget up / down / left / right within its category or unified charts
  const moveWidget = useCallback(
    (widgetId: string, direction: "left" | "right" | "up" | "down") => {
      const target = defaultWidgets.find((w) => w.id === widgetId);
      if (!target) return;

      const isChartCategory = ["weekly_charts", "monthly_charts", "yearly_charts"].includes(target.category);
      const categoryWidgets = isChartCategory
        ? getOrderedWidgets(["weekly_charts", "monthly_charts", "yearly_charts"])
        : getOrderedWidgets(target.category);

      const currentIndex = categoryWidgets.findIndex((w) => w.id === widgetId);
      if (currentIndex === -1) return;

      let targetIndex = currentIndex;
      if (direction === "left" || direction === "up") {
        targetIndex = Math.max(0, currentIndex - 1);
      } else if (direction === "right" || direction === "down") {
        targetIndex = Math.min(categoryWidgets.length - 1, currentIndex + 1);
      }

      if (targetIndex === currentIndex) return;

      const newCategoryList = [...categoryWidgets];
      const [removed] = newCategoryList.splice(currentIndex, 1);
      newCategoryList.splice(targetIndex, 0, removed);

      const newPrefs: DashboardPreferences = { ...preferences };
      newCategoryList.forEach((w, idx) => {
        newPrefs[w.id] = {
          visible: w.visible,
          size: w.size,
          order: idx,
        };
      });

      setPreferences(newPrefs);
      saveDashboardPreferences(userId, role, newPrefs);
    },
    [defaultWidgets, getOrderedWidgets, preferences, userId, role]
  );

  // Reorder widgets for drag & drop (sourceId -> targetId)
  const reorderWidgets = useCallback(
    (category: WidgetCategory | WidgetCategory[] | undefined, sourceId: string, targetId: string) => {
      if (!sourceId || !targetId || sourceId === targetId) return;

      const srcDef = defaultWidgets.find((w) => w.id === sourceId);
      const tgtDef = defaultWidgets.find((w) => w.id === targetId);

      const isSrcChart = srcDef && ["weekly_charts", "monthly_charts", "yearly_charts"].includes(srcDef.category);
      const isTgtChart = tgtDef && ["weekly_charts", "monthly_charts", "yearly_charts"].includes(tgtDef.category);

      let categoryWidgets: WidgetConfig[];

      if (isSrcChart && isTgtChart) {
        categoryWidgets = getOrderedWidgets(["weekly_charts", "monthly_charts", "yearly_charts"]);
      } else {
        const effectiveCategory = category || srcDef?.category || tgtDef?.category;
        if (!effectiveCategory) return;
        categoryWidgets = getOrderedWidgets(effectiveCategory);
      }

      const sourceIndex = categoryWidgets.findIndex((w) => w.id === sourceId);
      const targetIndex = categoryWidgets.findIndex((w) => w.id === targetId);

      if (sourceIndex === -1 || targetIndex === -1) return;

      const newCategoryList = [...categoryWidgets];
      const [removed] = newCategoryList.splice(sourceIndex, 1);
      newCategoryList.splice(targetIndex, 0, removed);

      const newPrefs: DashboardPreferences = { ...preferences };
      newCategoryList.forEach((w, idx) => {
        newPrefs[w.id] = {
          visible: w.visible,
          size: w.size,
          order: idx,
        };
      });

      setPreferences(newPrefs);
      saveDashboardPreferences(userId, role, newPrefs);
    },
    [defaultWidgets, getOrderedWidgets, preferences, userId, role]
  );

  const saveAll = useCallback(
    (newPrefs: DashboardPreferences) => {
      setPreferences(newPrefs);
      saveDashboardPreferences(userId, role, newPrefs);
    },
    [userId, role]
  );

  const resetAll = useCallback(() => {
    resetDashboardPreferences(userId, role);
    setPreferences({});
  }, [userId, role]);

  return {
    isLoaded,
    preferences,
    defaultWidgets,
    isEditMode,
    setIsEditMode,
    isWidgetVisible,
    getWidgetSize,
    getWidgetOrder,
    getOrderedWidgets,
    updateWidget,
    toggleWidgetVisibility,
    setWidgetSize,
    moveWidget,
    reorderWidgets,
    saveAll,
    resetAll,
  };
}
