"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Task,
  TaskStatus,
  TaskBillingType,
} from "@/lib/tasks";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";
import { Project } from "@/lib/projects";
import { User } from "@/lib/users";
import {
  fetchTasksAction,
  fetchProjectsAction,
  fetchUsersAction,
  createTaskAction,
  updateTaskAction,
  deleteTaskAction,
  importTasksAction,
} from "@/app/actions";
import TaskModal from "@/components/TaskModal";
import ImportModal from "@/components/ImportModal";
import ActionMenu from "@/components/ActionMenu";
import TaskActivityLogModal from "@/components/TaskActivityLogModal";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  ChevronUp,
  ChevronDown,
  MoreVertical,
  Eye,
  Pencil,
  Trash2,
  FileDown,
  Filter,
  History,
  X,
  Flag,
} from "lucide-react";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import { SkeletonTableBody } from "@/components/Skeleton";

// Helper to get employees by ID from state
const getEmployeesById = (users: User[]) => Object.fromEntries(users.map((u) => [u.id, u]));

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
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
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

function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekRange(anchor: Date = new Date()) {
  const day = anchor.getDay();
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    start: toLocalISODate(monday),
    end: toLocalISODate(sunday),
  };
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (status === "Completed") {
    return (
      <span
        className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}
      >
        Completed
      </span>
    );
  }
  if (status === "In Progress") {
    return (
      <span
        className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}
      >
        In Progress
      </span>
    );
  }
  if (status === "On Hold") {
    return (
      <span
        className={`${base} bg-amber-500/10 text-amber-600 border-amber-500/40`}
      >
        On Hold
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-slate-500/10 text-slate-500 border-slate-500/40`}
    >
      Not Started
    </span>
  );
}

function PriorityBadge({ priority }: { priority?: string }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  const p = priority || "Medium";
  if (p === "Critical") {
    return <span className={`${base} bg-rose-500/10 text-rose-500 border-rose-500/40`}>Critical</span>;
  }
  if (p === "High") {
    return <span className={`${base} bg-red-500/10 text-red-500 border-red-500/40`}>High</span>;
  }
  if (p === "Medium") {
    return <span className={`${base} bg-amber-500/10 text-amber-600 border-amber-500/40`}>Medium</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-500 border-slate-500/40`}>Low</span>;
}

