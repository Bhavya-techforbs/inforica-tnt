"use client";

import { useEffect, useMemo, useState, FormEvent, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  type Task,
  fetchTasksAction,
  fetchUsersAction,
  type User as UserType,
  getCurrentUserAction,
  fetchProjectsAction,
  createTaskAction,
  type Project,
} from "@/app/actions";
import type { TaskStatus } from "@/types";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";
import ActionMenu from "@/components/ActionMenu";
import TaskModal from "@/components/TaskModal";
import TaskActivityLogModal from "@/components/TaskActivityLogModal";
import {
  MoreVertical,
  Eye,
  Pencil,
  X,
  Clock,
  User,
  History,
  CheckCircle2,
  CircleDot,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Trash2,
  Save,
  Flag,
} from "lucide-react";
import type { TaskStatus as TaskStatusType } from "@/types";
import { toast } from "react-hot-toast";

// Helper to get employees by ID from state
const getEmployeesById = (users: UserType[]) => Object.fromEntries(users.map((u) => [u.id, u]));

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

function formatHumanDate(iso: string) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return "";
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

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

type DateRange = {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
};

function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Monday–Sunday week
function getWeekRange(base: Date = new Date()): DateRange {
  const day = base.getDay();
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    start: toLocalISODate(monday),
    end: toLocalISODate(sunday),
  };
}



