"use client";

import React, { useState, useMemo } from "react";
import {
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    LineChart,
    Line,
    CartesianGrid,
    ResponsiveContainer,
} from "recharts";
import {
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
import type { Task as TaskType } from "@/app/actions";

const COLORS = ["#22c55e", "#ef4444", "#eab308", "#3b82f6", "#a855f7"];

import type { ChartSize, WidgetCategory, WidgetConfig } from "@/lib/dashboardCustomization";
import DashboardWidgetWrapper from "@/components/dashboard/DashboardWidgetWrapper";

interface AdminDashboardChartsProps {
    projectStatusData: { name: string; value: number }[];
    clientStatusData: { name: string; value: number }[];
    tasksByStatusData: { name: string; value: number }[];
    tasksByDateData: { date: string; count: number }[];
    hoursByDateData: { date: string; hours: number }[];
    billableHoursByDateData: { date: string; hours: number }[];
    nonBillableHoursByDateData: { date: string; hours: number }[];
    selectedEmployeeName: string;
    dateLabel: string;
    tasks?: TaskType[];
    isWidgetVisible?: (id: string) => boolean;
    getWidgetSize?: (id: string) => ChartSize;
    isEditMode?: boolean;
    getOrderedWidgets?: (category?: WidgetCategory | WidgetCategory[]) => WidgetConfig[];
    moveWidget?: (widgetId: string, direction: "up" | "down" | "left" | "right") => void;
    reorderWidgets?: (category: WidgetCategory | WidgetCategory[] | undefined, sourceId: string, targetId: string) => void;
    toggleWidgetVisibility?: (widgetId: string) => void;
    setWidgetSize?: (widgetId: string, size: ChartSize) => void;
}

export default function AdminDashboardCharts({
    projectStatusData,
    clientStatusData,
    tasksByStatusData,
    tasksByDateData,
    hoursByDateData,
    billableHoursByDateData,
    nonBillableHoursByDateData,
    selectedEmployeeName,
    dateLabel,
    tasks = [],
    isWidgetVisible,
    getWidgetSize,
    isEditMode = false,
    getOrderedWidgets,
    moveWidget,
    reorderWidgets,
    toggleWidgetVisibility,
    setWidgetSize,
}: AdminDashboardChartsProps) {
    const isVisible = (id: string) => (isWidgetVisible ? isWidgetVisible(id) : true);
    const getSize = (id: string): ChartSize => (getWidgetSize ? getWidgetSize(id) : "normal");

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

                if (t.billingType === "billable") {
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

                if (t.billingType === "billable") {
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

    const getChartHeight = (id: string, defaultH: string = "h-[260px]") => {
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

    // Dynamic widget collections (unified across weekly, monthly, yearly)
    const allChartWidgets = useMemo(() => {
        if (getOrderedWidgets) {
            return getOrderedWidgets(["weekly_charts", "monthly_charts", "yearly_charts"]);
        }
        return [
            { id: "chart_projects_by_status", name: "Projects by Status", description: "Projects by Status chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_clients_by_status", name: "Clients by Status", description: "Clients by Status chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_tasks_by_status", name: "Tasks by Status", description: "Tasks by Status chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_tasks_by_date", name: "Tasks Count by Date", description: "Tasks Count by Date chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_timesheet_by_date", name: "Timesheet Hours by Date", description: "Timesheet Hours by Date chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_billable_by_date", name: "Billable Hours by Date", description: "Billable Hours by Date chart", category: "weekly_charts", visible: true, size: "normal" },
            { id: "chart_non_billable_by_date", name: "Non-Billable Hours by Date", description: "Non-Billable Hours by Date chart", category: "weekly_charts", visible: true, size: "normal" },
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
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-2">Projects by status</p>
                        <div className={`w-full ${getChartHeight("chart_projects_by_status", "h-[240px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={projectStatusData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={70}
                                        labelLine={false}
                                    >
                                        {projectStatusData.map((_, index) => (
                                            <Cell
                                                key={`p-proj-${index}`}
                                                fill={COLORS[index % COLORS.length]}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <ul className="mt-auto pt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-foreground">
                            {projectStatusData.map((s, i) => (
                                <li key={s.name} className="flex items-center gap-1.5">
                                    <span
                                        className="h-2 w-2 rounded-full shrink-0"
                                        style={{ backgroundColor: COLORS[i % COLORS.length] }}
                                    />
                                    <span>{s.name}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                );

            case "chart_clients_by_status":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-2">Clients by status</p>
                        <div className={`w-full ${getChartHeight("chart_clients_by_status", "h-[240px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={clientStatusData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={70}
                                        labelLine={false}
                                    >
                                        {clientStatusData.map((_, index) => (
                                            <Cell
                                                key={`p-client-${index}`}
                                                fill={COLORS[index % COLORS.length]}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <ul className="mt-auto pt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-foreground">
                            {clientStatusData.map((s, i) => (
                                <li key={s.name} className="flex items-center gap-1.5">
                                    <span
                                        className="h-2 w-2 rounded-full shrink-0"
                                        style={{ backgroundColor: COLORS[i % COLORS.length] }}
                                    />
                                    <span>{s.name}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                );

            case "chart_tasks_by_status":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-1">Tasks by status</p>
                        <p className="text-[11px] text-muted mb-2">
                            {selectedEmployeeName}, {dateLabel}
                        </p>
                        <div className={`w-full ${getChartHeight("chart_tasks_by_status", "h-[240px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={tasksByStatusData}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={70}
                                        labelLine={false}
                                    >
                                        {tasksByStatusData.map((_, index) => (
                                            <Cell
                                                key={`p-task-${index}`}
                                                fill={COLORS[index % COLORS.length]}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <ul className="mt-auto pt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-foreground">
                            {tasksByStatusData.map((s, i) => (
                                <li key={s.name} className="flex items-center gap-1.5">
                                    <span
                                        className="h-2 w-2 rounded-full shrink-0"
                                        style={{ backgroundColor: COLORS[i % COLORS.length] }}
                                    />
                                    <span>{s.name}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                );

            case "chart_tasks_by_date":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-1">Tasks count by date (Weekly)</p>
                        <p className="text-[11px] text-muted mb-2">
                            {selectedEmployeeName}, {dateLabel}
                        </p>
                        <div className={`w-full ${getChartHeight("chart_tasks_by_date", "h-[260px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={tasksByDateData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 10, fill: "#9ca3af" }}
                                    />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
                                    <Tooltip />
                                    <Bar dataKey="count" fill="#22c55e" name="Tasks Count" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_timesheet_by_date":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-1">
                            Timesheet hours by date
                        </p>
                        <p className="text-[11px] text-muted mb-2">
                            {selectedEmployeeName}, {dateLabel}
                        </p>
                        <div className={`w-full ${getChartHeight("chart_timesheet_by_date", "h-[260px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={hoursByDateData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 10, fill: "#9ca3af" }}
                                    />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <Tooltip />
                                    <Line
                                        type="monotone"
                                        dataKey="hours"
                                        name="Hours"
                                        stroke="#3b82f6"
                                        strokeWidth={2}
                                        dot={{ r: 3 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_billable_by_date":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-1">
                            Billable hours by date
                        </p>
                        <p className="text-[11px] text-muted mb-2">
                            {selectedEmployeeName}, {dateLabel}
                        </p>
                        <div className={`w-full ${getChartHeight("chart_billable_by_date", "h-[260px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={billableHoursByDateData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 10, fill: "#9ca3af" }}
                                    />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <Tooltip />
                                    <Line
                                        type="monotone"
                                        dataKey="hours"
                                        name="Billable Hours"
                                        stroke="#22c55e"
                                        strokeWidth={2}
                                        dot={{ r: 3 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                );

            case "chart_non_billable_by_date":
                return (
                    <div className="rounded-xl border border-border bg-card p-4 flex flex-col h-full">
                        <p className="text-xs text-muted mb-1">
                            Non-Billable hours by date
                        </p>
                        <p className="text-[11px] text-muted mb-2">
                            {selectedEmployeeName}, {dateLabel}
                        </p>
                        <div className={`w-full ${getChartHeight("chart_non_billable_by_date", "h-[260px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={nonBillableHoursByDateData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 10, fill: "#9ca3af" }}
                                    />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <Tooltip />
                                    <Line
                                        type="monotone"
                                        dataKey="hours"
                                        name="Non-Billable Hours"
                                        stroke="#ef4444"
                                        strokeWidth={2}
                                        dot={{ r: 3 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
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
                                    <Tooltip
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
                                    <Tooltip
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
                                    <Tooltip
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
                                    <Tooltip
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
                                    <Tooltip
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
                                    Active tasks worked across each month of {selectedYear}
                                </p>
                            </div>
                        </div>
                        <div className={`w-full ${getChartHeight("chart_yearly_task_count", "h-[280px]")}`}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={yearlyData.months} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb/30" />
                                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
                                    <Tooltip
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
                    name="Analytics & Trends Unified Filter Bar"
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
                                    Analytics & Trends
                                </h2>
                                <p className="text-xs text-muted truncate">
                                    {activeTab === "week" && `Weekly overview (${dateLabel})`}
                                    {activeTab === "month" && `Monthly breakdown (${formattedMonthLabel})`}
                                    {activeTab === "year" && `Yearly breakdown (${selectedYear})`}
                                    {activeTab === "all" && `Comprehensive weekly, monthly, and yearly insights`}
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
