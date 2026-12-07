"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useUser } from "@/components/UserProvider";
import { fetchProjectsAction, fetchTasksAction, fetchUsersAction, createTaskAction, updateTaskAction, deleteTaskAction } from "@/app/actions";
import type { Project, Task, User } from "@/types";
import { compareTasksByDefault } from "@/lib/task-utils";
import { ClipboardList, Search, Clock, DollarSign, User as UserIcon, Plus, Edit, Trash2, Flag, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { toast } from "react-hot-toast";
import TaskModal from "@/components/TaskModal";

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

export default function CoordinatorTasksPage() {
  const { user } = useUser();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedPriority, setSelectedPriority] = useState("all");

  // --- Date range state (default to all time) ---
  const { start: initialStart, end: initialEnd } = useMemo(() => getWeekRange(), []);
  const [startISO, setStartISO] = useState<string>("");
  const [endISO, setEndISO] = useState<string>("");

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [tempStart, setTempStart] = useState<string>("");
  const [tempEnd, setTempEnd] = useState<string>("");
  const dateRangeRef = useRef<HTMLDivElement>(null);

  // Click outside to close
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

  const isInitialLoadRef = useRef(true);

  // Load saved filters on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("coordinator_tasks_filters");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.searchQuery !== undefined) setSearchQuery(parsed.searchQuery);
        if (parsed.selectedProjectId !== undefined) setSelectedProjectId(parsed.selectedProjectId);
        if (parsed.selectedStatus !== undefined) setSelectedStatus(parsed.selectedStatus);
        if (parsed.selectedPriority !== undefined) setSelectedPriority(parsed.selectedPriority);
        if (parsed.startISO !== undefined) setStartISO(parsed.startISO);
        if (parsed.endISO !== undefined) setEndISO(parsed.endISO);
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
        startISO,
        endISO,
      };
      localStorage.setItem("coordinator_tasks_filters", JSON.stringify(filters));
    } catch (e) {
      console.error(e);
    }
  }, [searchQuery, selectedProjectId, selectedStatus, selectedPriority, startISO, endISO]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const [projectsData, tasksData, usersData] = await Promise.all([
        fetchProjectsAction(),
        fetchTasksAction(),
        fetchUsersAction(),
      ]);
      setProjects(projectsData);
      setTasks(tasksData);
      setUsers(usersData);
    } catch (err) {
      console.error("Failed to load coordinator tasks data:", err);
      toast.error("Failed to load task logs");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchAllData();
    }
  }, [user]);

  // Filter projects by coordinatorId === user.id
  const coordinatedProjects = useMemo(() => {
    if (!user) return [];
    return projects.filter((p) => p.coordinatorId === user.id);
  }, [projects, user]);

  const coordinatedProjectIds = useMemo(() => {
    return new Set(coordinatedProjects.map((p) => p.id));
  }, [coordinatedProjects]);

  const projectsById = useMemo(() => {
    return coordinatedProjects.reduce((acc, p) => {
      acc[p.id] = p;
      return acc;
    }, {} as Record<number, Project>);
  }, [coordinatedProjects]);

  const usersById = useMemo(() => {
    return users.reduce((acc, u) => {
      acc[u.id] = u;
      return acc;
    }, {} as Record<number, User>);
  }, [users]);

  // Filter tasks to only those belonging to coordinated projects and summarize by unique task
  const coordinatedTasks = useMemo(() => {
    return tasks.filter((t) => coordinatedProjectIds.has(t.projectId));
  }, [tasks, coordinatedProjectIds]);

  const summarizedCoordinatedTasks = useMemo(() => {
    const groups: Record<string, Task> = {};
    const hoursMap: Record<string, number> = {};

    coordinatedTasks.forEach((t) => {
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
  }, [coordinatedTasks]);

  // Filter based on UI search/filters
  const filteredTasks = useMemo(() => {
    return summarizedCoordinatedTasks.filter((task) => {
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
        task.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesProject =
        selectedProjectId === "all" || task.projectId === Number(selectedProjectId);

      const matchesStatus =
        selectedStatus === "all" || task.status === selectedStatus;

      const matchesPriority =
        selectedPriority === "all" || (task.priority || "Medium") === selectedPriority;

      return inRange && matchesSearch && matchesProject && matchesStatus && matchesPriority;
    }).sort(compareTasksByDefault);
  }, [summarizedCoordinatedTasks, searchQuery, selectedProjectId, selectedStatus, selectedPriority, startISO, endISO]);

  const nextId = useMemo(() => {
    return tasks.length === 0 ? 1 : Math.max(...tasks.map((t) => t.id)) + 1;
  }, [tasks]);

  const handleOpenAdd = () => {
    setSelectedTask(null);
    setModalMode("add");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setSelectedTask(task);
    setModalMode("edit");
    setIsModalOpen(true);
  };

  const handleSaveTask = async (taskData: Task) => {
    try {
      if (modalMode === "add") {
        const { id, ...data } = taskData;
        const created = await createTaskAction(data);
        setTasks((prev) => [created, ...prev]);
        toast.success("Task created successfully");
      } else {
        const { id, workedHours: _wh, ...data } = taskData;
        await updateTaskAction(id, data);
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id === id) {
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
        toast.success("Task updated successfully");
      }
      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Failed to save task:", err);
      toast.error(err.message || "Failed to save task");
    }
  };

  const handleRemove = async (task: Task) => {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
      const tasksToRemove = tasks.filter(
        (t) => t.projectId === task.projectId && t.name === task.name
      );
      await Promise.all(tasksToRemove.map((t) => deleteTaskAction(t.id)));
      setTasks((prev) => prev.filter((t) => !(t.projectId === task.projectId && t.name === task.name)));
      toast.success("Task deleted successfully");
    } catch (err: any) {
      console.error("Failed to delete task:", err);
      toast.error(err.message || "Failed to delete task");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Coordinated Tasks</h1>
          <p className="text-sm text-muted">
            Review and manage tasks and logged progress across all your coordinated projects.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* Date range pill */}
          <div className="flex flex-wrap items-center justify-end">
            <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground">
              <button
                type="button"
                onClick={goPrevWeek}
                className="p-1.5 rounded-lg hover:bg-background/80 transition-colors text-foreground"
                title="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2">
                <span>
                  {startISO && endISO
                    ? `${new Date(startISO).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} – ${new Date(endISO).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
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
                      <div className="text-xs font-semibold text-foreground text-left">Select Date Range</div>
                      
                      <div className="flex flex-col gap-2 font-normal text-left">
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
                className="p-1.5 rounded-lg hover:bg-background/80 transition-colors text-foreground"
                title="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" /> Add Task
          </button>
        </div>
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
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Projects</option>
            {coordinatedProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground outline-none focus:border-emerald-500 cursor-pointer"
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
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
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
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card/30">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted">
                    Loading task logs...
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted">
                    No tasks found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const project = projectsById[task.projectId];
                  const assigneeNames = task.assigneeIds
                    .map((id) => usersById[id]?.name)
                    .filter(Boolean) as string[];
                  const assignees = formatAssigneesList(assigneeNames);

                  return (
                    <tr key={task.id} className="hover:bg-background/40 transition-colors">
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
                        <Link href={`/coordinator/tasks/${task.id}`} className="font-semibold text-task-title hover:underline">
                          {task.name}
                        </Link>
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
                        {project?.name || "Unknown Project"}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {assignees ? (
                          <span className="flex items-center gap-1">
                            <UserIcon className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="truncate max-w-[140px]" title={assignees}>
                              {assignees}
                            </span>
                          </span>
                        ) : (
                          <span className="italic text-xs text-muted/60">Unassigned</span>
                        )}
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
                          {task.billingType || "non-billable"}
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
                          <span>Date: {task.date}</span>
                          {task.dueDate && <span>Due: {task.dueDate}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(task)}
                            className="p-1 rounded border border-border bg-background text-muted hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                            title="Edit Task"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemove(task)}
                            className="p-1 rounded border border-border bg-background text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            title="Delete Task"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Modal */}
      {isModalOpen && (
        <TaskModal
          open={isModalOpen}
          mode={modalMode}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveTask}
          nextId={nextId}
          task={selectedTask}
          projectFilter={(p) => p.coordinatorId === user?.id}
        />
      )}
    </div>
  );
}
