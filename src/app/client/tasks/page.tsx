"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { useUser } from "@/components/UserProvider";
import { fetchClientTasksAction, fetchClientProjectsAction } from "@/app/actions";
import { ClipboardList, Search, Clock, DollarSign, User, Flag } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Task } from "@/types";
import { compareTasksByDefault } from "@/lib/task-utils";

const formatSingleName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

const formatAssigneesList = (names: string[]) => {
  if (names.length === 0) return "";
  const formattedFirst = formatSingleName(names[0]);
  if (names.length === 1) return formattedFirst;
  return `${formattedFirst} (+${names.length - 1})`;
};

const getTaskFlag = (task: any) => {
  if (task.status === "Completed" || !task.dueDate) return null;
  const parts = task.dueDate.split("-");
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dueUTC = Date.UTC(y, m, d);
  const today = new Date();
  const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const diffTime = dueUTC - todayUTC;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { color: "text-red-500 fill-red-500/20", title: "Overdue" };
  } else if (diffDays <= 3) {
    return { color: "text-amber-500 fill-amber-500/20", title: "Due in 3 days or less" };
  }
  return { color: "text-emerald-500 fill-emerald-500/20", title: "On Track" };
};

export default function ClientTasksPage() {
  const { user } = useUser();
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedPriority, setSelectedPriority] = useState("all");

  const isInitialLoadRef = useRef(true);

  // Load saved filters on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("client_tasks_filters");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.searchQuery !== undefined) setSearchQuery(parsed.searchQuery);
        if (parsed.selectedProjectId !== undefined) setSelectedProjectId(parsed.selectedProjectId);
        if (parsed.selectedStatus !== undefined) setSelectedStatus(parsed.selectedStatus);
        if (parsed.selectedPriority !== undefined) setSelectedPriority(parsed.selectedPriority);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => {
        isInitialLoadRef.current = false;
      }, 100);
    }
  }, []);

  // Save filters on change
  useEffect(() => {
    if (isInitialLoadRef.current) return;
    try {
      const filters = {
        searchQuery,
        selectedProjectId,
        selectedStatus,
        selectedPriority,
      };
      localStorage.setItem("client_tasks_filters", JSON.stringify(filters));
    } catch (e) {
      console.error(e);
    }
  }, [searchQuery, selectedProjectId, selectedStatus, selectedPriority]);

  useEffect(() => {
    if (user?.clientId) {
      setIsLoading(true);
      Promise.all([
        fetchClientTasksAction(user.clientId),
        fetchClientProjectsAction(user.clientId),
      ])
        .then(([tasksData, projectsData]) => {
          setTasks(tasksData);
          setProjects(projectsData);
        })
        .catch((err) => {
          console.error("Failed to load tasks and projects data:", err);
          toast.error("Failed to load task logs");
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [user]);

  // Group tasks by project and name to get unique tasks with total hours
  const summarizedTasks = useMemo(() => {
    const groups: Record<string, Task> = {};
    const hoursMap: Record<string, number> = {};

    tasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        groups[key] = { ...t };
        hoursMap[key] = 0;
      }
      hoursMap[key] += t.workedHours || 0;
    });

    return Object.keys(groups).map((key) => ({
      ...groups[key],
      workedHours: hoursMap[key],
    }));
  }, [tasks]);

  // Compute filtered tasks
  const filteredTasks = useMemo(() => {
    return summarizedTasks.filter((task) => {
      const matchesSearch =
        task.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesProject =
        selectedProjectId === "all" || task.projectId === Number(selectedProjectId);

      const matchesStatus =
        selectedStatus === "all" || task.status === selectedStatus;

      const matchesPriority =
        selectedPriority === "all" || (task.priority || "Medium") === selectedPriority;

      return matchesSearch && matchesProject && matchesStatus && matchesPriority;
    }).sort(compareTasksByDefault);
  }, [summarizedTasks, searchQuery, selectedProjectId, selectedStatus, selectedPriority]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Task Logs</h1>
        <p className="text-sm text-muted">
          Review tasks and logged progress across all your projects.
        </p>
      </div>

      {/* Toolbar / Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/40 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="text"
            placeholder="Search tasks by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Project Filter */}
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500"
          >
            <option value="all">All Statuses</option>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
          </select>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th className="w-10 px-4 py-3 font-medium"></th>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Assigned To</th>
                <th className="px-4 py-3 font-medium">Hours Logged</th>
                <th className="px-4 py-3 font-medium">Billing</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Dates</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">
                    Loading task logs...
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">
                    No tasks found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-center w-10">
                      {(() => {
                        const flag = getTaskFlag(task);
                        return flag ? (
                          <span title={flag.title} className="inline-flex">
                            <Flag className={`h-3.5 w-3.5 shrink-0 ${flag.color}`} />
                          </span>
                        ) : null;
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{task.name}</div>
                      {task.dueDate && (
                        <div className="text-[10px] text-muted-foreground mt-0.5 lg:hidden">
                          Due: {task.dueDate}
                        </div>
                      )}
                      {task.description && (
                        <p className="text-[11px] text-muted line-clamp-1 max-w-xs sm:max-w-sm mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {task.projectName || projects.find(p => p.id === task.projectId)?.name || (task as any).project?.name || "Unknown Project"}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {(() => {
                        const rawNames = (task as any).assigneeNames;
                        const nameList = rawNames ? rawNames.split(",").map((n: any) => n.trim()).filter(Boolean) : [];
                        const formatted = formatAssigneesList(nameList);
                        return formatted ? (
                          <span className="flex items-center gap-1">
                            <User className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="truncate max-w-[140px]" title={rawNames}>
                              {formatted}
                            </span>
                          </span>
                        ) : (
                          <span className="italic text-xs text-muted/60">Unassigned</span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-foreground font-semibold">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-sky-500" />
                        {task.workedHours || 0} hrs
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                          task.billingType === "billable"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                        }`}
                      >
                        <DollarSign className="h-3 w-3" />
                        {task.billingType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                          task.status === "Completed"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                            : task.status === "In Progress"
                            ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                            : task.status === "On Hold"
                            ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                            : "bg-muted text-muted border-border"
                        }`}
                      >
                        {task.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const p = task.priority || "Medium";
                        const cls = p === "Critical" ? "text-rose-500 font-semibold"
                          : p === "High" ? "text-red-500 font-medium"
                          : p === "Medium" ? "text-amber-600"
                          : "text-muted";
                        return <span className={`text-xs ${cls}`}>{p}</span>;
                      })()}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-muted text-xs">
                      <div className="flex flex-col">
                        <span>Started: {task.startDate}</span>
                        {task.dueDate && <span>Due: {task.dueDate}</span>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
