"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { 
  ArrowLeft, 
  Search, 
  FileDown, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  ClipboardList,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchProjectsAction, fetchTasksAction, fetchUsersAction, getCurrentUserAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Project, Task, User } from "@/types";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";

type TaskRowDetail = {
  id: number;
  name: string;
  status: string;
  priority: string;
  workedHours: number;
  estimatedHours: number;
  date: string;
  assigneesList: string;
  assigneeIds: number[];
};

const STATUS_BADGES: Record<string, string> = {
  "In Progress": "bg-blue-500/10 text-blue-500 border-blue-500/20",
  "Not Started": "bg-slate-500/10 text-slate-500 border-slate-500/20",
  "On Hold":     "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Completed:     "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
};

const PRIORITY_BADGES: Record<string, string> = {
  Critical: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  High:     "bg-red-500/10 text-red-500 border-red-500/20",
  Medium:   "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Low:      "bg-slate-500/10 text-slate-500 border-slate-500/20",
};

export default function ProjectTasksDetailPage() {
  const params = useParams();
  const projectId = Number(params?.id);

  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters state
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "", direction: "asc" });
  const [activeFilterAssignees, setActiveFilterAssignees] = useState<Set<string> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterPriorities, setActiveFilterPriorities] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const assigneeFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const priorityFilterRef = useRef<HTMLButtonElement>(null);

  // Initialize date range on client-side mount
  useEffect(() => {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const formatDateString = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    setStartDate(formatDateString(firstOfMonth));
    setEndDate(formatDateString(now));
  }, []);

  useEffect(() => {
    async function loadSession() {
      try {
        const session = await getCurrentUserAction();
        if (session) {
          setCurrentEmployeeId(session.id);
        }
      } catch (error) {
        console.error("Failed to load session:", error);
      } finally {
        setLoadingEmployee(false);
      }
    }
    loadSession();
  }, []);

  useEffect(() => {
    Promise.all([
      fetchProjectsAction(),
      fetchTasksAction(),
      fetchUsersAction()
    ])
      .then(([p, t, u]) => {
        setProjects(p as Project[]);
        setTasks(t as Task[]);
        setUsers(u);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error loading project detail report data:", err);
        toast.error("Failed to load details data.");
        setIsLoading(false);
      });
  }, []);

  // Find the selected project, verifying that the logged-in employee is assigned to it
  const project = useMemo(() => {
    if (projects.length === 0 || !projectId || currentEmployeeId === null) return null;
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return null;

    const isAssigned =
      (proj.teamMemberIds && proj.teamMemberIds.includes(currentEmployeeId)) ||
      proj.teamLeadId === currentEmployeeId ||
      proj.managerId === currentEmployeeId ||
      proj.coordinatorId === currentEmployeeId;

    return isAssigned ? proj : null;
  }, [projects, projectId, currentEmployeeId]);

  // Map users by ID
  const userMap = useMemo(() => {
    const map = new Map<number, User>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  // Get project all tasks assigned to the employee
  const projectTasks = useMemo(() => {
    if (tasks.length === 0 || !projectId || currentEmployeeId === null) return [];
    return tasks.filter((t) => t.projectId === projectId && t.assigneeIds.includes(currentEmployeeId));
  }, [tasks, projectId, currentEmployeeId]);

  // Filter tasks by date range and search term, grouped by unique task
  const filteredTasks = useMemo<TaskRowDetail[]>(() => {
    if (projectTasks.length === 0 || !startDate || !endDate) return [];

    const inRange = projectTasks.filter((t) => {
      const tDate = t.date;
      if (!tDate) return false;
      const dateMatches = tDate >= startDate && tDate <= endDate;
      const searchMatches = t.name.toLowerCase().includes(searchTerm.toLowerCase());
      return dateMatches && searchMatches;
    });

    const groups: Record<string, TaskRowDetail> = {};
    inRange.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        const names = t.assigneeIds
          .map((id) => userMap.get(id))
          .filter((u): u is User => !!u)
          .map((u) => u.name);

        groups[key] = {
          id: t.id,
          name: t.name,
          status: t.status,
          priority: t.priority || "Medium",
          workedHours: 0,
          estimatedHours: t.estimatedHours || 0,
          date: t.date,
          assigneesList: names.length > 0 ? names.join(", ") : "-",
          assigneeIds: t.assigneeIds || [],
        };
      }
      groups[key].workedHours += (t.workedHours || 0);
      if (t.date >= (groups[key].date || "")) {
        groups[key].status = t.status;
        groups[key].priority = t.priority || "Medium";
        groups[key].date = t.date;
      }
    });

    return Object.values(groups);
  }, [projectTasks, userMap, startDate, endDate, searchTerm]);

  const assigneeOptions = useMemo(() => {
    const names = new Set(filteredTasks.flatMap((t) => t.assigneeIds.map((id) => userMap.get(id)?.name).filter(Boolean)));
    return Array.from(names).map((name) => ({ id: name as string, name: name as string }));
  }, [filteredTasks, userMap]);

  const statusOptions = useMemo(() => [
    { id: "Not Started", name: "Not Started" },
    { id: "In Progress", name: "In Progress" },
    { id: "On Hold", name: "On Hold" },
    { id: "Completed", name: "Completed" },
  ], []);

  const priorityOptions = useMemo(() => [
    { id: "Critical", name: "Critical" },
    { id: "High", name: "High" },
    { id: "Medium", name: "Medium" },
    { id: "Low", name: "Low" },
  ], []);

  const displayedTasks = useMemo(() => {
    let items = filteredTasks;

    if (activeFilterAssignees) {
      items = items.filter((t) => {
        const taskAssignees = t.assigneeIds.map((id) => userMap.get(id)?.name).filter(Boolean);
        return taskAssignees.some((name) => activeFilterAssignees.has(name!));
      });
    }
    if (activeFilterStatuses) {
      items = items.filter((t) => activeFilterStatuses.has(t.status));
    }
    if (activeFilterPriorities) {
      items = items.filter((t) => activeFilterPriorities.has(t.priority));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "name") {
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
        } else if (sortConfig.key === "assigneesList") {
          aVal = a.assigneesList.toLowerCase();
          bVal = b.assigneesList.toLowerCase();
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.status);
          const rankB = getTaskStatusRank(b.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.id - a.id;
        } else if (sortConfig.key === "priority") {
          aVal = a.priority.toLowerCase();
          bVal = b.priority.toLowerCase();
        } else if (sortConfig.key === "workedHours") {
          aVal = a.workedHours;
          bVal = b.workedHours;
        } else if (sortConfig.key === "estimatedHours") {
          aVal = a.estimatedHours;
          bVal = b.estimatedHours;
        } else if (sortConfig.key === "date") {
          aVal = a.date;
          bVal = b.date;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items = [...items].sort(compareTasksByDefault);
    }

    return items;
  }, [filteredTasks, activeFilterAssignees, activeFilterStatuses, activeFilterPriorities, sortConfig, projectTasks, userMap]);

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) return null;
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="h-3 w-3" />
    ) : (
      <ChevronDown className="h-3 w-3" />
    );
  };

  // CSV Export of range-filtered project tasks
  const handleExportCSV = () => {
    if (!project) return;
    if (filteredTasks.length === 0) {
      toast.error("No task records to export in this date range.");
      return;
    }

    const headers = [
      "Task Name",
      "Assignees",
      "Status",
      "Priority",
      "Worked Hours",
      "Estimated Hours",
      "Start Date"
    ];

    const csvRows = [
      headers.join(","),
      ...filteredTasks.map((t) => [
        `"${t.name.replace(/"/g, '""')}"`,
        `"${t.assigneesList.replace(/"/g, '""')}"`,
        `"${t.status}"`,
        `"${t.priority}"`,
        `"${t.workedHours}"`,
        `"${t.estimatedHours}"`,
        `"${t.date}"`
      ].join(",")),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download", 
      `my_project_${project.code}_tasks_${startDate}_to_${endDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV file exported successfully!");
  };

  const showLoading = isLoading || loadingEmployee;

  if (showLoading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <p className="text-sm text-muted">Loading project details...</p>
      </div>
    );
  }

  // Security enforcement check: project must exist and employee must be assigned
  if (!project) {
    return (
      <div className="space-y-6">
        <Link
          href="/employee/reports/project-tasks"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-rose-500 font-medium">Project not found or you do not have permission to view it.</p>
        </div>
      </div>
    );
  }

  // Summary counts for displayed period
  const totalWorkedHoursInRange = filteredTasks.reduce((sum, t) => sum + t.workedHours, 0);
  const totalTasksAllTime = projectTasks.length;

  return (
    <div className="space-y-6">
      {/* Header and Back navigation */}
      <div className="flex flex-col gap-3">
        <Link
          href="/employee/reports/project-tasks"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Project: {project.name}
              </h1>
              <p className="text-sm text-muted">
                Your task logging list and details filterable by custom date range.
              </p>
            </div>
          </div>
          
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 cursor-pointer transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Project Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-muted block font-medium">Project Code</span>
          <span className="text-sm font-bold text-foreground uppercase tracking-wide">
            {project.code}
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-muted block font-medium">Client / Company</span>
          <span className="text-sm font-bold text-foreground">
            {project.clientName || "-"}
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-muted block font-medium">Project Status</span>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
              project.status === "Active"
                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                : project.status === "Completed"
                ? "bg-sky-500/10 text-sky-500 border-sky-500/30"
                : "bg-amber-500/10 text-amber-500 border-amber-500/30"
            }`}
          >
            {project.status}
          </span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-muted block font-medium">Your Summary (All-Time)</span>
          <span className="text-sm font-bold text-foreground">
            {totalTasksAllTime} tasks logged
          </span>
        </div>
      </div>

      {/* Date Range Selector & Search */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-4.5 w-4.5 text-emerald-500" />
          <h2 className="text-sm font-semibold text-foreground">Filter project tasks by Date Range & Search</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {/* Start Date */}
          <div className="space-y-1">
            <label className="text-[10px] text-muted uppercase font-bold tracking-wider">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
          {/* End Date */}
          <div className="space-y-1">
            <label className="text-[10px] text-muted uppercase font-bold tracking-wider">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
          {/* Search Task */}
          <div className="space-y-1">
            <label className="text-[10px] text-muted uppercase font-bold tracking-wider">Search Task Name</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="text"
                placeholder="Type task name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Project Tasks Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Showing <strong className="text-foreground">{filteredTasks.length}</strong> tasks in range
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-muted" />
            Your range worked hours: <strong className="text-foreground">{totalWorkedHoursInRange.toFixed(2)}h</strong>
          </span>
        </div>

        {filteredTasks.length > 0 ? (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs sm:text-sm">
                <thead className="bg-background/80 text-muted border-b border-border">
                  <tr>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("name")}
                    >
                      <div className="flex items-center gap-1">
                        Task Name <SortIcon column="name" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("assigneesList")}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          Assignees <SortIcon column="assigneesList" />
                        </div>
                        <button
                          ref={assigneeFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "assignee" ? null : "assignee");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterAssignees !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("status")}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <div className="flex items-center gap-1">
                          Status <SortIcon column="status" />
                        </div>
                        <button
                          ref={statusFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "status" ? null : "status");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterStatuses !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("priority")}
                    >
                      <div className="flex items-center justify-center gap-2">
                        <div className="flex items-center gap-1">
                          Priority <SortIcon column="priority" />
                        </div>
                        <button
                          ref={priorityFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "priority" ? null : "priority");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterPriorities !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("workedHours")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Worked Hours <SortIcon column="workedHours" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("estimatedHours")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Est. Hours <SortIcon column="estimatedHours" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("date")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Start Date <SortIcon column="date" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {displayedTasks.map((t) => (
                    <tr key={t.id} className="hover:bg-background/40">
                      <td className="px-4 py-3 text-foreground font-medium">
                        <Link
                          href={`/employee/tasks/${t.id}`}
                          className="hover:underline hover:text-emerald-500 font-semibold"
                        >
                          {t.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted text-xs break-all max-w-[150px] sm:max-w-[200px]">
                        {t.assigneesList}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            STATUS_BADGES[t.status] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            PRIORITY_BADGES[t.priority] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1 text-foreground">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          <span>{t.workedHours.toFixed(2)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1 text-muted">
                          <span>{t.estimatedHours.toFixed(2)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-muted text-xs">
                        {t.date}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-12 text-center flex flex-col items-center justify-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-border text-muted">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">No tasks matching date range</p>
              <p className="text-xs text-muted mt-1">No tasks logged in the selected range.</p>
            </div>
          </div>
        )}
      </div>

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Assignee"
        options={assigneeOptions}
        activeSelection={activeFilterAssignees}
        onApply={(sel) => setActiveFilterAssignees(sel as Set<string> | null)}
        triggerRef={assigneeFilterRef}
        isOpen={openFilterColumn === "assignee"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Status"
        options={statusOptions}
        activeSelection={activeFilterStatuses}
        onApply={(sel) => setActiveFilterStatuses(sel as Set<string> | null)}
        triggerRef={statusFilterRef}
        isOpen={openFilterColumn === "status"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Priority"
        options={priorityOptions}
        activeSelection={activeFilterPriorities}
        onApply={(sel) => setActiveFilterPriorities(sel as Set<string> | null)}
        triggerRef={priorityFilterRef}
        isOpen={openFilterColumn === "priority"}
        onClose={() => setOpenFilterColumn(null)}
      />
    </div>
  );
}
