"use client";

import React, { useState, useMemo } from "react";
import {
    PieChart,
    Pie,
    Cell,
    Tooltip as RechartsTooltip,
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    LineChart,
    Line,
    Legend,
} from "recharts";
import {
    PieChart as PieIcon,
    BarChart3,
    LineChart as LineIcon,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Clock,
    DollarSign,
    ListTodo,
    TrendingUp,
    BarChart2,
    CalendarDays,
} from "lucide-react";
import type { Task } from "@/types";
import type { ChartSize, WidgetCategory, WidgetConfig } from "@/lib/dashboardCustomization";
import DashboardWidgetWrapper from "@/components/dashboard/DashboardWidgetWrapper";

const STATUS_COLORS: Record<string, string> = {
    Active: "#22c55e",
    "On Hold": "#eab308",
    Completed: "#22c55e",
    "Not Started": "#ef4444",
    "In Progress": "#3b82f6",
};

const legendProps = {
    verticalAlign: "bottom" as const,
    align: "left" as const,
    iconType: "circle" as const,
    wrapperStyle: { fontSize: 11, paddingTop: 8 },
};

interface DashboardChartsProps {
    projectsByStatus: { name: string; value: number }[];
    tasksByStatus: { name: string; value: number }[];
    tasksByDate: { date: string; count: number }[];
    timesheetByDate: { date: string; total: number; billable: number; nonBillable: number }[];
    tasks?: Task[];
    isWidgetVisible?: (id: string) => boolean;
    getWidgetSize?: (id: string) => ChartSize;
    isEditMode?: boolean;
    getOrderedWidgets?: (category?: WidgetCategory | WidgetCategory[]) => WidgetConfig[];
    moveWidget?: (widgetId: string, direction: "up" | "down" | "left" | "right") => void;
    reorderWidgets?: (category: WidgetCategory | WidgetCategory[] | undefined, sourceId: string, targetId: string) => void;
    toggleWidgetVisibility?: (widgetId: string) => void;
    setWidgetSize?: (widgetId: string, size: ChartSize) => void;
}