function BillingBadge({ billingType }: { billingType: TaskBillingType }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (billingType === "billable") {
    return (
      <span
        className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}
      >
        Billable
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-zinc-200 text-black border-zinc-300`}
    >
      Non‑billable
    </span>
  );
}

type StatusFilter = "All" | TaskStatus;

export default function AdminTasks() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchTasksAction(),
      fetchProjectsAction(),
      fetchUsersAction(),
    ]).then(([t, p, u]) => {
      setTasks(t);
      setProjects(p);
      setUsers(u);
      setIsLoading(false);
    });
  }, []);

  const hasProjects = projects.length > 0;
  const employeesById = useMemo(() => getEmployeesById(users), [users]);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false);
  const [activeLogTask, setActiveLogTask] = useState<Task | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const [viewMode, setViewMode] = useState<"logs" | "summary">("summary");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "", direction: "asc" });

  // --- Weekly date range state (header) ---
  // Initialize to current week [Mon..Sun]
  const { start: initialStart, end: initialEnd } = useMemo(() => getWeekRange(), []);

  const [startISO, setStartISO] = useState<string>("");
  const [endISO, setEndISO] = useState<string>("");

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

  const [activeFilterProjectIds, setActiveFilterProjectIds] = useState<Set<number> | null>(null);
  const [activeFilterAssigneeIds, setActiveFilterAssigneeIds] = useState<Set<number> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterBillingTypes, setActiveFilterBillingTypes] = useState<Set<string> | null>(null);
  const [activeFilterPriorities, setActiveFilterPriorities] = useState<Set<string> | null>(null);

  const hasActiveFilters =
    searchTerm !== "" ||
    startISO !== "" ||
    endISO !== "" ||
    activeFilterProjectIds !== null ||
    activeFilterAssigneeIds !== null ||
    activeFilterStatuses !== null ||
    activeFilterBillingTypes !== null ||
    activeFilterPriorities !== null;

  const isInitialLoadRef = useRef(true);

  // Load saved filters on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("admin_tasks_filters");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.searchTerm !== undefined) setSearchTerm(parsed.searchTerm);
        if (parsed.viewMode !== undefined) setViewMode(parsed.viewMode);
        if (parsed.startISO !== undefined) setStartISO(parsed.startISO);
        if (parsed.endISO !== undefined) setEndISO(parsed.endISO);
        if (parsed.activeFilterProjectIds !== undefined) {
          setActiveFilterProjectIds(parsed.activeFilterProjectIds ? new Set(parsed.activeFilterProjectIds) : null);
        }
        if (parsed.activeFilterAssigneeIds !== undefined) {
          setActiveFilterAssigneeIds(parsed.activeFilterAssigneeIds ? new Set(parsed.activeFilterAssigneeIds) : null);
        }
        if (parsed.activeFilterStatuses !== undefined) {
          setActiveFilterStatuses(parsed.activeFilterStatuses ? new Set(parsed.activeFilterStatuses) : null);
        }
        if (parsed.activeFilterBillingTypes !== undefined) {
          setActiveFilterBillingTypes(parsed.activeFilterBillingTypes ? new Set(parsed.activeFilterBillingTypes) : null);
        }
        if (parsed.activeFilterPriorities !== undefined) {
          setActiveFilterPriorities(parsed.activeFilterPriorities ? new Set(parsed.activeFilterPriorities) : null);
        }
        if (parsed.currentPage !== undefined) setCurrentPage(parsed.currentPage);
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
        searchTerm,
        viewMode,
        startISO,
        endISO,
        currentPage,
        activeFilterProjectIds: activeFilterProjectIds ? Array.from(activeFilterProjectIds) : null,
        activeFilterAssigneeIds: activeFilterAssigneeIds ? Array.from(activeFilterAssigneeIds) : null,
        activeFilterStatuses: activeFilterStatuses ? Array.from(activeFilterStatuses) : null,
        activeFilterBillingTypes: activeFilterBillingTypes ? Array.from(activeFilterBillingTypes) : null,
        activeFilterPriorities: activeFilterPriorities ? Array.from(activeFilterPriorities) : null,
      };
      localStorage.setItem("admin_tasks_filters", JSON.stringify(filters));
    } catch (e) {
      console.error(e);
    }
  }, [
    searchTerm,
    viewMode,
    startISO,
    endISO,
    currentPage,
    activeFilterProjectIds,
    activeFilterAssigneeIds,
    activeFilterStatuses,
    activeFilterBillingTypes,
    activeFilterPriorities,
  ]);

  // Reset page to 1 when filters change (ignoring the initial mount load)
  useEffect(() => {
    if (!isInitialLoadRef.current) {
      setCurrentPage(1);
    }
  }, [searchTerm, startISO, endISO, viewMode, activeFilterProjectIds, activeFilterAssigneeIds, activeFilterStatuses, activeFilterBillingTypes, activeFilterPriorities]);

  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const projectFilterRef = useRef<HTMLButtonElement>(null);
  const assigneeFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const billingFilterRef = useRef<HTMLButtonElement>(null);
  const priorityFilterRef = useRef<HTMLButtonElement>(null);

  const projectOptions = useMemo(() => {
    const matchingTasks = tasks.filter((task) => {
      if (startISO && endISO) {
        if (task.date > endISO) return false;
        if (task.status === "Completed") {
          if (task.dueDate) {
            if (task.dueDate < startISO) return false;
          } else {
            if (task.date < startISO) return false;
          }
        }
      }

      const term = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !term ||
        task.name.toLowerCase().includes(term) ||
        task.projectName.toLowerCase().includes(term) ||
        formatAssignees(task.assigneeIds).toLowerCase().includes(term) ||
        task.billingType.toLowerCase().includes(term) ||
        task.status.toLowerCase().includes(term);
      if (!matchesSearch) return false;

      const matchesAssignee =
        activeFilterAssigneeIds === null ||
        task.assigneeIds.some((id) => activeFilterAssigneeIds.has(id));
      if (!matchesAssignee) return false;

      const matchesStatus =
        activeFilterStatuses === null || activeFilterStatuses.has(task.status);
      if (!matchesStatus) return false;

      const matchesBillingType =
        activeFilterBillingTypes === null || activeFilterBillingTypes.has(task.billingType);
      if (!matchesBillingType) return false;

      return true;
    });

    const projectMap = new Map<number, string>();
    matchingTasks.forEach((t) => {
      projectMap.set(t.projectId, t.projectName);
    });

    return Array.from(projectMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    tasks,
    startISO,
    endISO,
    searchTerm,
    activeFilterAssigneeIds,
    activeFilterStatuses,
    activeFilterBillingTypes,
  ]);

  const assigneeOptions = useMemo(() => {
    const matchingTasks = tasks.filter((task) => {
      if (startISO && endISO) {
        if (task.date > endISO) return false;
        if (task.status === "Completed") {
          if (task.dueDate) {
            if (task.dueDate < startISO) return false;
          } else {
            if (task.date < startISO) return false;
          }
        }
      }

      const term = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !term ||
        task.name.toLowerCase().includes(term) ||
        task.projectName.toLowerCase().includes(term) ||
        formatAssignees(task.assigneeIds).toLowerCase().includes(term) ||
        task.billingType.toLowerCase().includes(term) ||
        task.status.toLowerCase().includes(term);
      if (!matchesSearch) return false;

      const matchesProject =
        activeFilterProjectIds === null || activeFilterProjectIds.has(task.projectId);
      if (!matchesProject) return false;

      const matchesStatus =
        activeFilterStatuses === null || activeFilterStatuses.has(task.status);
      if (!matchesStatus) return false;

      const matchesBillingType =
        activeFilterBillingTypes === null || activeFilterBillingTypes.has(task.billingType);
      if (!matchesBillingType) return false;

      return true;
    });

    const assigneeIdsInTasks = new Set<number>();
    matchingTasks.forEach((t) => {
      t.assigneeIds.forEach((id) => assigneeIdsInTasks.add(id));
    });

    return users
      .filter((user) => {
        if (!assigneeIdsInTasks.has(user.id)) return false;
        const roles = user.role ? user.role.split(",") : [];
        return roles.includes("employee") || roles.includes("teamLead");
      })
      .map((u) => ({ id: u.id, name: u.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    tasks,
    users,
    startISO,
    endISO,
    searchTerm,
    activeFilterProjectIds,
    activeFilterStatuses,
    activeFilterBillingTypes,
  ]);

  const statusOptions = useMemo(() => [
    { id: "Not Started", name: "Not Started" },
    { id: "In Progress", name: "In Progress" },
    { id: "Completed", name: "Completed" },
    { id: "On Hold", name: "On Hold" },
  ], []);

  const billingOptions = useMemo(() => [
    { id: "billable", name: "Billable" },
    { id: "non-billable", name: "Non-billable" },
  ], []);

  const priorityOptions = useMemo(() => [
    { id: "Critical", name: "Critical" },
    { id: "High", name: "High" },
    { id: "Medium", name: "Medium" },
    { id: "Low", name: "Low" },
  ], []);

  function formatAssignees(assigneeIds: number[]) {
    if (assigneeIds.length === 0) return "-";
    const names = assigneeIds
      .map((id) => employeesById[id]?.name)
      .filter(Boolean) as string[];
    return formatAssigneesList(names) || "-";
  }

  const compareStringsWithDashAtBottom = (aVal: string, bVal: string, direction: "asc" | "desc") => {
    if (aVal === "-" && bVal === "-") return 0;
    if (aVal === "-") return 1; // Always push "-" to the bottom
    if (bVal === "-") return -1; // Always push "-" to the bottom
    
    if (aVal < bVal) return direction === "asc" ? -1 : 1;
    if (aVal > bVal) return direction === "asc" ? 1 : -1;
    return 0;
  };

  // "Jan 12, 2026"
  const formatDateShortWithYear = (iso: string) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const goPrevWeek = () => {
    let baseDate: Date;
    if (startISO) {
      const [y, m, d] = startISO.split("-").map(Number);
      baseDate = new Date(y, m - 1, d - 7);
    } else {
      const today = new Date();
      baseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);
    }
    const { start, end } = getWeekRange(baseDate);
    setStartISO(start);
    setEndISO(end);
  };

  const goNextWeek = () => {
    let baseDate: Date;
    if (startISO) {
      const [y, m, d] = startISO.split("-").map(Number);
      baseDate = new Date(y, m - 1, d + 7);
    } else {
      const today = new Date();
      baseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
    }
    const { start, end } = getWeekRange(baseDate);
    setStartISO(start);
    setEndISO(end);
  };

  const setWeekFromAnchor = (anchor: Date) => {
    const { start, end } = getWeekRange(anchor);
    setStartISO(start);
    setEndISO(end);
  };

  const filteredTasks = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    let items = tasks.filter((task) => {
      let inRange = true;
      if (startISO && endISO) {
        if (task.date > endISO) {
          inRange = false;
        } else if (task.status === "Completed") {
          if (task.dueDate) {
            if (task.dueDate < startISO) inRange = false;
          } else {
            if (task.date < startISO) inRange = false;
          }
        }
      }

      const matchesSearch =
        !term ||
        task.name.toLowerCase().includes(term) ||
        task.projectName.toLowerCase().includes(term) ||
        formatAssignees(task.assigneeIds).toLowerCase().includes(term) ||
        task.billingType.toLowerCase().includes(term) ||
        task.status.toLowerCase().includes(term);

      const matchesProject =
        activeFilterProjectIds === null || activeFilterProjectIds.has(task.projectId);

      const matchesAssignee =
        activeFilterAssigneeIds === null ||
        task.assigneeIds.some((id) => activeFilterAssigneeIds.has(id));

      const matchesStatus =
        activeFilterStatuses === null || activeFilterStatuses.has(task.status);

      const matchesBillingType =
        activeFilterBillingTypes === null || activeFilterBillingTypes.has(task.billingType);

      const matchesPriority =
        activeFilterPriorities === null || activeFilterPriorities.has(task.priority || "Medium");

      return inRange && matchesSearch && matchesProject && matchesAssignee && matchesStatus && matchesBillingType && matchesPriority;
    });

    if (sortConfig.key) {
      items.sort((a, b) => {
        let aVal: any;
        let bVal: any;
        if (sortConfig.key === "assignees") {
          aVal = formatAssignees(a.assigneeIds);
          bVal = formatAssignees(b.assigneeIds);
          return compareStringsWithDashAtBottom(aVal, bVal, sortConfig.direction);
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.status);
          const rankB = getTaskStatusRank(b.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.id - a.id;
        } else {
          aVal = (a as any)[sortConfig.key];
          bVal = (b as any)[sortConfig.key];
        }
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items.sort(compareTasksByDefault);
    }
    return items;
  }, [
    tasks,
    searchTerm,
    startISO,
    endISO,
    sortConfig,
    activeFilterProjectIds,
    activeFilterAssigneeIds,
    activeFilterStatuses,
    activeFilterBillingTypes,
    activeFilterPriorities,
  ]);

  const summarizedTasks = useMemo(() => {
    const totalHoursMap: Record<string, number> = {};
    tasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      totalHoursMap[key] = (totalHoursMap[key] || 0) + (t.workedHours || 0);
    });

    const groups: Record<string, { task: Task; totalHours: number }> = {};
    filteredTasks.forEach((t) => {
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
        } else if (sortConfig.key === "billingType") {
          aVal = a.task.billingType;
          bVal = b.task.billingType;
        } else if (sortConfig.key === "estimatedHours") {
          aVal = a.task.estimatedHours || 0;
          bVal = b.task.estimatedHours || 0;
        } else if (sortConfig.key === "priority") {
          aVal = a.task.priority || "Medium";
          bVal = b.task.priority || "Medium";
        } else if (sortConfig.key === "date") {
          aVal = a.task.date;
          bVal = b.task.date;
        } else if (sortConfig.key === "assignees") {
          aVal = formatAssignees(a.task.assigneeIds);
          bVal = formatAssignees(b.task.assigneeIds);
          return compareStringsWithDashAtBottom(aVal, bVal, sortConfig.direction);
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
  }, [tasks, filteredTasks, sortConfig]);

  const activeTasksList = useMemo(() => {
    if (viewMode === "logs") {
      const logs = filteredTasks.filter(t => t.workedHours > 0);
      if (!sortConfig.key) {
        return [...logs].sort(compareTasksByDefault);
      }
      return logs;
    } else {
      return summarizedTasks;
    }
  }, [viewMode, filteredTasks, summarizedTasks, sortConfig.key]);

  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return activeTasksList.slice(start, start + pageSize);
  }, [activeTasksList, currentPage, pageSize]);

  const totalTasksCount = activeTasksList.length;
  const totalPages = Math.ceil(totalTasksCount / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + paginatedTasks.length;

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  };

  const handleAddTaskClick = () => {
    if (!hasProjects) return;
    setSelectedTask(null);
    setModalMode("add");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleEdit = (task: Task) => {
    setSelectedTask(task);
    setModalMode("edit");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleRemove = async (id: number) => {
    try {
      await deleteTaskAction(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setOpenMenuId(null);
      toast.success("Task deleted successfully");
    } catch (err: any) {
      console.error("Failed to delete task:", err);
      toast.error(err.message || "Failed to delete task. Please try again.");
    }
  };

  const handleRemoveGroup = async (projectId: number, name: string) => {
    try {
      const tasksToRemove = filteredTasks.filter(
        (t) => t.projectId === projectId && t.name === name
      );
      await Promise.all(tasksToRemove.map((t) => deleteTaskAction(t.id)));
      setTasks((prev) => prev.filter((t) => !tasksToRemove.some((rem) => rem.id === t.id)));
      setOpenMenuId(null);
      toast.success("Task group deleted successfully");
    } catch (err: any) {
      console.error("Failed to remove task group:", err);
      toast.error(err.message || "Failed to remove task group. Please try again.");
    }
  };

  const handleView = (task: Task) => {
    const project = projects.find((p) => p.id === task.projectId);
    if (project) {
      router.push(`/admin/projects/${project.id}`);
    }
    setOpenMenuId(null);
  };

  const handleSaveTask = async (task: Task) => {
    try {
      if (modalMode === "add") {
        const { id, ...data } = task;
        const created = await createTaskAction(data);
        setTasks((prev) => [created, ...prev]);
      } else {
        const { id, workedHours: _wh, ...data } = task;
        if (viewMode === "summary" && selectedTask) {
          // Update the primary task for this group (which automatically syncs siblings in DB and logs activity once)
          const primaryTask = tasks.find(
            (t) => t.projectId === selectedTask.projectId && t.name === selectedTask.name
          ) || selectedTask;

          await updateTaskAction(primaryTask.id, data);

          setTasks((prev) =>
            prev.map((t) => {
              if (t.projectId === selectedTask.projectId && t.name === selectedTask.name) {
                return {
                  ...t,
                  ...(data.name !== undefined && { name: data.name }),
                  ...(data.status !== undefined && { status: data.status }),
                  ...(data.priority !== undefined && { priority: data.priority as any }),
                  ...(data.billingType !== undefined && { billingType: data.billingType }),
                  ...(data.estimatedHours !== undefined && { estimatedHours: data.estimatedHours }),
                  ...(data.description !== undefined && { description: data.description }),
                  ...(data.assigneeIds !== undefined && { assigneeIds: data.assigneeIds }),
                  ...(data.attachmentFileNames !== undefined && { attachmentFileNames: data.attachmentFileNames }),
                  ...(data.dueDate !== undefined && { dueDate: data.dueDate }),
                  ...(data.date !== undefined && { date: data.date }),
                } as Task;
              }
              return t;
            })
          );
        } else {
          // Single update
          await updateTaskAction(id, data);
          setTasks((prev) => prev.map((t) => (t.id === id ? ({ ...t, ...data } as Task) : t)));
        }
      }
      setIsModalOpen(false);
      toast.success(modalMode === "add" ? "Task created successfully" : "Task updated successfully");
    } catch (err: any) {
      console.error("Failed to save task:", err);
      toast.error(err.message || "Failed to save task. Please try again.");
    }
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setStartISO("");
    setEndISO("");
    setActiveFilterProjectIds(null);
    setActiveFilterAssigneeIds(null);
    setActiveFilterStatuses(null);
    setActiveFilterBillingTypes(null);
    setActiveFilterPriorities(null);
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    if (filteredTasks.length === 0) {
      toast.error("No data to export for current filters.");
      return;
    }

    const exportRows = filteredTasks.map((t) => ({
      Date: t.date,
      Task: t.name,
      Project: t.projectName,
      WorkedHours: t.workedHours.toFixed(2),
      Assignees: formatAssignees(t.assigneeIds),
      Billing: t.billingType,
      Status: t.status,
      Description: t.description || "",
    }));

    const header = Object.keys(exportRows[0]);
    const csv = [
      header,
      ...exportRows.map((row) => header.map((key) => (row as any)[key])),
    ]
      .map((r) =>
        r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tasks_${startISO}_to_${endISO}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const nextId =
    tasks.length === 0 ? 1 : Math.max(...tasks.map((t) => t.id)) + 1;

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

  return (
    <div className="space-y-4">
      {/* Header with date range + Add button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          {/* <p className="text-sm text-muted">
            Tasks grouped by project, with worked hours for timesheet and
            billing.
          </p> */}
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* Date range pill (before Add Task) */}
          <div className="flex flex-wrap items-center justify-end">
            <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground">
              <button
                type="button"
                onClick={goPrevWeek}
                className="p-1.5 rounded-lg hover:bg-background/80 transition-colors"
                title="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2">
                <span>
                  {startISO && endISO
                    ? `${formatDateShortWithYear(startISO)} – ${formatDateShortWithYear(endISO)}`
                    : "All Time"}
                </span>
                <div className="relative" ref={dateRangeRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setTempStart(startISO);
                      setTempEnd(endISO);
                      setIsDatePickerOpen(!isDatePickerOpen);
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted hover:text-foreground hover:bg-card cursor-pointer transition-colors"
                    title="Select date range"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                  </button>

                  {isDatePickerOpen && (
                    <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-border bg-card p-4 shadow-xl flex flex-col gap-3">
                      <div className="text-xs font-semibold text-foreground">Select Date Range</div>
                      
                      <div className="flex flex-col gap-2">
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
                            setStartISO(tempStart);
                            setEndISO(tempEnd);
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
                onClick={goNextWeek}
                className="p-1.5 rounded-lg hover:bg-background/80 transition-colors"
                title="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Import button */}
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-sm hover:bg-muted/10 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Import
          </button>

          {/* Add Task button */}
          <button
            onClick={handleAddTaskClick}
            disabled={!hasProjects}
            className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold shadow-sm ${hasProjects
              ? "bg-emerald-500 text-white shadow-emerald-500/40 hover:bg-emerald-400"
              : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
          >
            {hasProjects ? "+ Add Task" : "Add a project first"}
          </button>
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

      {/* Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {/* Toolbar (count + search + export) */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-medium text-foreground">
              {viewMode === "logs" ? filteredTasks.filter(t => t.workedHours > 0).length : summarizedTasks.length}
            </span>
            <span>tasks</span>
            {hasActiveFilters && (
              <span className="text-[11px] text-muted">
                (filtered from {tasks.length})
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              placeholder="Search tasks, projects, status..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />

            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-500/20 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            )}

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-1.5 text-xs font-medium text-foreground hover:bg-card transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Table */}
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
                      className={`p-1 rounded hover:bg-background/80 transition-colors ${
                        activeFilterProjectIds !== null ? "text-emerald-500" : "text-muted-foreground/50 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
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
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("assignees")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Assigned To <SortIcon column="assignees" />
                    </div>
                    <button
                      ref={assigneeFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "assignee" ? null : "assignee");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors ${
                        activeFilterAssigneeIds !== null ? "text-emerald-500" : "text-muted-foreground/50 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Status <SortIcon column="status" />
                    </div>
                    <button
                      ref={statusFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "status" ? null : "status");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors ${
                        activeFilterStatuses !== null ? "text-emerald-500" : "text-muted-foreground/50 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("priority")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Priority <SortIcon column="priority" />
                    </div>
                    <button
                      ref={priorityFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "priority" ? null : "priority");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors ${
                        activeFilterPriorities !== null ? "text-emerald-500" : "text-muted-foreground/50 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <SkeletonTableBody cols={viewMode === "logs" ? 11 : 10} />
              ) : viewMode === "logs" ? (
                paginatedTasks.length > 0 ? (
                  (paginatedTasks as Task[]).map((task) => (
                    <tr key={task.id} className="hover:bg-background/60">
                      <td className="px-4 py-3 text-muted">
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
                          <Link href={`/admin/tasks/${task.id}`} className="font-medium text-task-title hover:underline">
                            {task.name}
                          </Link>
                          {task.dueDate && (
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              Due: {task.dueDate}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {task.projectName}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {task.estimatedHours !== undefined ? task.estimatedHours : "-"}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {task.workedHours.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatAssignees(task.assigneeIds)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={task.status} />
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-4 py-3 text-right text-muted italic">
                        read-only
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={viewMode === "logs" ? 11 : 10}
                      className="px-4 py-8 text-center text-sm text-muted"
                    >
                      No matching tasks.
                    </td>
                  </tr>
                )
              ) : paginatedTasks.length > 0 ? (
                (paginatedTasks as { task: Task; totalHours: number }[]).map(({ task, totalHours }) => (
                  <tr key={`${task.projectId}-${task.name}`} className="hover:bg-background/60">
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
                        <Link href={`/admin/tasks/${task.id}`} className="font-medium text-task-title hover:underline">
                          {task.name}
                        </Link>
                        {task.dueDate && (
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            Due: {task.dueDate}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {task.projectName}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {task.estimatedHours !== undefined ? task.estimatedHours : "-"}
                    </td>
                    <td className="px-4 py-3 text-foreground font-semibold text-emerald-500">
                      {totalHours.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatAssignees(task.assigneeIds)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td
                      className="relative px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        ref={(el) => {
                          actionButtonRefs.current[`${task.projectId}-${task.name}`] = el;
                        }}
                        onClick={() => setOpenMenuId(openMenuId === (`${task.projectId}-${task.name}` as any) ? null : (`${task.projectId}-${task.name}` as any))}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      <ActionMenu
                        isOpen={openMenuId === (`${task.projectId}-${task.name}` as any)}
                        onClose={() => setOpenMenuId(null)}
                        triggerRef={{ current: actionButtonRefs.current[`${task.projectId}-${task.name}`] ?? null }}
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
                          onClick={() => handleView(task)}
                          className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          <Eye className="h-4 w-4 text-muted" />
                          <span>View project</span>
                        </button>
                        <button
                          onClick={() => handleEdit(task)}
                          className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          <Pencil className="h-4 w-4 text-muted" />
                          <span>Edit task</span>
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Are you sure you want to remove this task and all its entries for this week?")) {
                              handleRemoveGroup(task.projectId, task.name);
                            }
                          }}
                          className="flex items-center gap-2 w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Remove task</span>
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No matching tasks for summary.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-6 bg-card">
            <div className="flex flex-1 justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="relative ml-3 inline-flex items-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted">
                  Showing <span className="font-medium">{startIndex + 1}</span> to{" "}
                  <span className="font-medium">{Math.min(endIndex, totalTasksCount)}</span> of{" "}
                  <span className="font-medium">{totalTasksCount}</span> results
                </p>
              </div>
              <div>
                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center rounded-l-md px-2 py-2 text-muted border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Previous</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {Array.from({ length: totalPages }).map((_, idx) => {
                    const pNum = idx + 1;
                    const isCurrent = pNum === currentPage;
                    return (
                      <button
                        key={pNum}
                        onClick={() => setCurrentPage(pNum)}
                        className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold border ${
                          isCurrent
                            ? "z-10 bg-emerald-500 text-white border-emerald-500"
                            : "text-foreground border-border bg-background hover:bg-muted"
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center rounded-r-md px-2 py-2 text-muted border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Task Modal */}
      <TaskModal
        open={isModalOpen}
        mode={modalMode}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        nextId={nextId}
        task={selectedTask ?? undefined}
      />

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Project"
        options={projectOptions}
        activeSelection={activeFilterProjectIds}
        onApply={(sel) => setActiveFilterProjectIds(sel as Set<number> | null)}
        triggerRef={projectFilterRef}
        isOpen={openFilterColumn === "project"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Assignee"
        options={assigneeOptions}
        activeSelection={activeFilterAssigneeIds}
        onApply={(sel) => setActiveFilterAssigneeIds(sel as Set<number> | null)}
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
        title="Filter by Billing"
        options={billingOptions}
        activeSelection={activeFilterBillingTypes}
        onApply={(sel) => setActiveFilterBillingTypes(sel as Set<string> | null)}
        triggerRef={billingFilterRef}
        isOpen={openFilterColumn === "billing"}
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

      {/* Reusable Import Modal */}
      <ImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Tasks"
        entityName="Tasks"
        description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive tasks reports directly."
        expectedColumns={[
          "Project Name",
          "Task Name",
          "Start Date",
          "Task Status",
          "Task Estimated Hours",
          "Actual Hours",
          "Task Description",
          "Client Name",
          "Priority",
          "Deadline",
          "Is Billable"
        ]}
        sampleTemplateData={[
          {
            "Project Name": "BlueWave Website",
            "Task Name": "Create Responsive Homepage Layout",
            "Start Date": "06/10/2026",
            "Task Status": "Started",
            "Completed (%)": 100,
            "Task Estimated Hours": 16.0,
            "Actual Hours": 24.0,
            "Task Description": "Design and develop homepage.",
            "Client Name": "BlueWave Technologies",
            "Priority": "High",
            "Deadline": "23/11/2026",
            "Is Billable": "Yes"
          }
        ]}
        onImport={importTasksAction}
        onSuccess={() => {
          fetchTasksAction().then((data) => setTasks(data));
        }}
      />
    </div>
  );
}
