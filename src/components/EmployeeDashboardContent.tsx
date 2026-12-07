"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SkeletonDashboard } from "@/components/Skeleton";
import {
    fetchUsersAction,
    fetchProjectsAction,
    fetchTasksAction,
    getCurrentUserAction,
} from "@/app/actions";
import type { User, Project, Task } from "@/types";
import {
    LayoutDashboard,
    FolderKanban,
    CheckSquare,
    BarChart3,
    Clock4,
    Clock,
    ListTodo,
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import dynamic from "next/dynamic";
import TimeTrackerWidget from "@/components/TimeTrackerWidget";
import { useDashboardCustomization } from "@/lib/dashboardCustomization";
import DashboardEditBar from "@/components/dashboard/DashboardEditBar";
import DashboardWidgetWrapper from "@/components/dashboard/DashboardWidgetWrapper";
import DashboardNotificationsCard from "@/components/dashboard/DashboardNotificationsCard";
import DashboardCalendarCard from "@/components/dashboard/DashboardCalendarCard";

const EmployeeCharts = dynamic(() => import("@/components/EmployeeCharts"), {
    ssr: false,
});

function toLocalISODate(d: Date) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getWeekRangeFromDate(base: Date): { startISO: string; endISO: string } {
    const day = base.getDay();
    const diffToMonday = (day + 6) % 7;
    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - diffToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return { startISO: toLocalISODate(monday), endISO: toLocalISODate(sunday) };
}

function addDaysISO(iso: string, days: number) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    return toLocalISODate(dt);
}

function formatDateShortWithYear(iso: string) {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "2-digit",
        year: "numeric",
    });
}

import { useUser } from "@/components/UserProvider";

