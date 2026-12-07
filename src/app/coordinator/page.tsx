"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/components/UserProvider";
import { SkeletonDashboard } from "@/components/Skeleton";
import {
  fetchProjectsAction,
  fetchTasksAction,
  fetchTimesheetsAction,
  fetchUsersAction,
} from "@/app/actions";
import type { Project, Task, Timesheet, User } from "@/types";
import {
  FolderKanban,
  ClipboardList,
  CheckSquare,
  Clock,
  ListTodo,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { useDashboardCustomization } from "@/lib/dashboardCustomization";
import DashboardEditBar from "@/components/dashboard/DashboardEditBar";
import DashboardWidgetWrapper from "@/components/dashboard/DashboardWidgetWrapper";
import DashboardNotificationsCard from "@/components/dashboard/DashboardNotificationsCard";
import DashboardCalendarCard from "@/components/dashboard/DashboardCalendarCard";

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

export default function CoordinatorDashboard() {
  const router = useRouter();
  const { user } = useUser();
  const {
    isEditMode,
    setIsEditMode,
    isWidgetVisible,
    getOrderedWidgets,
    moveWidget,
    reorderWidgets,
    toggleWidgetVisibility,
    resetAll,
  } = useDashboardCustomization(user?.id, "coordinator");

  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    Promise.all([
      fetchProjectsAction(),
      fetchTasksAction(),
      fetchTimesheetsAction(),
      fetchUsersAction(),
    ])
      .then(([p, t, ts, u]) => {
        setProjects(p);
        setTasks(t);
        setTimesheets(ts);
        setUsers(u);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load dashboard data", err);
        setIsLoading(false);
      });
  }, [user]);

  // Filter projects by coordinatorId === user.id
  const coordinatedProjects = useMemo(() => {
    if (!user) return [];
    return projects.filter((p) => p.coordinatorId === user.id);
  }, [projects, user]);

  const coordinatedProjectIds = useMemo(() => {
    return new Set(coordinatedProjects.map((p) => p.id));
  }, [coordinatedProjects]);

  // Unique tasks belonging to coordinated projects
  const uniqueCoordinatedTasks = useMemo(() => {
    const map = new Map<string, Task>();
    for (const t of tasks) {
      if (coordinatedProjectIds.has(t.projectId)) {
        const key = `${t.projectId}-${t.name}`;
        if (!map.has(key)) {
          map.set(key, t);
        }
      }
    }
    return Array.from(map.values());
  }, [tasks, coordinatedProjectIds]);

  const inProgressTasks = useMemo(
    () => uniqueCoordinatedTasks.filter((t) => t.status === "In Progress").length,
    [uniqueCoordinatedTasks]
  );
  const notStartedTasks = useMemo(
    () => uniqueCoordinatedTasks.filter((t) => t.status === "Not Started").length,
    [uniqueCoordinatedTasks]
  );

  // Filter tasks belonging to coordinated projects
  const coordinatedTasks = useMemo(() => {
    return tasks.filter((t) => coordinatedProjectIds.has(t.projectId));
  }, [tasks, coordinatedProjectIds]);

  // Total hours logged this week on coordinated projects
  const hoursLoggedThisWeek = useMemo(() => {
    const { startISO, endISO } = getWeekRangeFromDate(new Date());
    return coordinatedTasks
      .filter((t) => t.date >= startISO && t.date <= endISO)
      .reduce((sum, t) => sum + (t.workedHours || 0), 0);
  }, [coordinatedTasks]);

  // Timesheets that have tasks on coordinated projects and are pending coordinator approval
  // A timesheet is pending if status is "Submitted" or "Approved by Admin"
  const pendingTimesheets = useMemo(() => {
    if (!user) return [];

    return timesheets.filter((ts) => {
      // Must be pending approval
      const isPendingStatus = ts.status === "Approved by Admin";
      if (!isPendingStatus) return false;

      // Find if employee has logged tasks in coordinated projects during this timesheet's week
      const weekStart = new Date(ts.weekStart);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      const endISO = weekEnd.toISOString().split("T")[0];

      const hasCoordinatedTasks = tasks.some(
        (t) =>
          t.assigneeIds.includes(ts.employeeId) &&
          t.date >= ts.weekStart &&
          t.date <= endISO &&
          coordinatedProjectIds.has(t.projectId)
      );

      return hasCoordinatedTasks;
    });
  }, [timesheets, tasks, coordinatedProjectIds, user]);

  const orderedKpiCards = useMemo(() => {
    return getOrderedWidgets("kpi_cards").filter((w) => isEditMode || isWidgetVisible(w.id));
  }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

  const orderedOverviewWidgets = useMemo(() => {
    return getOrderedWidgets("overview_widgets").filter((w) => isEditMode || isWidgetVisible(w.id));
  }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  const renderKpiCard = (widgetId: string) => {
    switch (widgetId) {
      case "card_coordinated_projects":
        return (
          <button
            type="button"
            onClick={() => router.push("/coordinator/projects")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 text-left hover:border-emerald-500 hover:bg-card/90 transition shadow-sm w-full h-full"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <FolderKanban className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">Coordinated Projects</p>
              <p className="text-2xl font-bold text-foreground">
                {coordinatedProjects.length}
              </p>
            </div>
          </button>
        );

      case "card_coordinated_tasks":
        return (
          <button
            type="button"
            onClick={() => router.push("/coordinator/tasks")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 text-left hover:border-emerald-500 hover:bg-card/90 transition shadow-sm w-full h-full"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20">
              <ClipboardList className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">Coordinated Tasks</p>
              <p className="text-2xl font-bold text-foreground">
                {uniqueCoordinatedTasks.length}
              </p>
            </div>
          </button>
        );

      case "card_in_progress_tasks":
        return (
          <button
            type="button"
            onClick={() => router.push("/coordinator/tasks")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 text-left hover:border-blue-500 hover:bg-card/90 transition shadow-sm w-full h-full"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20">
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">In Progress Tasks</p>
              <p className="text-2xl font-bold text-blue-500">
                {inProgressTasks}
              </p>
            </div>
          </button>
        );

      case "card_not_started_tasks":
        return (
          <button
            type="button"
            onClick={() => router.push("/coordinator/tasks")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 text-left hover:border-slate-500 hover:bg-card/90 transition shadow-sm w-full h-full"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-slate-500/10 text-slate-400 border border-slate-500/20">
              <ListTodo className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">Not Started Tasks</p>
              <p className="text-2xl font-bold text-slate-400">
                {notStartedTasks}
              </p>
            </div>
          </button>
        );

      case "card_pending_approvals":
        return (
          <button
            type="button"
            onClick={() => router.push("/coordinator/approvals")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 text-left hover:border-emerald-500 hover:bg-card/90 transition shadow-sm w-full h-full"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <CheckSquare className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">Pending Approvals</p>
              <p className="text-2xl font-bold text-foreground">
                {pendingTimesheets.length}
              </p>
            </div>
          </button>
        );

      case "card_weekly_hours":
        return (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-4 shadow-sm w-full h-full">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-500 border border-purple-500/20">
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs text-muted mb-0.5 font-medium">Weekly Logged Hours</p>
              <p className="text-2xl font-bold text-foreground">
                {hoursLoggedThisWeek.toFixed(1)} hrs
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
            userId={user?.id}
            role="coordinator"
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

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome back, {user?.name}
        </h1>
        <p className="text-sm text-muted">
          Here is what is happening with your coordinated projects today.
        </p>
      </div>

      {/* Stats (flexibly fits full width & responsive) */}
      {orderedKpiCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4 w-full">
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
        </div>
      )}

      {/* Activity & Schedule Overview Section (Notifications + Calendar & Birthdays) */}
      {orderedOverviewWidgets.length > 0 && (
        <div className={`grid gap-6 ${orderedOverviewWidgets.length === 1 ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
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
        </div>
      )}

      {/* Main layout widgets */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Projects Summary */}
        {(isEditMode || isWidgetVisible("widget_coordinated_projects_table")) && (
          <DashboardWidgetWrapper
            widgetId="widget_coordinated_projects_table"
            category="tables"
            name="Coordinated Projects Table"
            isEditMode={isEditMode}
            isVisible={isWidgetVisible("widget_coordinated_projects_table")}
            onMoveLeft={() => moveWidget("widget_coordinated_projects_table", "left")}
            onMoveRight={() => moveWidget("widget_coordinated_projects_table", "right")}
            onMoveUp={() => moveWidget("widget_coordinated_projects_table", "up")}
            onMoveDown={() => moveWidget("widget_coordinated_projects_table", "down")}
            onToggleVisibility={() => toggleWidgetVisibility("widget_coordinated_projects_table")}
            onDropReorder={(src, tgt) => reorderWidgets("tables", src, tgt)}
            className="h-full"
          >
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4 h-full">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <FolderKanban className="h-5 w-5 text-emerald-500" />
                  Projects
                </h2>
                <button
                  onClick={() => router.push("/coordinator/projects")}
                  className="text-xs text-emerald-500 hover:underline flex items-center gap-1"
                >
                  View all <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {coordinatedProjects.length === 0 ? (
                <p className="text-sm text-muted py-4">No projects assigned to you yet.</p>
              ) : (
                <div className="space-y-3">
                  {coordinatedProjects.slice(0, 5).map((project) => (
                    <div
                      key={project.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-background/50 border border-border/40"
                    >
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">{project.name}</h3>
                        <p className="text-xs text-muted">Code: {project.code}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          project.status === "Active"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {project.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DashboardWidgetWrapper>
        )}

        {/* Approvals Summary */}
        {(isEditMode || isWidgetVisible("widget_pending_approvals_list")) && (
          <DashboardWidgetWrapper
            widgetId="widget_pending_approvals_list"
            category="tables"
            name="Pending Approvals List"
            isEditMode={isEditMode}
            isVisible={isWidgetVisible("widget_pending_approvals_list")}
            onMoveLeft={() => moveWidget("widget_pending_approvals_list", "left")}
            onMoveRight={() => moveWidget("widget_pending_approvals_list", "right")}
            onMoveUp={() => moveWidget("widget_pending_approvals_list", "up")}
            onMoveDown={() => moveWidget("widget_pending_approvals_list", "down")}
            onToggleVisibility={() => toggleWidgetVisibility("widget_pending_approvals_list")}
            onDropReorder={(src, tgt) => reorderWidgets("tables", src, tgt)}
            className="h-full"
          >
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4 h-full">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-amber-500" />
                  Pending Approvals
                </h2>
                <button
                  onClick={() => router.push("/coordinator/approvals")}
                  className="text-xs text-amber-500 hover:underline flex items-center gap-1"
                >
                  Manage approvals <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {pendingTimesheets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center text-muted">
                  <TrendingUp className="h-8 w-8 text-muted/40 mb-2" />
                  <p className="text-sm">All caught up! No pending approvals.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingTimesheets.slice(0, 5).map((ts) => {
                    const emp = users.find((u) => u.id === ts.employeeId);
                    const empName = emp ? emp.name : `Employee #${ts.employeeId}`;
                    return (
                      <div
                        key={ts.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-background/50 border border-border/40"
                      >
                        <div>
                          <p className="text-sm font-semibold text-foreground">{empName}</p>
                          <p className="text-xs text-muted">Week: {ts.weekStart}</p>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-500 font-medium">
                          Pending
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </DashboardWidgetWrapper>
        )}
      </div>
    </div>
  );
}