export default function DashboardCharts({
    projectsByStatus,
    tasksByStatus,
    tasksByDate,
    timesheetByDate,
    tasks = [],
    isWidgetVisible,
    getWidgetSize,
    isEditMode = false,
    getOrderedWidgets,
    moveWidget,
    reorderWidgets,
    toggleWidgetVisibility,
    setWidgetSize,
}: DashboardChartsProps) {
    const isVisible = (id: string) => (isWidgetVisible ? isWidgetVisible(id) : true);
    const getSize = (id: string): ChartSize => (getWidgetSize ? getWidgetSize(id) : "normal");

    // Sizing helper classes for responsive CSS Grid
    const getChartSpan = (id: string) => {
        const sz = getSize(id);
        if (sz === "full" || id === "section_monthly_metrics" || id === "section_yearly_metrics") {
            return "col-span-1 md:col-span-2 xl:col-span-3 w-full min-w-0";
        }
        if (sz === "compact") {
            return "col-span-1 w-full min-w-0";
        }
        return "col-span-1 w-full min-w-0";
    };

    const getChartHeight = (id: string, defaultH: string = "h-[240px]") => {
        const sz = getSize(id);
        if (sz === "full") return "h-[340px]";
        if (sz === "compact") return "h-[190px]";
        return defaultH;
    };

    const getTwoColSpan = (id: string) => {
        const sz = getSize(id);
        if (sz === "full") return "col-span-1 md:col-span-2 xl:col-span-3 w-full min-w-0";
        return "col-span-1 w-full min-w-0";
    };

    const [activeTab, setActiveTab] = useState<"all" | "week" | "month" | "year">("all");

    // Monthly selector state (default to current YYYY-MM)
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);

    // Yearly selector state (default to current year)
    const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

    // Navigate Month
    const shiftMonth = (delta: number) => {
        const [y, m] = selectedMonth.split("-").map(Number);
        const dt = new Date(y, m - 1 + delta, 1);
        setSelectedMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
    };

    // Navigate Year
    const shiftYear = (delta: number) => {
        setSelectedYear((prev) => prev + delta);
    };

    // Format Month for Display (e.g., "September 2026")
    const formattedMonthLabel = useMemo(() => {
        const [y, m] = selectedMonth.split("-").map(Number);
        return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
        });
    }, [selectedMonth]);

    // Available Years for dropdown
    const availableYears = useMemo(() => {
        const currentY = now.getFullYear();
        const yearsSet = new Set<number>([currentY - 2, currentY - 1, currentY, currentY + 1]);
        tasks.forEach((t) => {
            if (t.date) {
                const y = parseInt(t.date.split("-")[0], 10);
                if (!isNaN(y)) yearsSet.add(y);
            }
        });
        return Array.from(yearsSet).sort((a, b) => b - a);
    }, [tasks, now]);

    // ── Monthly Breakdown Computation (Entire Month) ──────────────────────────
    const monthlyData = useMemo(() => {
        const [y, m] = selectedMonth.split("-").map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        const days = [];

        let totalHours = 0;
        let billableHours = 0;
        let nonBillableHours = 0;
        const uniqueMonthTasks = new Set<string>();

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${selectedMonth}-${String(d).padStart(2, "0")}`;
            const dayTasks = tasks.filter((t) => t.date === dateStr);

            let dayBillable = 0;
            let dayNonBillable = 0;
            const dayTasksSet = new Set<string>();

            dayTasks.forEach((t) => {
                const key = `${t.projectId}-${t.name}`;
                dayTasksSet.add(key);
                uniqueMonthTasks.add(key);

                const bType = (t as any).billingType;
                if (bType === "billable") {
                    dayBillable += t.workedHours || 0;
                } else {
                    dayNonBillable += t.workedHours || 0;
                }
            });

            const dayTotal = dayBillable + dayNonBillable;
            totalHours += dayTotal;
            billableHours += dayBillable;
            nonBillableHours += dayNonBillable;

            days.push({
                day: `${d}`,
                fullDate: dateStr,
                billable: Number(dayBillable.toFixed(2)),
                nonBillable: Number(dayNonBillable.toFixed(2)),
                total: Number(dayTotal.toFixed(2)),
                taskCount: dayTasksSet.size,
            });
        }

        return {
            days,
            totals: {
                totalHours: Number(totalHours.toFixed(2)),
                billableHours: Number(billableHours.toFixed(2)),
                nonBillableHours: Number(nonBillableHours.toFixed(2)),
                taskCount: uniqueMonthTasks.size,
            },
        };
    }, [selectedMonth, tasks]);

    // ── Yearly Breakdown Computation (Entire Year) ────────────────────────────
    const yearlyData = useMemo(() => {
        const monthsList = [];
        let totalHours = 0;
        let billableHours = 0;
        let nonBillableHours = 0;
        const uniqueYearTasks = new Set<string>();

        const MONTH_NAMES = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];

        for (let m = 1; m <= 12; m++) {
            const monthPrefix = `${selectedYear}-${String(m).padStart(2, "0")}`;
            const monthTasks = tasks.filter((t) => t.date && t.date.startsWith(monthPrefix));

            let mBillable = 0;
            let mNonBillable = 0;
            const mTasksSet = new Set<string>();

            monthTasks.forEach((t) => {
                const key = `${t.projectId}-${t.name}`;
                mTasksSet.add(key);
                uniqueYearTasks.add(key);

                const bType = (t as any).billingType;
                if (bType === "billable") {
                    mBillable += t.workedHours || 0;
                } else {
                    mNonBillable += t.workedHours || 0;
                }
            });

            const mTotal = mBillable + mNonBillable;
            totalHours += mTotal;
            billableHours += mBillable;
            nonBillableHours += mNonBillable;

            monthsList.push({
                month: MONTH_NAMES[m - 1],
                monthPrefix,
                billable: Number(mBillable.toFixed(2)),
                nonBillable: Number(mNonBillable.toFixed(2)),
                total: Number(mTotal.toFixed(2)),
                taskCount: mTasksSet.size,
            });
        }

        return {
            months: monthsList,
            totals: {
                totalHours: Number(totalHours.toFixed(2)),
                billableHours: Number(billableHours.toFixed(2)),
                nonBillableHours: Number(nonBillableHours.toFixed(2)),
                taskCount: uniqueYearTasks.size,
            },
        };
    }, [selectedYear, tasks]);

    const validProjects = projectsByStatus.filter((p) => p.value > 0);
    const validTasks = tasksByStatus.filter((t) => t.value > 0);

    const formatDateTick = (value: string) => {
        try {
            const [y, m, d] = value.split("-").map(Number);
            if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
                return new Date(y, m - 1, d).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                });
            }
            return value;
        } catch {
            return value;
        }
    };

    // Dynamic widget collections (unified across weekly, monthly, yearly)
    const allChartWidgets = useMemo(() => {
        if (getOrderedWidgets) {
            return getOrderedWidgets(["weekly_charts", "monthly_charts", "yearly_charts"]);
        }
        return [
            { id: "chart_projects_by_status", name: "Projects by Status", description: "Projects by Status chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_tasks_by_status", name: "Tasks by Status", description: "Tasks by Status chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_tasks_by_date", name: "Weekly Task Count by Date", description: "Weekly Task Count by Date chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_hours_by_date", name: "Weekly Hours by Date", description: "Weekly Hours by Date chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_billable_by_date", name: "Weekly Billable Hours", description: "Weekly Billable Hours chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_non_billable_by_date", name: "Weekly Non-Billable Hours", description: "Weekly Non-Billable Hours chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "section_monthly_metrics", name: "Monthly Summary Metric Cards", description: "Monthly Summary Metric Cards", category: "monthly_charts", visible: true, size: "full" },
            { id: "chart_monthly_billable", name: "Monthly Billable Hours", description: "Monthly Billable Hours chart", category: "monthly_charts", visible: true, size: "normal" },
            { id: "chart_monthly_non_billable", name: "Monthly Non-Billable Hours", description: "Monthly Non-Billable Hours chart", category: "monthly_charts", visible: true, size: "normal" },
            { id: "chart_monthly_task_count", name: "Monthly Task Count", description: "Monthly Task Count chart", category: "monthly_charts", visible: true, size: "normal" },
            { id: "section_yearly_metrics", name: "Yearly Summary Metric Cards", description: "Yearly Summary Metric Cards", category: "yearly_charts", visible: true, size: "full" },
            { id: "chart_yearly_billable_vs_non_billable", name: "Yearly Billable vs Non-Billable", description: "Yearly Billable vs Non-Billable chart", category: "yearly_charts", visible: true, size: "normal" },
            { id: "chart_yearly_task_count", name: "Yearly Task Count", description: "Yearly Task Count chart", category: "yearly_charts", visible: true, size: "normal" },
        ] as WidgetConfig[];
    }, [getOrderedWidgets]);

    const visibleChartWidgets = useMemo(() => {
        return allChartWidgets.filter((w) => {
            const isTabMatch =
                activeTab === "all" ||
                (activeTab === "week" && w.category === "weekly_charts") ||
                (activeTab === "month" && w.category === "monthly_charts") ||
                (activeTab === "year" && w.category === "yearly_charts");
            return isTabMatch && (isEditMode || isVisible(w.id));
        });
    }, [allChartWidgets, activeTab, isEditMode, isWidgetVisible]);

    const renderChart = (widgetId: string) => {
        switch (widgetId) {
            case "chart_projects_by_status":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center mb-3 gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                                <PieIcon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Projects</p>
                                <p className="text-sm font-semibold">By status</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_projects_by_status", "h-[220px]")}`}>
                            {validProjects.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No project data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={validProjects}
                                            dataKey="value"
                                            nameKey="name"
                                            outerRadius={80}
                                            paddingAngle={2}
                                        >
                                            {validProjects.map((entry) => (
                                                <Cell
                                                    key={entry.name}
                                                    fill={STATUS_COLORS[entry.name] ?? "#6b7280"}
                                                />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip />
                                        <Legend {...legendProps} />
                                    </PieChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "chart_tasks_by_status":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center mb-3 gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/10 text-sky-500">
                                <PieIcon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Tasks</p>
                                <p className="text-sm font-semibold">By status</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_tasks_by_status", "h-[220px]")}`}>
                            {validTasks.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No task data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={validTasks}
                                            dataKey="value"
                                            nameKey="name"
                                            outerRadius={80}
                                            paddingAngle={2}
                                        >
                                            {validTasks.map((entry) => (
                                                <Cell
                                                    key={entry.name}
                                                    fill={STATUS_COLORS[entry.name] ?? "#6b7280"}
                                                />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip />
                                        <Legend {...legendProps} />
                                    </PieChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "chart_tasks_by_date":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center mb-3 gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-purple-500/10 text-purple-500">
                                <BarChart3 className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Tasks</p>
                                <p className="text-sm font-semibold">Weekly task count by date</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_tasks_by_date", "h-[220px]")}`}>
                            {tasksByDate.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No task data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={tasksByDate}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2933" />
                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDateTick} />
                                        <YAxis allowDecimals={false} />
                                        <RechartsTooltip labelFormatter={formatDateTick} />
                                        <Legend {...legendProps} />
                                        <Bar dataKey="count" fill="#22c55e" name="Tasks Count" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "chart_hours_by_date":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                                <LineIcon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Timesheet</p>
                                <p className="text-sm font-semibold">Weekly hours by date</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_hours_by_date", "h-[220px]")}`}>
                            {timesheetByDate.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No timesheet data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={timesheetByDate}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2933" />
                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDateTick} />
                                        <YAxis />
                                        <RechartsTooltip labelFormatter={formatDateTick} />
                                        <Legend {...legendProps} />
                                        <Line
                                            type="monotone"
                                            dataKey="total"
                                            name="Total Hours"
                                            stroke="#22c55e"
                                            strokeWidth={2}
                                            dot={{ r: 3 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "chart_billable_by_date":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                                <LineIcon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Timesheet</p>
                                <p className="text-sm font-semibold">Weekly billable hours</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_billable_by_date", "h-[220px]")}`}>
                            {timesheetByDate.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No billable data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={timesheetByDate}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2933" />
                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDateTick} />
                                        <YAxis />
                                        <RechartsTooltip labelFormatter={formatDateTick} />
                                        <Legend {...legendProps} />
                                        <Line
                                            type="monotone"
                                            dataKey="billable"
                                            name="Billable"
                                            stroke="#fdc52d"
                                            strokeWidth={2}
                                            dot={{ r: 3 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "chart_non_billable_by_date":
                return (
                    <div className="rounded-2xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
                                <LineIcon className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-xs text-muted">Timesheet</p>
                                <p className="text-sm font-semibold">Weekly non‑billable hours</p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_non_billable_by_date", "h-[220px]")}`}>
                            {timesheetByDate.length === 0 ? (
                                <p className="text-xs text-muted text-center mt-6">
                                    No non‑billable data available.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={timesheetByDate}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2933" />
                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={formatDateTick} />
                                        <YAxis />
                                        <RechartsTooltip labelFormatter={formatDateTick} />
                                        <Legend {...legendProps} />
                                        <Line
                                            type="monotone"
                                            dataKey="nonBillable"
                                            name="Non-billable"
                                            stroke="#ef4444"
                                            strokeWidth={2}
                                            dot={{ r: 3 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                );

            case "section_monthly_metrics":
                return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 h-full">
                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                                <Clock className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Total Month Hours</p>
                                <p className="text-lg font-bold text-foreground">
                                    {monthlyData.totals.totalHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                                <DollarSign className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Billable Hours</p>
                                <p className="text-lg font-bold text-emerald-500">
                                    {monthlyData.totals.billableHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center">
                                <Clock className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Non-Billable Hours</p>
                                <p className="text-lg font-bold text-rose-500">
                                    {monthlyData.totals.nonBillableHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
                                <ListTodo className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Tasks (Entire Month)</p>
                                <p className="text-lg font-bold text-purple-500">
                                    {monthlyData.totals.taskCount}
                                </p>
                            </div>
                        </div>
                    </div>
                );

            case "chart_monthly_billable":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Billable Hours (Daily)
                                </p>
                                <p className="text-[11px] text-muted">
                                    Billable hours logged for each day of {formattedMonthLabel}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_monthly_billable", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={monthlyData.days} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <RechartsTooltip
                                        formatter={(value: any) => [`${value} hrs`, "Billable Hours"]}
                                        labelFormatter={(label) => `Day ${label} of ${formattedMonthLabel}`}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="billable" name="Billable Hours" fill="#22c55e" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_monthly_non_billable":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Non-Billable Hours (Daily)
                                </p>
                                <p className="text-[11px] text-muted">
                                    Non-billable hours logged for each day of {formattedMonthLabel}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_monthly_non_billable", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={monthlyData.days} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <RechartsTooltip
                                        formatter={(value: any) => [`${value} hrs`, "Non-Billable Hours"]}
                                        labelFormatter={(label) => `Day ${label} of ${formattedMonthLabel}`}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="nonBillable" name="Non-Billable Hours" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_monthly_billable_vs_non_billable":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Billable vs Non-Billable Hours (Daily)
                                </p>
                                <p className="text-[11px] text-muted">
                                    Hours logged for each day of {formattedMonthLabel}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_monthly_billable_vs_non_billable", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={monthlyData.days} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <RechartsTooltip
                                        formatter={(value: any, name: any) => [
                                            `${value} hrs`,
                                            name === "billable" || name === "Billable Hours" ? "Billable" : "Non-Billable",
                                        ]}
                                        labelFormatter={(label) => `Day ${label} of ${formattedMonthLabel}`}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="billable" name="Billable Hours" fill="#22c55e" stackId="a" radius={[0, 0, 0, 0]} />
                                    <Bar dataKey="nonBillable" name="Non-Billable Hours" fill="#ef4444" stackId="a" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_monthly_task_count":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Daily Task Count (Entire Month)
                                </p>
                                <p className="text-[11px] text-muted">
                                    Unique tasks worked on per day in {formattedMonthLabel}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_monthly_task_count", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={monthlyData.days} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
                                    <RechartsTooltip
                                        formatter={(value: any) => [`${value} tasks`, "Task Count"]}
                                        labelFormatter={(label) => `Day ${label} of ${formattedMonthLabel}`}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="taskCount" name="Active Tasks Count" fill="#0078d4" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );
            case "section_yearly_metrics":
                return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 h-full">
                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                                <Clock className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Total Annual Hours</p>
                                <p className="text-lg font-bold text-foreground">
                                    {yearlyData.totals.totalHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                                <DollarSign className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Annual Billable Hours</p>
                                <p className="text-lg font-bold text-emerald-500">
                                    {yearlyData.totals.billableHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center">
                                <Clock className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Annual Non-Billable</p>
                                <p className="text-lg font-bold text-rose-500">
                                    {yearlyData.totals.nonBillableHours} hrs
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-border bg-card p-3.5 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
                                <ListTodo className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-[11px] text-muted">Tasks (Entire Year)</p>
                                <p className="text-lg font-bold text-purple-500">
                                    {yearlyData.totals.taskCount}
                                </p>
                            </div>
                        </div>
                    </div>
                );

            case "chart_yearly_billable_vs_non_billable":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Billable vs Non-Billable Hours (Jan–Dec {selectedYear})
                                </p>
                                <p className="text-[11px] text-muted">
                                    Full annual breakdown by month
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_yearly_billable_vs_non_billable", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={yearlyData.months} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <RechartsTooltip
                                        formatter={(value: any, name: any) => [
                                            `${value} hrs`,
                                            name === "billable" || name === "Billable Hours" ? "Billable" : "Non-Billable",
                                        ]}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="billable" name="Billable Hours" fill="#22c55e" stackId="yr" radius={[0, 0, 0, 0]} />
                                    <Bar dataKey="nonBillable" name="Non-Billable Hours" fill="#ef4444" stackId="yr" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_yearly_task_count":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <p className="text-xs font-semibold text-foreground">
                                    Task Count by Month (Jan–Dec {selectedYear})
                                </p>
                                <p className="text-[11px] text-muted">
                                    Unique tasks worked on across each month of {selectedYear}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_yearly_task_count", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={yearlyData.months} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
                                    <RechartsTooltip
                                        formatter={(value: any) => [`${value} tasks`, "Task Count"]}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                                    />
                                    <Bar dataKey="taskCount" name="Active Tasks Count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="space-y-8">
            {/* View Mode & Filter Controls in ONE Unified Card */}
            {(isEditMode || isVisible("filter_analytics_bar")) && (
                <DashboardWidgetWrapper
                    widgetId="filter_analytics_bar"
                    category="filters"
                    name="Personal Analytics & Trends Filter Bar"
                    isEditMode={isEditMode}
                    isVisible={isVisible("filter_analytics_bar")}
                    onMoveLeft={() => moveWidget && moveWidget("filter_analytics_bar", "left")}
                    onMoveRight={() => moveWidget && moveWidget("filter_analytics_bar", "right")}
                    onMoveUp={() => moveWidget && moveWidget("filter_analytics_bar", "up")}
                    onMoveDown={() => moveWidget && moveWidget("filter_analytics_bar", "down")}
                    onToggleVisibility={() => toggleWidgetVisibility && toggleWidgetVisibility("filter_analytics_bar")}
                    onDropReorder={(src, tgt) => reorderWidgets && reorderWidgets("filters", src, tgt)}
                    className="w-full"
                >
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                                <BarChart2 className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-base sm:text-lg font-semibold tracking-tight text-foreground truncate">
                                    Personal Analytics & Trends
                                </h2>
                                <p className="text-xs text-muted truncate">
                                    {activeTab === "week" && `Your weekly activity overview`}
                                    {activeTab === "month" && `Your monthly breakdown (${formattedMonthLabel})`}
                                    {activeTab === "year" && `Your yearly breakdown (${selectedYear})`}
                                    {activeTab === "all" && `Comprehensive personal weekly, monthly, and yearly insights`}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
                            {/* View Mode Navigation Tabs */}
                            <div className="inline-flex flex-wrap rounded-lg bg-background p-1 border border-border text-xs font-medium gap-1 sm:gap-0">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("all")}
                                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md transition-colors ${
                                        activeTab === "all"
                                            ? "bg-emerald-500 text-white font-medium shadow"
                                            : "text-muted hover:text-foreground"
                                    }`}
                                >
                                    All Analytics
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("week")}
                                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md transition-colors ${
                                        activeTab === "week"
                                            ? "bg-emerald-500 text-white font-medium shadow"
                                            : "text-muted hover:text-foreground"
                                    }`}
                                >
                                    Weekly View
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("month")}
                                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md transition-colors ${
                                        activeTab === "month"
                                            ? "bg-emerald-500 text-white font-medium shadow"
                                            : "text-muted hover:text-foreground"
                                    }`}
                                >
                                    Monthly
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("year")}
                                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md transition-colors ${
                                        activeTab === "year"
                                            ? "bg-emerald-500 text-white font-medium shadow"
                                            : "text-muted hover:text-foreground"
                                    }`}
                                >
                                    Yearly
                                </button>
                            </div>

                            {/* Month Picker Controls (visible for month & all) */}
                            {(activeTab === "all" || activeTab === "month") && (
                                <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground">
                                    <span className="text-[11px] text-muted mr-1 font-medium hidden sm:inline">Month:</span>
                                    <button
                                        type="button"
                                        onClick={() => shiftMonth(-1)}
                                        className="p-1 rounded-md hover:bg-card text-muted hover:text-foreground transition-colors"
                                        title="Previous month"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </button>

                                    <span className="font-semibold min-w-[110px] text-center text-xs">
                                        {formattedMonthLabel}
                                    </span>

                                    <div className="relative">
                                        <input
                                            type="month"
                                            value={selectedMonth}
                                            onChange={(e) => {
                                                if (e.target.value) setSelectedMonth(e.target.value);
                                            }}
                                            className="absolute inset-0 opacity-0 cursor-pointer w-full"
                                            aria-label="Select month"
                                        />
                                        <div className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-muted hover:text-foreground cursor-pointer pointer-events-none">
                                            <Calendar className="h-3 w-3" />
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => shiftMonth(1)}
                                        className="p-1 rounded-md hover:bg-card text-muted hover:text-foreground transition-colors"
                                        title="Next month"
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </button>
                                </div>
                            )}

                            {/* Year Selector Controls (visible for year & all) */}
                            {(activeTab === "all" || activeTab === "year") && (
                                <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground">
                                    <span className="text-[11px] text-muted mr-1 font-medium hidden sm:inline">Year:</span>
                                    <button
                                        type="button"
                                        onClick={() => shiftYear(-1)}
                                        className="p-1 rounded-md hover:bg-card text-muted hover:text-foreground transition-colors"
                                        title="Previous year"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </button>

                                    <div className="relative">
                                        <select
                                            value={selectedYear}
                                            onChange={(e) => setSelectedYear(Number(e.target.value))}
                                            className="font-semibold bg-transparent border-0 cursor-pointer text-xs focus:ring-0 text-center py-0.5"
                                        >
                                            {availableYears.map((yr) => (
                                                <option key={yr} value={yr} className="bg-card text-foreground">
                                                    {yr}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => shiftYear(1)}
                                        className="p-1 rounded-md hover:bg-card text-muted hover:text-foreground transition-colors"
                                        title="Next year"
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </DashboardWidgetWrapper>
            )}

            {/* ══════════════════════════════════════════════════════════════════════
                UNIFIED ANALYTICS & CHARTS GRID (Weekly, Monthly, Yearly)
            ══════════════════════════════════════════════════════════════════════ */}
            {visibleChartWidgets.length > 0 && (
                <div className="space-y-6">
                    <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 w-full">
                        {visibleChartWidgets.map((w) => (
                            <DashboardWidgetWrapper
                                key={w.id}
                                widgetId={w.id}
                                category={w.category}
                                name={w.name}
                                isEditMode={isEditMode}
                                isVisible={isVisible(w.id)}
                                size={getSize(w.id)}
                                onSizeChange={(sz) => setWidgetSize && setWidgetSize(w.id, sz)}
                                onMoveLeft={() => moveWidget && moveWidget(w.id, "left")}
                                onMoveRight={() => moveWidget && moveWidget(w.id, "right")}
                                onMoveUp={() => moveWidget && moveWidget(w.id, "up")}
                                onMoveDown={() => moveWidget && moveWidget(w.id, "down")}
                                onToggleVisibility={() => toggleWidgetVisibility && toggleWidgetVisibility(w.id)}
                                onDropReorder={(src, tgt) => reorderWidgets && reorderWidgets(["weekly_charts", "monthly_charts", "yearly_charts"], src, tgt)}
                                className={`h-full ${getChartSpan(w.id)}`}
                            >
                                {renderChart(w.id)}
                            </DashboardWidgetWrapper>
                        ))}
                    </section>
                </div>
            )}
        </div>
    );
}