export default function EmployeeTasksPage() {
  const router = useRouter();
  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);

  const [dbTasks, setDbTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<UserType[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchUsersAction(),
      fetchTasksAction(),
      fetchProjectsAction(),
    ]).then(([u, t, p]) => {
      setUsers(u);
      setDbTasks(t);
      setProjects(p as Project[]);
      setIsLoading(false);
    });
  }, []);

  const employeesById = useMemo(() => getEmployeesById(users), [users]);

  const employeeProjects = useMemo(() => {
    if (currentEmployeeId == null) return [];
    return projects.filter(
      (p) =>
        p.teamMemberIds?.includes(currentEmployeeId) ||
        p.teamLeadId === currentEmployeeId ||
        p.managerId === currentEmployeeId ||
        p.coordinatorId === currentEmployeeId
    );
  }, [projects, currentEmployeeId]);

  const nextId = useMemo(() => {
    return dbTasks.length === 0 ? 1 : Math.max(...dbTasks.map((t) => t.id)) + 1;
  }, [dbTasks]);

  const handleSaveTask = async (task: Task) => {
    try {
      const { id, ...data } = task;
      const created = await createTaskAction(data);
      setDbTasks((prev) => [...prev, created]);
      setIsModalOpen(false);
      toast.success("Task created successfully");
    } catch (err: any) {
      console.error("Failed to save task:", err);
      toast.error(err.message || "Failed to save task. Please try again.");
    }
  };

  // date range for date filter control (default to all time)
  const [dateRange, setDateRange] = useState<DateRange>({ start: "", end: "" });
  const [selectedPriority, setSelectedPriority] = useState("all");

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [tempStart, setTempStart] = useState<string>("");
  const [tempEnd, setTempEnd] = useState<string>("");
  const dateRangeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dateRangeRef.current && !dateRangeRef.current.contains(event.target as Node)) {
        setIsDatePickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    async function loadSession() {
      try {
        const session = await getCurrentUserAction();
        if (session && session.role.split(",").includes("employee")) {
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

  // All tasks for this employee (unfiltered by week)
  const employeeInitialTasks = useMemo(
    () =>
      currentEmployeeId == null
        ? []
        : dbTasks.filter((t) => t.assigneeIds.includes(currentEmployeeId)),
    [currentEmployeeId, dbTasks]
  );

  // Filter by selected week range
  const filteredTasksByWeek = useMemo(() => {
    const { start, end } = dateRange;
    return employeeInitialTasks.filter((t) => {
      if (start && end) {
        if (t.date > end) return false;
        if (t.status === "Completed") {
          if (t.dueDate) {
            if (t.dueDate < start) return false;
          } else {
            if (t.date < start) return false;
          }
        }
      }
      if (selectedPriority !== "all" && (t.priority || "Medium") !== selectedPriority) return false;
      return true;
    });
  }, [employeeInitialTasks, dateRange, selectedPriority]);

  const [viewMode, setViewMode] = useState<"logs" | "summary">("summary");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "", direction: "asc" });
  const [openMenuId, setOpenMenuId] = useState<number | string | null>(null);
  const actionButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  const isInitialLoadRef = useRef(true);

  // Load saved filters on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("employee_tasks_filters");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.viewMode !== undefined) setViewMode(parsed.viewMode);
        if (parsed.dateRange !== undefined) setDateRange(parsed.dateRange);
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
        viewMode,
        dateRange,
        selectedPriority,
      };
      localStorage.setItem("employee_tasks_filters", JSON.stringify(filters));
    } catch (e) {
      console.error(e);
    }
  }, [viewMode, dateRange, selectedPriority]);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editedHours, setEditedHours] = useState<string>("0");
  const [editedDescription, setEditedDescription] = useState<string>("");

  const [editingGroup, setEditingGroup] = useState<{ projectId: number; name: string } | null>(null);
  const [editedName, setEditedName] = useState<string>("");
  const [editedStatus, setEditedStatus] = useState<TaskStatus>("Not Started");

  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false);
  const [activeLogTask, setActiveLogTask] = useState<Task | null>(null);

  // keep tasks in sync with filters and SORT them
  const sortedTasks = useMemo(() => {
    const items = [...filteredTasksByWeek];
    if (sortConfig.key) {
      items.sort((a, b) => {
        if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.status);
          const rankB = getTaskStatusRank(b.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.id - a.id;
        }
        const aVal = (a as any)[sortConfig.key];
        const bVal = (b as any)[sortConfig.key];
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items.sort(compareTasksByDefault);
    }
    return items;
  }, [filteredTasksByWeek, sortConfig]);

  const tasks = sortedTasks;

  const totalHours = useMemo(
    () => filteredTasksByWeek.reduce((sum, t) => sum + t.workedHours, 0),
    [filteredTasksByWeek]
  );

  const summarizedTasks = useMemo(() => {
    const totalHoursMap: Record<string, number> = {};
    dbTasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      totalHoursMap[key] = (totalHoursMap[key] || 0) + (t.workedHours || 0);
    });

    const groups: Record<string, { task: Task; totalHours: number }> = {};
    filteredTasksByWeek.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        groups[key] = { task: t, totalHours: totalHoursMap[key] || 0 };
      }
    });

    const items = Object.values(groups);
    if (sortConfig.key) {
      items.sort((a, b) => {
        let aVal: any, bVal: any;
        if (sortConfig.key === "workedHours") {
          aVal = a.totalHours;
          bVal = b.totalHours;
        } else if (sortConfig.key === "name") {
          aVal = a.task.name;
          bVal = b.task.name;
        } else if (sortConfig.key === "projectName") {
          aVal = a.task.projectName;
          bVal = b.task.projectName;
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.task.status);
          const rankB = getTaskStatusRank(b.task.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.task.id - a.task.id;
        } else if (sortConfig.key === "estimatedHours") {
          aVal = a.task.estimatedHours || 0;
          bVal = b.task.estimatedHours || 0;
        } else {
          return 0;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items.sort((a, b) => compareTasksByDefault(a.task, b.task));
    }
    return items;
  }, [filteredTasksByWeek, sortConfig]);

  const totalTasks = useMemo(
    () => (viewMode === "logs" ? filteredTasksByWeek.length : summarizedTasks.length),
    [viewMode, filteredTasksByWeek.length, summarizedTasks.length]
  );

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

  // Week shifted by +/- 1 week
  const shiftWeek = (direction: "prev" | "next") => {
    let startObj: Date;
    if (dateRange.start) {
      const [y, m, d] = dateRange.start.split("-").map(Number);
      startObj = new Date(y, m - 1, d + (direction === "prev" ? -7 : 7));
    } else {
      const today = new Date();
      startObj = new Date(today.getFullYear(), today.getMonth(), today.getDate() + (direction === "prev" ? -7 : 7));
    }
    setDateRange(getWeekRange(startObj));
  };

  const handlePrevWeek = () => shiftWeek("prev");
  const handleNextWeek = () => shiftWeek("next");



  const handleViewProject = (task: Task) => {
    router.push(`/employee/projects/${task.projectId}`);
  };



  const handleCloseEdit = () => {
    setIsEditOpen(false);
    setEditingTask(null);
    setEditedHours("0");
    setEditedDescription("");
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    const hours = Number(editedHours) || 0;
    const desc = editedDescription.trim() || undefined;

    try {
      const { updateTaskAction } = await import("@/app/actions");
      const updated = await updateTaskAction(editingTask.id, {
        workedHours: hours,
        workDescription: desc,
      });

      setDbTasks((prev) => prev.map((t) => (t.id === updated.id ? updated as Task : t)));
      toast.success("Task updated successfully");
      handleCloseEdit();
    } catch (err) {
      console.error("Failed to update task:", err);
      toast.error("Failed to update task. Please try again.");
    }
  };

  const formatAssignees = (assigneeIds: number[]) => {
    if (currentEmployeeId == null || !assigneeIds.includes(currentEmployeeId))
      return "-";
    const emp = employeesById[currentEmployeeId];
    return emp ? formatSingleName(emp.name) : "-";
  };

  const handleRemoveGroup = async (projectId: number, name: string) => {
    try {
      const { deleteTaskAction } = await import("@/app/actions");
      const tasksToRemove = employeeInitialTasks.filter(
        (t) => t.projectId === projectId && t.name === name
      );

      await Promise.all(tasksToRemove.map((t) => deleteTaskAction(t.id)));
      setDbTasks((prev) => prev.filter((t) => !tasksToRemove.some((rem) => rem.id === t.id)));
      toast.success("Task group removed successfully");
    } catch (err) {
      console.error("Failed to remove task group:", err);
      toast.error("Failed to remove task group. Please try again.");
    }
  };

  const handleSaveGroupEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;

    const tasksInGroup = employeeInitialTasks.filter(
      (t) => t.projectId === editingGroup.projectId && t.name === editingGroup.name
    );

    if (editedStatus === "Completed") {
      const totalWorkedHours = tasksInGroup.reduce((sum, t) => sum + (t.workedHours || 0), 0);
      const estHours = tasksInGroup[0]?.estimatedHours ?? 0;
      if (estHours > 0 && totalWorkedHours <= 0) {
        toast.error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
        return;
      }
    }

    try {
      const { updateTaskAction } = await import("@/app/actions");
      const primaryTask = tasksInGroup[0];

      if (primaryTask) {
        await updateTaskAction(primaryTask.id, {
          name: editedName,
          status: editedStatus,
        });
      }

      setDbTasks((prev) =>
        prev.map((t) => {
          if (t.projectId === editingGroup.projectId && t.name === editingGroup.name) {
            return {
              ...t,
              name: editedName,
              status: editedStatus,
            };
          }
          return t;
        })
      );
      toast.success("Task group updated successfully");
      setEditingGroup(null);
    } catch (err) {
      console.error("Failed to update task group:", err);
      toast.error("Failed to update task group. Please try again.");
    }
  };

  const renderStatus = (status: Task["status"]) => {
    if (status === "Completed") {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-500">
          <CheckCircle2 className="h-4 w-4" />
          {status}
        </span>
      );
    }
    if (status === "In Progress") {
      return (
        <span className="inline-flex items-center gap-1 text-sky-500">
          <CircleDot className="h-4 w-4" />
          {status}
        </span>
      );
    }
    if (status === "On Hold") {
      return (
        <span className="inline-flex items-center gap-1 text-amber-600">
          <CircleDot className="h-4 w-4" />
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-muted">
        <CircleDot className="h-4 w-4" />
        {status}
      </span>
    );
  };

  const renderPriority = (priority?: string) => {
    const p = priority || "Medium";
    if (p === "Critical") {
      return <span className="inline-flex items-center gap-1 text-rose-500 font-semibold">{p}</span>;
    }
    if (p === "High") {
      return <span className="inline-flex items-center gap-1 text-red-500 font-medium">{p}</span>;
    }
    if (p === "Medium") {
      return <span className="inline-flex items-center gap-1 text-amber-600">{p}</span>;
    }
    return <span className="inline-flex items-center gap-1 text-muted">{p}</span>;
  };

  if (loadingEmployee || isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading tasks...
      </main>
    );
  }

  if (currentEmployeeId === null) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        No employee selected. Please go back and log in as an employee.
      </main>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Clock className="h-5 w-5 text-emerald-500" />
            My Tasks
          </h1>
          <p className="text-sm text-muted flex items-center gap-1">
            <User className="h-4 w-4 text-muted" />
            Tasks assigned to you, from all projects.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* This week card with prev/next + calendar */}
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground">
            <button
              type="button"
              onClick={handlePrevWeek}
              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>

            <div className="flex items-center gap-2">
              <span>
                {dateRange.start && dateRange.end
                  ? `${formatHumanDate(dateRange.start)} – ${formatHumanDate(dateRange.end)}`
                  : "All Time"}
              </span>
              <div className="relative" ref={dateRangeRef}>
                <button
                  type="button"
                  onClick={() => {
                    setTempStart(dateRange.start);
                    setTempEnd(dateRange.end);
                    setIsDatePickerOpen(!isDatePickerOpen);
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted hover:text-foreground hover:bg-card cursor-pointer transition-colors"
                  title="Select date range"
                >
                  <Calendar className="h-3.5 w-3.5 text-muted" />
                </button>

                {isDatePickerOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-border bg-card p-4 shadow-xl flex flex-col gap-3">
                    <div className="text-xs font-semibold text-foreground">Select Date Range</div>
                    
                    <div className="flex flex-col gap-2 font-normal">
                      <div>
                        <label className="text-[10px] text-muted-foreground block mb-1">Start Date</label>
                        <input
                          type="date"
                          value={tempStart}
                          onChange={(e) => setTempStart(e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground block mb-1">End Date</label>
                        <input
                          type="date"
                          value={tempEnd}
                          onChange={(e) => setTempEnd(e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-1.5 my-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setTempStart("");
                          setTempEnd("");
                        }}
                        className={`col-span-2 px-2 py-1 rounded border text-center transition-colors font-medium ${
                          !tempStart && !tempEnd
                            ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-500 font-semibold"
                            : "bg-background hover:bg-background/80 border-border text-foreground"
                        }`}
                      >
                        All Time
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const { start, end } = getWeekRange(new Date());
                          setTempStart(start);
                          setTempEnd(end);
                        }}
                        className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground"
                      >
                        This Week
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const today = new Date();
                          const lastWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);
                          const { start, end } = getWeekRange(lastWeek);
                          setTempStart(start);
                          setTempEnd(end);
                        }}
                        className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground"
                      >
                        Last Week
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const today = new Date();
                          const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
                          const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
                          setTempStart(toLocalISODate(startOfMonth));
                          setTempEnd(toLocalISODate(endOfMonth));
                        }}
                        className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground"
                      >
                        This Month
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const today = new Date();
                          const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
                          const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
                          setTempStart(toLocalISODate(startOfLastMonth));
                          setTempEnd(toLocalISODate(endOfLastMonth));
                        }}
                        className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground"
                      >
                        Last Month
                      </button>
                    </div>
                    
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setIsDatePickerOpen(false)}
                        className="px-3 py-1.5 text-[11px] rounded-lg hover:bg-background border border-transparent transition-colors text-foreground"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateRange({ start: tempStart, end: tempEnd });
                          setIsDatePickerOpen(false);
                        }}
                        className="px-3 py-1.5 text-[11px] rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-400 transition-colors shadow-sm"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextWeek}
              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background"
            >
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {/* Add Task button */}
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={employeeProjects.length === 0}
            className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold shadow-sm ${
              employeeProjects.length > 0
                ? "bg-emerald-500 text-white shadow-emerald-500/40 hover:bg-emerald-400"
                : "bg-muted text-muted-foreground cursor-not-allowed"
            }`}
          >
            {employeeProjects.length > 0 ? "+ Add Task" : "No Projects Assigned"}
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Total hours (week)</p>
            <p className="text-lg font-semibold text-foreground">
              {totalHours.toFixed(2)}
            </p>
          </div>
          <Clock className="h-5 w-5 text-emerald-500" />
        </div>

        <div className="rounded-2xl border border-border bg-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Total tasks (week)</p>
            <p className="text-lg font-semibold text-foreground">
              {totalTasks}
            </p>
          </div>
          <CheckCircle2 className="h-5 w-5 text-sky-500" />
        </div>
      </div>

      {/* View Toggle */}
      {/* <div className="flex justify-start">
        <div className="inline-flex rounded-lg border border-border bg-card p-1 text-xs">
          <button
            onClick={() => setViewMode("logs")}
            className={`px-4 py-1.5 rounded-md font-medium transition-colors ${viewMode === "logs"
              ? "bg-emerald-500 text-white shadow-sm"
              : "text-muted hover:text-foreground"
              }`}
          >
            Task Logs
          </button>
          <button
            onClick={() => setViewMode("summary")}
            className={`px-4 py-1.5 rounded-md font-medium transition-colors ${viewMode === "summary"
              ? "bg-emerald-500 text-white shadow-sm"
              : "text-muted hover:text-foreground"
              }`}
          >
            Task Summary
          </button>
        </div>
      </div> */}

      {/* Table wrapper */}

      {/* Table wrapper */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                {viewMode === "logs" && (
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("date")}
                  >
                    <div className="flex items-center gap-1">
                      Date <SortIcon column="date" />
                    </div>
                  </th>
                )}
                <th className="w-10 px-4 py-3"></th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Task <SortIcon column="name" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectName")}
                >
                  <div className="flex items-center gap-1">
                    Project <SortIcon column="projectName" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("estimatedHours")}
                >
                  <div className="flex items-center gap-1">
                    Est. Hours <SortIcon column="estimatedHours" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("workedHours")}
                >
                  <div className="flex items-center gap-1">
                    {viewMode === "logs" ? "Worked Hours" : "Total Hours"}
                    <SortIcon column="workedHours" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-muted">Assigned To</th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-1">
                    Status <SortIcon column="status" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("priority")}
                >
                  <div className="flex items-center gap-1">
                    Priority <SortIcon column="priority" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {viewMode === "logs" ? (
                tasks.filter(t => t.workedHours > 0).map((task) => (
                  <tr key={task.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-foreground">
                      {formatHumanDate(task.date)}
                    </td>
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
                    <td className="px-4 py-3 text-foreground">
                      <div>
                        <Link href={`/employee/tasks/${task.id}`} className="font-medium text-task-title hover:underline">
                          {task.name}
                        </Link>
                        {task.dueDate && (
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Due: {task.dueDate}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{task.projectName}</td>
                    <td className="px-4 py-3 text-muted">
                      {task.estimatedHours !== undefined ? task.estimatedHours : "-"}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {task.workedHours.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatAssignees(task.assigneeIds)}
                    </td>
                    <td className="px-4 py-3">{renderStatus(task.status)}</td>
                    <td className="px-4 py-3">{renderPriority(task.priority)}</td>
                    <td className="px-4 py-3 text-right text-muted italic">
                      read-only
                    </td>
                  </tr>
                ))
              ) : (
                summarizedTasks.map(({ task, totalHours }) => {
                  const groupKey = `${task.projectId}-${task.name}`;
                  return (
                    <tr key={groupKey} className="hover:bg-background/60">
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
                      <td className="px-4 py-3 text-foreground">
                        <div>
                          <Link href={`/employee/tasks/${task.id}`} className="font-medium text-task-title hover:underline">
                            {task.name}
                          </Link>
                          {task.dueDate && (
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              Due: {task.dueDate}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">{task.projectName}</td>
                      <td className="px-4 py-3 text-muted">
                        {task.estimatedHours !== undefined ? task.estimatedHours : "-"}
                      </td>
                      <td className="px-4 py-3 text-foreground font-semibold text-emerald-500">
                        {totalHours.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatAssignees(task.assigneeIds)}
                      </td>
                      <td className="px-4 py-3">{renderStatus(task.status)}</td>
                      <td className="px-4 py-3">{renderPriority(task.priority)}</td>
                      <td
                        className="relative px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          ref={(el) => {
                            actionButtonRefs.current[groupKey] = el;
                          }}
                          onClick={() => setOpenMenuId(openMenuId === groupKey ? null : groupKey)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        <ActionMenu
                          isOpen={openMenuId === groupKey}
                          onClose={() => setOpenMenuId(null)}
                          triggerRef={{ current: actionButtonRefs.current[groupKey] ?? null }}
                        >
                          <button
                            onClick={() => {
                              setActiveLogTask(task);
                              setIsActivityLogOpen(true);
                              setOpenMenuId(null);
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-background/70"
                          >
                            <History className="h-4 w-4 text-muted" />
                            <span>Activity log</span>
                          </button>
                          <button
                            onClick={() => {
                              handleViewProject(task);
                              setOpenMenuId(null);
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-background/70"
                          >
                            <Eye className="h-4 w-4 text-muted" />
                            <span>View project</span>
                          </button>
                          <button
                            onClick={() => {
                              setEditingGroup({ projectId: task.projectId, name: task.name });
                              setEditedName(task.name);
                              setEditedStatus(task.status as TaskStatusType);
                              setOpenMenuId(null);
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-background/70"
                          >
                            <Pencil className="h-4 w-4 text-muted" />
                            <span>Edit task</span>
                          </button>
                          <button
                            onClick={() => {
                              if (confirm("Are you sure you want to remove this task and all its log entries for this week?")) {
                                handleRemoveGroup(task.projectId, task.name);
                              }
                              setOpenMenuId(null);
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-red-500/10 text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Remove task</span>
                          </button>
                        </ActionMenu>
                      </td>
                    </tr>
                  );
                })
              )}

              {(viewMode === "logs" ? tasks : summarizedTasks).length === 0 && (
                <tr>
                  <td
                    colSpan={viewMode === "logs" ? 8 : 7}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No tasks in this week range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit modal */}
      {isEditOpen && editingTask && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-card text-foreground shadow-2xl border border-border overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-500" />
                Edit worked hours
              </h2>
              <button
                onClick={handleCloseEdit}
                className="h-7 w-7 flex items-center justify-center rounded-full border border-border text-muted hover:bg-background"
              >
                <X className="h-3 w-3" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="px-5 py-4 space-y-4 text-sm"
            >
              <div>
                <p className="text-xs text-muted mb-1">Task</p>
                <p className="text-foreground">{editingTask.name}</p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3 text-muted" />
                  Worked hours
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={editedHours}
                  onChange={(e) => setEditedHours(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Description of work
                </label>
                <textarea
                  value={editedDescription}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (val.length > 250) {
                      toast.error("Max characters limit reached");
                      val = val.substring(0, 250);
                    }
                    setEditedDescription(val);
                  }}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 resize-y"
                  placeholder="Briefly describe what you did in this time."
                />
                <div className="flex justify-end text-[10px] text-muted-foreground">
                  {editedDescription.length} / 250 characters
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={handleCloseEdit}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground hover:bg-card"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Group modal */}
      {editingGroup && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-card text-foreground shadow-2xl border border-border overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-500" />
                Edit Task
              </h2>
              <button
                onClick={() => setEditingGroup(null)}
                className="h-7 w-7 flex items-center justify-center rounded-full border border-border text-muted hover:bg-background"
              >
                <X className="h-3 w-3" />
              </button>
            </div>

            <form
              onSubmit={handleSaveGroupEdit}
              className="px-5 py-4 space-y-4 text-sm"
            >
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted uppercase tracking-wider">Task Name</label>
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted uppercase tracking-wider">Status</label>
                <select
                  value={editedStatus}
                  onChange={(e) => setEditedStatus(e.target.value as TaskStatus)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  <option value="Not Started">Not Started</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="px-4 py-2 rounded-lg border border-border text-muted hover:bg-background transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-white font-medium hover:bg-emerald-400 transition-colors flex items-center gap-2"
                >
                  <Save className="h-4 w-4" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TaskModal */}
      <TaskModal
        open={isModalOpen}
        mode="add"
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        nextId={nextId}
        projectFilter={(p) => employeeProjects.some((ep) => ep.id === p.id)}
        defaultAssigneeIds={currentEmployeeId ? [currentEmployeeId] : []}
      />

      {/* TaskActivityLogModal */}
      {activeLogTask && (
        <TaskActivityLogModal
          isOpen={isActivityLogOpen}
          onClose={() => {
            setIsActivityLogOpen(false);
            setActiveLogTask(null);
          }}
          projectId={activeLogTask.projectId}
          projectName={activeLogTask.projectName}
          taskName={activeLogTask.name}
        />
      )}
    </div>
  );
}
