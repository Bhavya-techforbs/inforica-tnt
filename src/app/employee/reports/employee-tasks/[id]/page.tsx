"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  ClipboardList,
  Clock,
  Flag,
  Calendar,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchTasksAction, fetchUsersAction, getCurrentUserAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import { getHighestRole } from "@/lib/roles";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Task } from "@/types";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";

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

const STATUSES = ["All", "Not Started", "In Progress", "On Hold", "Completed"];

const getTaskFlag = (task: Task) => {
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

export default function EmployeeTaskDetailsPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const employeeIdFromUrl = Number(params?.id);
  const initialStatusFilter = searchParams?.get("status") || "All";

  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStatusTab, setActiveStatusTab] = useState(initialStatusFilter);

  // Date Filters state
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "", direction: "asc" });
  const [activeFilterProjects, setActiveFilterProjects] = useState<Set<string> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterPriorities, setActiveFilterPriorities] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const projectFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const priorityFilterRef = useRef<HTMLButtonElement>(null);

  // Sync state with URL parameter if it changes
  useEffect(() => {
    const statusParam = searchParams?.get("status") || "All";
    setActiveStatusTab(statusParam);
  }, [searchParams]);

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
    Promise.all([fetchUsersAction(), fetchTasksAction()])
      .then(([u, t]) => {
        setUsers(u);
        setTasks(t as Task[]);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching detail data:", err);
        toast.error("Failed to load employee task details.");
        setIsLoading(false);
      });
  }, []);

  // Find employee details
  const employee = useMemo(() => {
    if (users.length === 0 || !employeeIdFromUrl) return null;
    return users.find((u) => u.id === employeeIdFromUrl);
  }, [users, employeeIdFromUrl]);

  // Compute all unique tasks assigned to this specific employee within the selected date range
  const employeeTasks = useMemo(() => {
    if (tasks.length === 0 || !employeeIdFromUrl) return [];
    
    const logs = tasks.filter((t) => {
      const isAssigned = t.assigneeIds.includes(employeeIdFromUrl);
      if (!isAssigned) return false;

      // Apply date filter if set
      if (startDate && endDate) {
        return t.date >= startDate && t.date <= endDate;
      }
      return true;
    });

    const groups: Record<string, Task> = {};
    logs.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        groups[key] = { ...t, workedHours: 0 };
      }
      groups[key].workedHours += (t.workedHours || 0);

      // Keep latest status, priority, and date
      if (t.date >= (groups[key].date || "")) {
        groups[key].status = t.status;
        groups[key].priority = t.priority;
        groups[key].date = t.date;
        if (t.dueDate) groups[key].dueDate = t.dueDate;
      }
    });

    return Object.values(groups);
  }, [tasks, employeeIdFromUrl, startDate, endDate]);

  // Filtered tasks by selected status tab
  const filteredTasks = useMemo(() => {
    if (activeStatusTab === "All") return employeeTasks;
    return employeeTasks.filter((t) => t.status === activeStatusTab);
  }, [employeeTasks, activeStatusTab]);

  const projectOptions = useMemo(() => {
    const names = new Set(employeeTasks.map((t) => t.projectName).filter(Boolean));
    return Array.from(names).map((name) => ({ id: name, name }));
  }, [employeeTasks]);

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

    if (activeFilterProjects) {
      items = items.filter((t) => activeFilterProjects.has(t.projectName));
    }
    if (activeFilterStatuses) {
      items = items.filter((t) => activeFilterStatuses.has(t.status));
    }
    if (activeFilterPriorities) {
      items = items.filter((t) => activeFilterPriorities.has(t.priority || "Medium"));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "name") {
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
        } else if (sortConfig.key === "projectName") {
          aVal = (a.projectName || "").toLowerCase();
          bVal = (b.projectName || "").toLowerCase();
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.status);
          const rankB = getTaskStatusRank(b.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.id - a.id;
        } else if (sortConfig.key === "priority") {
          aVal = (a.priority || "Medium").toLowerCase();
          bVal = (b.priority || "Medium").toLowerCase();
        } else if (sortConfig.key === "workedHours") {
          aVal = a.workedHours ?? 0;
          bVal = b.workedHours ?? 0;
        } else if (sortConfig.key === "date") {
          aVal = a.date || "";
          bVal = b.date || "";
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items = [...items].sort(compareTasksByDefault);
    }

    return items;
  }, [filteredTasks, activeFilterProjects, activeFilterStatuses, activeFilterPriorities, sortConfig]);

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

  // Status counts for tabs badge
  const countsByStatus = useMemo(() => {
    const counts: Record<string, number> = {
      All: employeeTasks.length,
      "Not Started": employeeTasks.filter((t) => t.status === "Not Started").length,
      "In Progress": employeeTasks.filter((t) => t.status === "In Progress").length,
      "On Hold": employeeTasks.filter((t) => t.status === "On Hold").length,
      Completed: employeeTasks.filter((t) => t.status === "Completed").length,
    };
    return counts;
  }, [employeeTasks]);

  const handleTabChange = (status: string) => {
    setActiveStatusTab(status);
    // Update query param
    const url = new URL(window.location.href);
    if (status === "All") {
      url.searchParams.delete("status");
    } else {
      url.searchParams.set("status", status);
    }
    router.push(url.pathname + url.search);
  };

  const showLoading = isLoading || loadingEmployee;

  if (showLoading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <p className="text-sm text-muted">Loading employee details...</p>
      </div>
    );
  }

  // Security enforcement: check if employee matches the logged-in user
  if (currentEmployeeId !== null && employeeIdFromUrl !== currentEmployeeId) {
    return (
      <div className="space-y-6">
        <Link
          href="/employee/reports/employee-tasks"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-rose-500 font-medium">Unauthorized: You can only view your own report details.</p>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="space-y-6">
        <Link
          href="/employee/reports/employee-tasks"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted font-medium">Employee not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and navigation */}
      <div className="flex flex-col gap-3">
        <Link
          href="/employee/reports/employee-tasks"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {employee.name}
              </h1>
              <p className="text-sm text-muted capitalize">
                Designation: {getHighestRole(employee.role)}
              </p>
            </div>
          </div>
          <div className="text-xs text-muted bg-card border border-border px-3 py-1.5 rounded-lg w-fit">
            Total Tasks: <strong className="text-foreground">{employeeTasks.length}</strong>
          </div>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-4.5 w-4.5 text-emerald-500" />
          <h2 className="text-sm font-semibold text-foreground">Filter tasks by Date Range</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-px">
        {STATUSES.map((status) => {
          const isActive = activeStatusTab === status;
          const count = countsByStatus[status] || 0;
          return (
            <button
              key={status}
              type="button"
              onClick={() => handleTabChange(status)}
              className={`pb-2.5 px-4 text-sm font-medium border-b-2 transition-all cursor-pointer flex items-center gap-1.5 -mb-px outline-none ${
                isActive
                  ? "border-emerald-500 text-emerald-500 font-semibold"
                  : "border-transparent text-muted hover:text-foreground"
              }`}
            >
              <span>{status}</span>
              <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isActive
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "bg-muted text-muted-foreground"
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tasks List Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <ClipboardList className="h-4.5 w-4.5 text-emerald-500" />
          Assigned Tasks list
        </h2>

        {filteredTasks.length > 0 ? (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs sm:text-sm">
                <thead className="bg-background/80 text-muted border-b border-border">
                  <tr>
                    <th className="w-10 px-4 py-3 font-medium"></th>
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
                      onClick={() => handleSort("projectName")}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          Project <SortIcon column="projectName" />
                        </div>
                        <button
                          ref={projectFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "project" ? null : "project");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterProjects !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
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
                        Hours <SortIcon column="workedHours" />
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
                  {displayedTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-background/40">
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
                      <td className="px-4 py-3 font-medium text-foreground">
                        <Link
                          href={`/employee/tasks/${task.id}`}
                          className="hover:text-emerald-500 hover:underline transition-all"
                        >
                          {task.name}
                        </Link>
                        {task.dueDate && (
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Due: {task.dueDate}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted text-xs">
                        {task.projectName}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            STATUS_BADGES[task.status] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}
                        >
                          {task.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            PRIORITY_BADGES[task.priority || "Medium"] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}
                        >
                          {task.priority || "Medium"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-semibold">
                        <div className="flex items-center justify-center gap-1 text-foreground">
                          <Clock className="h-3 w-3 text-muted" />
                          <span>{task.workedHours.toFixed(2)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-muted text-xs">
                        {task.date}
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
              <p className="text-sm font-semibold text-foreground">No tasks match filter</p>
              <p className="text-xs text-muted mt-1">No tasks matching this status/date filter.</p>
            </div>
          </div>
        )}
      </div>

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Project"
        options={projectOptions}
        activeSelection={activeFilterProjects}
        onApply={(sel) => setActiveFilterProjects(sel as Set<string> | null)}
        triggerRef={projectFilterRef}
        isOpen={openFilterColumn === "project"}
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
