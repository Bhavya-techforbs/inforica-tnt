"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useUser } from "@/components/UserProvider";
import { SkeletonDashboard } from "@/components/Skeleton";
import {
  fetchClientProjectsAction,
  fetchClientCoordinatorsAction,
  fetchClientTasksAction,
} from "@/app/actions";
import {
  FolderKanban,
  Users,
  Activity,
  CheckCircle,
  Clock,
  ListTodo,
} from "lucide-react";
import { getHighestRole } from "@/lib/roles";
import { useDashboardCustomization } from "@/lib/dashboardCustomization";
import DashboardEditBar from "@/components/dashboard/DashboardEditBar";
import DashboardWidgetWrapper from "@/components/dashboard/DashboardWidgetWrapper";
import DashboardNotificationsCard from "@/components/dashboard/DashboardNotificationsCard";
import DashboardCalendarCard from "@/components/dashboard/DashboardCalendarCard";

export default function ClientDashboard() {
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
  } = useDashboardCustomization(user?.id, "client");

  const [projects, setProjects] = useState<any[]>([]);
  const [coordinators, setCoordinators] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user?.clientId) {
      setIsLoading(true);
      Promise.all([
        fetchClientProjectsAction(user.clientId),
        fetchClientCoordinatorsAction(user.clientId),
        fetchClientTasksAction(user.clientId),
      ])
        .then(([prjs, coords, tsks]) => {
          setProjects(prjs);
          setCoordinators(coords);
          setTasks(tsks);
          setIsLoading(false);
        })
        .catch((err) => {
          console.error("Error fetching client dashboard data:", err);
          setIsLoading(false);
        });
    }
  }, [user]);

  const uniqueClientTasks = useMemo(() => {
    const map = new Map<string, any>();
    tasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!map.has(key)) {
        map.set(key, t);
      }
    });
    return Array.from(map.values());
  }, [tasks]);

  const orderedKpiCards = useMemo(() => {
    return getOrderedWidgets("kpi_cards").filter((w) => isEditMode || isWidgetVisible(w.id));
  }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

  const orderedOverviewWidgets = useMemo(() => {
    return getOrderedWidgets("overview_widgets").filter((w) => isEditMode || isWidgetVisible(w.id));
  }, [getOrderedWidgets, isEditMode, isWidgetVisible]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === "Active").length;
  const completedProjects = projects.filter((p) => p.status === "Completed").length;
  const totalCoordinators = coordinators.length;

  const inProgressTasks = uniqueClientTasks.filter((t) => t.status === "In Progress").length;
  const notStartedTasks = uniqueClientTasks.filter((t) => t.status === "Not Started").length;

  const renderKpiCard = (widgetId: string) => {
    switch (widgetId) {
      case "card_total_projects":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-emerald-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">Total Projects</span>
              <div className="rounded-lg bg-emerald-500/10 p-2 border border-emerald-500/20">
                <FolderKanban className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight">{totalProjects}</h3>
              <p className="text-xs text-muted mt-1">Projects created under your account</p>
            </div>
          </div>
        );

      case "card_active_projects":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-emerald-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">Active Projects</span>
              <div className="rounded-lg bg-emerald-500/10 p-2 border border-emerald-500/20">
                <Activity className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight text-emerald-500">
                {activeProjects}
              </h3>
              <p className="text-xs text-muted mt-1">Currently in progress</p>
            </div>
          </div>
        );

      case "card_in_progress_tasks":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-blue-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">In Progress Tasks</span>
              <div className="rounded-lg bg-blue-500/10 p-2 border border-blue-500/20">
                <Clock className="h-5 w-5 text-blue-500" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight text-blue-500">
                {inProgressTasks}
              </h3>
              <p className="text-xs text-muted mt-1">Currently in progress</p>
            </div>
          </div>
        );

      case "card_not_started_tasks":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-slate-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">Not Started Tasks</span>
              <div className="rounded-lg bg-slate-500/10 p-2 border border-slate-500/20">
                <ListTodo className="h-5 w-5 text-slate-400" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight text-slate-400">
                {notStartedTasks}
              </h3>
              <p className="text-xs text-muted mt-1">Pending kickoff</p>
            </div>
          </div>
        );

      case "card_completed_projects":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-emerald-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">Completed Projects</span>
              <div className="rounded-lg bg-sky-500/10 p-2 border border-sky-500/20">
                <CheckCircle className="h-5 w-5 text-sky-500" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight text-sky-500">
                {completedProjects}
              </h3>
              <p className="text-xs text-muted mt-1">Successfully delivered</p>
            </div>
          </div>
        );

      /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
      case "card_coordinators":
        return (
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-emerald-500/30 w-full h-full">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">Coordinators</span>
              <div className="rounded-lg bg-amber-500/10 p-2 border border-amber-500/20">
                <Users className="h-5 w-5 text-amber-500" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-3xl font-semibold tracking-tight text-amber-500">
                {totalCoordinators}
              </h3>
              <p className="text-xs text-muted mt-1">Assigned coordinators</p>
            </div>
          </div>
        );
      */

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
            role="client"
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

      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted">
          Welcome back! Here is a summary of your projects.
        </p>
      </div>

      {/* Metrics (flexibly fits full width & responsive) */}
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

      {/* Main Split Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Projects Summary Panel */}
        {(isEditMode || isWidgetVisible("widget_client_projects_table")) && (
          <DashboardWidgetWrapper
            widgetId="widget_client_projects_table"
            category="tables"
            name="Recent Projects Table"
            isEditMode={isEditMode}
            isVisible={isWidgetVisible("widget_client_projects_table")}
            onMoveLeft={() => moveWidget("widget_client_projects_table", "left")}
            onMoveRight={() => moveWidget("widget_client_projects_table", "right")}
            onMoveUp={() => moveWidget("widget_client_projects_table", "up")}
            onMoveDown={() => moveWidget("widget_client_projects_table", "down")}
            onToggleVisibility={() => toggleWidgetVisibility("widget_client_projects_table")}
            onDropReorder={(src, tgt) => reorderWidgets("tables", src, tgt)}
            className="h-full"
          >
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 h-full">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <FolderKanban className="h-5 w-5 text-emerald-500" />
                  Recent Projects
                </h2>
              </div>
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background/50">
                {projects.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted">No projects found.</div>
                ) : (
                  projects.slice(0, 5).map((project) => (
                    <div
                      key={project.id}
                      className="flex items-center justify-between p-3.5 hover:bg-background/80 transition-colors text-xs sm:text-sm"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{project.name}</p>
                        <p className="text-[11px] text-muted">{project.code}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            project.status === "Active"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                              : project.status === "Completed"
                              ? "bg-sky-500/10 text-sky-500 border-sky-500/20"
                              : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                          }`}
                        >
                          {project.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </DashboardWidgetWrapper>
        )}

        {/* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
        {(isEditMode || isWidgetVisible("widget_client_coordinators_table")) && (
          <DashboardWidgetWrapper
            widgetId="widget_client_coordinators_table"
            category="tables"
            name="Your Coordinators Table"
            isEditMode={isEditMode}
            isVisible={isWidgetVisible("widget_client_coordinators_table")}
            onMoveLeft={() => moveWidget("widget_client_coordinators_table", "left")}
            onMoveRight={() => moveWidget("widget_client_coordinators_table", "right")}
            onMoveUp={() => moveWidget("widget_client_coordinators_table", "up")}
            onMoveDown={() => moveWidget("widget_client_coordinators_table", "down")}
            onToggleVisibility={() => toggleWidgetVisibility("widget_client_coordinators_table")}
            onDropReorder={(src, tgt) => reorderWidgets("tables", src, tgt)}
            className="h-full"
          >
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 h-full">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Users className="h-5 w-5 text-amber-500" />
                  Your Coordinators
                </h2>
              </div>
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background/50">
                {coordinators.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted font-medium">
                    No coordinators found. Add coordinators under the Coordinators tab.
                  </div>
                ) : (
                  coordinators.slice(0, 5).map((coordinator) => (
                    <div
                      key={coordinator.id}
                      className="flex items-center justify-between p-3.5 hover:bg-background/80 transition-colors text-xs sm:text-sm"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {coordinator.firstName} {coordinator.lastName}
                        </p>
                        <p className="text-[11px] text-muted">{coordinator.email}</p>
                      </div>
                      <span className="text-[11px] text-emerald-500 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 font-bold uppercase tracking-wider">
                        {getHighestRole(coordinator.role)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </DashboardWidgetWrapper>
        )}
        */}
      </div>
    </div>
  );
}