export default function EmployeeDashboardContent({ currentEmployeeId: propId }: { currentEmployeeId?: number }) {
    const router = useRouter();
    const { user: currentUser } = useUser();

    const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(propId ?? null);
    const [hydrated, setHydrated] = useState(false);

    const initialWeek = getWeekRangeFromDate(new Date());
    const [weekStartISO, setWeekStartISO] = useState<string>(initialWeek.startISO);
    const [weekEndISO, setWeekEndISO] = useState<string>(initialWeek.endISO);
    const [users, setUsers] = useState<User[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (propId) {
            setCurrentEmployeeId(propId);
            return;
        }
        if (currentUser?.id) {
            setCurrentEmployeeId(currentUser.id);
            return;
        }
        async function loadSession() {
            try {
                const session = await getCurrentUserAction();
                if (session?.id) {
                    setCurrentEmployeeId(session.id);
                }
            } catch (error) {
                console.error("Failed to load session:", error);
            }
        }
        loadSession();
    }, [propId, currentUser?.id]);

    useEffect(() => {
        Promise.all([
            fetchUsersAction(),
            fetchProjectsAction(),
            fetchTasksAction(),
        ]).then(([u, p, t]) => {
            setUsers(u);
            setProjects(p);
            setTasks(t);
            setIsLoading(false);
            setHydrated(true);
        });
    }, []);

    const employee =
        currentEmployeeId != null
            ? users.find((u) => u.id === currentEmployeeId)
            : undefined;
    const employeeName = employee?.name ?? currentUser?.name ?? "Employee";

    const employeeTasks = useMemo(
        () =>
            currentEmployeeId == null
                ? []
                : tasks.filter((t) => t.assigneeIds.includes(currentEmployeeId)),
        [tasks, currentEmployeeId]
    );

    const employeeProjects = useMemo(() => {
        if (currentEmployeeId == null) return [];
        const assignedProjectIds = new Set(employeeTasks.map((t) => t.projectId));
        return projects.filter(
            (p) =>
                (p.teamMemberIds && p.teamMemberIds.includes(currentEmployeeId)) ||
                p.teamLeadId === currentEmployeeId ||
                p.managerId === currentEmployeeId ||
                p.coordinatorId === currentEmployeeId ||
                assignedProjectIds.has(p.id)
        );
    }, [projects, currentEmployeeId, employeeTasks]);

    const totalProjects = employeeProjects.length;

    // Unique tasks for this employee across all time (grouped by project and task name)
    const uniqueEmployeeTasks = useMemo(() => {
        const map = new Map<string, Task>();
        for (const t of employeeTasks) {
            const key = `${t.projectId}-${t.name}`;
            if (!map.has(key)) {
                map.set(key, t);
            }
        }
        return Array.from(map.values());
    }, [employeeTasks]);

    const totalTasks = uniqueEmployeeTasks.length;
    const inProgressTasks = useMemo(() => uniqueEmployeeTasks.filter((t) => t.status === "In Progress").length, [uniqueEmployeeTasks]);
    const notStartedTasks = useMemo(() => uniqueEmployeeTasks.filter((t) => t.status === "Not Started").length, [uniqueEmployeeTasks]);

    const todayISO = toLocalISODate(new Date());
    const todayHours = employeeTasks
        .filter((t) => t.date === todayISO)
        .reduce((sum, t) => sum + t.workedHours, 0);

    const weekDays = useMemo(() => {
        const days: string[] = [];
        for (let i = 0; i < 7; i++) {
            days.push(addDaysISO(weekStartISO, i));
        }
        return days;
    }, [weekStartISO]);

    const weekTasks = useMemo(
        () =>
            employeeTasks.filter(
                (t) =>
                    t.date >= weekStartISO &&
                    t.date <= weekEndISO &&
                    t.workedHours > 0
            ),
        [employeeTasks, weekStartISO, weekEndISO]
    );

    const thisWeekHours = employeeTasks
        .filter((t) => t.date >= weekStartISO && t.date <= weekEndISO)
        .reduce((sum, t) => sum + (t.workedHours || 0), 0);

    const projectsByStatus = useMemo(() => {
        const map: Record<string, number> = {};
        for (const p of employeeProjects) {
            map[p.status] = (map[p.status] ?? 0) + 1;
        }
        return Object.entries(map).map(([status, value]) => ({ name: status, value }));
    }, [employeeProjects]);

    const tasksByStatus = useMemo(() => {
        const map: Record<string, number> = {};
        for (const t of uniqueEmployeeTasks) {
            map[t.status] = (map[t.status] ?? 0) + 1;
        }
        return Object.entries(map).map(([status, value]) => ({ name: status, value }));
    }, [uniqueEmployeeTasks]);

    const tasksByDate = useMemo(() => {
        const map = new Map<string, Set<string>>();
        for (const t of employeeTasks.filter((t) => t.date >= weekStartISO && t.date <= weekEndISO)) {
            if (!map.has(t.date)) {
                map.set(t.date, new Set<string>());
            }
            map.get(t.date)!.add(`${t.projectId}-${t.name}`);
        }
        return weekDays.map((date) => ({
            date,
            count: map.get(date)?.size ?? 0,
        }));
    }, [employeeTasks, weekStartISO, weekEndISO, weekDays]);

    const timesheetByDate = useMemo(() => {
        const map: Record<
            string,
            { total: number; billable: number; nonBillable: number }
        > = {};

        for (const day of weekDays) {
            map[day] = { total: 0, billable: 0, nonBillable: 0 };
        }

        for (const t of employeeTasks.filter((t) => t.date >= weekStartISO && t.date <= weekEndISO)) {
            if (!map[t.date]) {
                map[t.date] = { total: 0, billable: 0, nonBillable: 0 };
            }
            const bucket = map[t.date];
            const hours = t.workedHours || 0;
            bucket.total += hours;

            const billingType = (t as any).billingType as
                | "billable"
                | "non-billable"
                | undefined;

            if (billingType === "billable") {
                bucket.billable += hours;
            } else {
                bucket.nonBillable += hours;
            }
        }

        return weekDays.map((date) => ({
            date,
            total: map[date].total,
            billable: map[date].billable,
            nonBillable: map[date].nonBillable,
        }));
    }, [employeeTasks, weekStartISO, weekEndISO, weekDays]);

    const totalAllTimeHours = useMemo(() => {
        return employeeTasks.reduce((sum, t) => sum + (t.workedHours || 0), 0);
    }, [employeeTasks]);

    const weekRangeLabel = `${formatDateShortWithYear(
        weekStartISO
    )} – ${formatDateShortWithYear(weekEndISO)}`;

    const goToPreviousWeek = () => {
        setWeekStartISO((prev) => addDaysISO(prev, -7));
        setWeekEndISO((prev) => addDaysISO(prev, -7));
    };

    const goToNextWeek = () => {
        setWeekStartISO((prev) => addDaysISO(prev, 7));
        setWeekEndISO((prev) => addDaysISO(prev, 7));
    };

    const handleWeekPickerChange = (value: string) => {
        if (!value) return;
        const { startISO, endISO } = getWeekRangeFromDate(new Date(value));
        setWeekStartISO(startISO);
        setWeekEndISO(endISO);
    };

    const {
        isEditMode,
        setIsEditMode,
        isWidgetVisible,
        getWidgetSize,
        getOrderedWidgets,
        moveWidget,
        reorderWidgets,
        toggleWidgetVisibility,
        setWidgetSize,
        resetAll,
    } = useDashboardCustomization(currentEmployeeId, "employee");

    const orderedKpiCards = useMemo(() => {
        return getOrderedWidgets("kpi_cards").filter((w) => isEditMode || isWidgetVisible(w.id));
    }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

    const orderedOverviewWidgets = useMemo(() => {
        return getOrderedWidgets("overview_widgets").filter((w) => isEditMode || isWidgetVisible(w.id));
    }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

    if (!hydrated || isLoading) {
        return <SkeletonDashboard />;
    }

    if (currentEmployeeId === null) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-background text-muted">
                No employee selected. Please go back and log in as an employee.
            </main>
        );
    }

    const renderKpiCard = (widgetId: string) => {
        switch (widgetId) {
            case "card_total_projects":
                return (
                    <button
                        type="button"
                        onClick={() => router.push("/employee/projects")}
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-emerald-500 hover:bg-card/90 transition w-full h-full"
                    >
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                            <FolderKanban className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-xs text-muted mb-0.5">Total Projects</p>
                            <p className="text-xl font-semibold underline decoration-emerald-500 underline-offset-4">
                                {totalProjects}
                            </p>
                        </div>
                    </button>
                );

            case "card_total_tasks":
                return (
                    <button
                        type="button"
                        onClick={() => {
                            if (currentEmployeeId) {
                                if (propId) {
                                    router.push(`/admin/reports/employee-tasks/${currentEmployeeId}`);
                                } else {
                                    router.push(`/employee/reports/employee-tasks/${currentEmployeeId}`);
                                }
                            } else {
                                router.push("/employee/reports/employee-tasks");
                            }
                        }}
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-emerald-500 hover:bg-card/90 transition w-full h-full"
                    >
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/10 text-sky-500">
                            <CheckSquare className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-xs text-muted mb-0.5">Total Tasks</p>
                            <p className="text-xl font-semibold underline decoration-emerald-500 underline-offset-4">
                                {totalTasks}
                            </p>
                        </div>
                    </button>
                );

            case "card_in_progress_tasks":
                return (
                    <button
                        type="button"
                        onClick={() => router.push("/employee/tasks")}
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-blue-500 hover:bg-card/90 transition w-full h-full"
                    >
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                            <Clock className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-xs text-muted mb-0.5">In Progress Tasks</p>
                            <p className="text-xl font-semibold text-blue-500 underline decoration-blue-500 underline-offset-4">
                                {inProgressTasks}
                            </p>
                        </div>
                    </button>
                );

            case "card_not_started_tasks":
                return (
                    <button
                        type="button"
                        onClick={() => router.push("/employee/tasks")}
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-slate-500 hover:bg-card/90 transition w-full h-full"
                    >
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-500/10 text-slate-400">
                            <ListTodo className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-xs text-muted mb-0.5">Not Started Tasks</p>
                            <p className="text-xl font-semibold text-slate-400 underline decoration-slate-400 underline-offset-4">
                                {notStartedTasks}
                            </p>
                        </div>
                    </button>
                );

            case "card_timesheet_week":
                return (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 w-full h-full">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                            <Clock4 className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-xs text-muted mb-1">Timesheet (week)</p>
                            <p className="text-xl font-semibold">
                                {thisWeekHours.toFixed(2)}
                            </p>
                        </div>
                    </div>
                );

            case "card_logged_today":
                return (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 w-full h-full">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                            <Clock4 className="h-5 w-5" />
                        </span>
                        <div className="flex flex-col">
                            <p className="text-xs text-muted mb-1">Logged today</p>
                            <p className="text-xl font-semibold">
                                {todayHours.toFixed(2)}
                            </p>
                        </div>
                    </div>
                );

            case "card_total_logged":
                return (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 w-full h-full">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                            <Clock4 className="h-5 w-5" />
                        </span>
                        <div className="flex flex-col">
                            <p className="text-xs text-muted mb-1">Total logged</p>
                            <p className="text-xl font-semibold">
                                {totalAllTimeHours.toFixed(2)}
                            </p>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    const renderOverviewWidget = (widgetId: string) => {
        switch (widgetId) {
            case "card_notifications":
                return (
                    <DashboardNotificationsCard
                        userId={currentEmployeeId}
                        role="employee"
                    />
                );

            /*
            case "card_calendar":
                return <DashboardCalendarCard />;
            */

            default:
                return null;
        }
    };

    return (
        <div className="space-y-6">
            {/* Dashboard Edit Mode Banner */}
            <DashboardEditBar
                isEditMode={isEditMode}
                onToggleEditMode={() => setIsEditMode(!isEditMode)}
                onResetLayout={resetAll}
            />

            {/* Header with week selector on right */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2 text-muted text-xs mb-1">
                        <LayoutDashboard className="h-4 w-4" />
                        <span>Employee Dashboard</span>
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Welcome back, {employeeName}
                    </h1>
                    <p className="text-sm text-muted">
                        Overview of your projects, tasks, and time tracking.
                    </p>
                </div>

                {/* Top-right Controls */}
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                    {/* Time Tracker Widget */}
                    {(isEditMode || isWidgetVisible("card_time_tracker")) && (
                        <div className="hidden sm:block">
                            <TimeTrackerWidget employeeId={currentEmployeeId} />
                        </div>
                    )}

                    {/* Week range control */}
                    {(isEditMode || isWidgetVisible("filter_header_week")) && (
                        <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted h-[38px]">
                            <button
                                type="button"
                                onClick={goToPreviousWeek}
                                className="p-1 rounded-md hover:bg-background/80 transition-colors"
                                title="Previous week"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>

                            <div className="flex items-center gap-2">
                                <span className="font-medium text-foreground">
                                    {weekRangeLabel}
                                </span>
                                <div
                                    className="relative h-7 w-7 cursor-pointer"
                                    onClick={() => {
                                        const input = document.getElementById('dashboard-date-picker') as HTMLInputElement;
                                        if (input) {
                                            if (typeof input.showPicker === 'function') {
                                                input.showPicker();
                                            } else {
                                                input.click();
                                            }
                                        }
                                    }}
                                >
                                    <input
                                        id="dashboard-date-picker"
                                        type="date"
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                                        value={weekStartISO}
                                        onChange={(e) => handleWeekPickerChange(e.target.value)}
                                        aria-label="Select week date"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center rounded-md border border-border bg-background text-muted hover:bg-card pointer-events-none z-10">
                                        <CalendarIcon className="h-3.5 w-3.5" />
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={goToNextWeek}
                                className="p-1.5 rounded-lg hover:bg-background/80 transition-colors"
                                title="Next week"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Mobile Time Tracker Widget */}
            {(isEditMode || isWidgetVisible("card_time_tracker")) && (
                <div className="sm:hidden">
                    <TimeTrackerWidget employeeId={currentEmployeeId} className="w-full flex justify-between" />
                </div>
            )}

            {/* Reorderable Summary KPI cards (flexibly fits full width & responsive) */}
            {orderedKpiCards.length > 0 && (
                <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4 w-full">
                    {orderedKpiCards.map((w) => (
                        <DashboardWidgetWrapper
                            key={w.id}
                            widgetId={w.id}
                            category="kpi_cards"
                            name={w.name}
                            isEditMode={isEditMode}
                            isVisible={isWidgetVisible(w.id)}
                            onMoveLeft={() => moveWidget(w.id, "left")}
                            onMoveRight={() => moveWidget(w.id, "right")}
                            onMoveUp={() => moveWidget(w.id, "up")}
                            onMoveDown={() => moveWidget(w.id, "down")}
                            onToggleVisibility={() => toggleWidgetVisibility(w.id)}
                            onDropReorder={(src, tgt) => reorderWidgets("kpi_cards", src, tgt)}
                            className="w-full h-full min-w-0"
                        >
                            {renderKpiCard(w.id)}
                        </DashboardWidgetWrapper>
                    ))}
                </section>
            )}

            {/* Activity & Schedule Overview Section (Notifications + Calendar & Birthdays) */}
            {orderedOverviewWidgets.length > 0 && (
                <section className={`grid gap-6 ${orderedOverviewWidgets.length === 1 ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
                    {orderedOverviewWidgets.map((w) => (
                        <DashboardWidgetWrapper
                            key={w.id}
                            widgetId={w.id}
                            category="overview_widgets"
                            name={w.name}
                            isEditMode={isEditMode}
                            isVisible={isWidgetVisible(w.id)}
                            onMoveLeft={() => moveWidget(w.id, "left")}
                            onMoveRight={() => moveWidget(w.id, "right")}
                            onMoveUp={() => moveWidget(w.id, "up")}
                            onMoveDown={() => moveWidget(w.id, "down")}
                            onToggleVisibility={() => toggleWidgetVisibility(w.id)}
                            onDropReorder={(src, tgt) => reorderWidgets("overview_widgets", src, tgt)}
                            className="h-full min-w-0"
                        >
                            {renderOverviewWidget(w.id)}
                        </DashboardWidgetWrapper>
                    ))}
                </section>
            )}

            {/* Dynamic Charts */}
            <EmployeeCharts
                projectsByStatus={projectsByStatus}
                tasksByStatus={tasksByStatus}
                tasksByDate={tasksByDate}
                timesheetByDate={timesheetByDate}
                tasks={employeeTasks}
                isWidgetVisible={isWidgetVisible}
                getWidgetSize={getWidgetSize}
                isEditMode={isEditMode}
                getOrderedWidgets={getOrderedWidgets}
                moveWidget={moveWidget}
                reorderWidgets={reorderWidgets}
                toggleWidgetVisibility={toggleWidgetVisibility}
                setWidgetSize={setWidgetSize}
            />
        </div>
    );
}
