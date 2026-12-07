"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Task, TaskStatus, TaskBillingType } from "@/lib/tasks";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";
import { Project } from "@/lib/projects";
import { User } from "@/lib/users";
import {
  fetchTasksAction,
  fetchProjectsAction,
  fetchUsersAction,
  updateTaskAction,
  deleteTaskAction,
  createTaskAction,
} from "@/app/actions";
import TaskModal from "@/components/TaskModal";
import TaskActivityLogModal from "@/components/TaskActivityLogModal";
import { FileDown, ArrowLeft, Eye, Pencil, Trash2, History, MoreVertical, Flag, ChevronUp, ChevronDown, Filter } from "lucide-react";
import { SkeletonTableBody } from "@/components/Skeleton";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";

// ── maps ─────────────────────────────────────────────────────────────────────
const PRIORITY_LABELS: Record<string, string> = {
  critical: "Critical",
  high:     "High",
  medium:   "Medium",
  low:      "Low",
};

const PRIORITY_HEADER_BADGE: Record<string, string> = {
  Critical: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  High:     "bg-red-500/10 text-red-500 border-red-500/20",
  Medium:   "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Low:      "bg-slate-500/10 text-slate-500 border-slate-500/20",
};

const STATUS_BADGE_CLS: Record<string, string> = {
  "In Progress": "bg-blue-500/10 text-blue-500 border-blue-500/20",
  "Not Started": "bg-slate-500/10 text-slate-500 border-slate-500/20",
  "On Hold":     "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Completed:     "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
};

// ── helpers ───────────────────────────────────────────────────────────────────
const formatSingleName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};
const formatAssigneesList = (names: string[]) => {
  if (names.length === 0) return "—";
  const first = formatSingleName(names[0]);
  return names.length === 1 ? first : `${first} (+${names.length - 1})`;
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

function exportCSV(
  tasks: Task[],
  usersById: Record<number, User>,
  projectsById: Record<number, Project>,
  slug: string
) {
  const header = ["Task", "Project", "Assigned To", "Status", "Due Date", "Hours Logged"];
  const rows = tasks.map((t) => [
    t.name,
    projectsById[t.projectId]?.name ?? "Unknown",
    t.assigneeIds.map((id) => usersById[id]?.name ?? "").filter(Boolean).join("; "),
    t.status,
    t.dueDate ?? "",
    String(t.workedHours ?? 0),
  ]);
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
    download: `tasks-priority-${slug}.csv`,
  });
  a.click();
}

// ── page ──────────────────────────────────────────────────────────────────────
export default function TasksByPriorityPage() {
  const params   = useParams();
  const router   = useRouter();
  const slug     = (params?.priority as string) ?? "";
  const priorityValue = PRIORITY_LABELS[slug] ?? slug;

  // ── data state ────────────────────────────────────────────────────────────
  const [allTasks, setAllTasks]   = useState<Task[]>([]);
  const [projects, setProjects]   = useState<Project[]>([]);
  const [users, setUsers]         = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ── modal state ───────────────────────────────────────────────────────────
  const [isModalOpen, setIsModalOpen]         = useState(false);
  const [selectedTask, setSelectedTask]       = useState<Task | null>(null);
  const [modalMode, setModalMode]             = useState<"add" | "edit">("edit");
  const [isActivityOpen, setIsActivityOpen]   = useState(false);
  const [activeLogTask, setActiveLogTask]   = useState<Task | null>(null);
  const [openMenuId, setOpenMenuId]         = useState<number | null>(null);
  const menuButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Sorting & Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "", direction: "asc" });
  const [activeFilterProjectIds, setActiveFilterProjectIds] = useState<Set<number> | null>(null);
  const [activeFilterAssigneeIds, setActiveFilterAssigneeIds] = useState<Set<number> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
  
  const projectFilterRef = useRef<HTMLButtonElement>(null);
  const assigneeFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (async () => {
      const [t, p, u] = await Promise.all([
        fetchTasksAction(),
        fetchProjectsAction(),
        fetchUsersAction(),
      ]);
      setAllTasks(t);
      setProjects(p);
      setUsers(u);
      setIsLoading(false);
    })();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (openMenuId === null) return;
      const btn = menuButtonRefs.current[openMenuId];
      if (btn && !btn.contains(e.target as Node)) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openMenuId]);

  const projectsById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const usersById    = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])),    [users]);

  // Group all tasks by project and name to get unique logical tasks with total hours
  const summarizedTasks = useMemo(() => {
    const groups: Record<string, Task> = {};
    const hoursMap: Record<string, number> = {};

    allTasks.forEach((t) => {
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
  }, [allTasks]);

  // Only show tasks that still match this priority (auto-removes tasks edited to a different priority)
  const priorityTasks = useMemo(
    () => summarizedTasks.filter((t) => (t.priority ?? "Medium") === priorityValue),
    [summarizedTasks, priorityValue]
  );

  // Dropdown options
  const projectOptions = useMemo(() => {
    const ids = new Set(priorityTasks.map((t) => t.projectId));
    return Array.from(ids)
      .map((id) => projectsById[id])
      .filter(Boolean)
      .map((p) => ({ id: p.id, name: p.name }));
  }, [priorityTasks, projectsById]);

  const assigneeOptions = useMemo(() => {
    const ids = new Set(priorityTasks.flatMap((t) => t.assigneeIds));
    return Array.from(ids)
      .map((id) => usersById[id])
      .filter(Boolean)
      .map((u) => ({ id: u.id, name: u.name }));
  }, [priorityTasks, usersById]);

  const statusOptions = useMemo(() => [
    { id: "Not Started", name: "Not Started" },
    { id: "In Progress", name: "In Progress" },
    { id: "On Hold", name: "On Hold" },
    { id: "Completed", name: "Completed" },
  ], []);

  const filtered = useMemo(() => {
    let items = priorityTasks;
    
    // Apply filters
    if (activeFilterProjectIds) {
      items = items.filter((t) => activeFilterProjectIds.has(t.projectId));
    }
    if (activeFilterAssigneeIds) {
      items = items.filter((t) => t.assigneeIds.some((id) => activeFilterAssigneeIds.has(id)));
    }
    if (activeFilterStatuses) {
      items = items.filter((t) => activeFilterStatuses.has(t.status));
    }

    // Apply sorting
    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "name") {
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
        } else if (sortConfig.key === "projectId") {
          aVal = (projectsById[a.projectId]?.name || "").toLowerCase();
          bVal = (projectsById[b.projectId]?.name || "").toLowerCase();
        } else if (sortConfig.key === "assignees") {
          const aNames = a.assigneeIds.map((id) => usersById[id]?.name || "").filter(Boolean).join("; ");
          const bNames = b.assigneeIds.map((id) => usersById[id]?.name || "").filter(Boolean).join("; ");
          return aNames.localeCompare(bNames);
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.status);
          const rankB = getTaskStatusRank(b.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.id - a.id;
        } else if (sortConfig.key === "dueDate") {
          aVal = a.dueDate || "9999-12-31";
          bVal = b.dueDate || "9999-12-31";
        } else if (sortConfig.key === "workedHours") {
          aVal = a.workedHours ?? 0;
          bVal = b.workedHours ?? 0;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items = [...items].sort(compareTasksByDefault);
    }

    return items;
  }, [
    priorityTasks,
    activeFilterProjectIds,
    activeFilterAssigneeIds,
    activeFilterStatuses,
    sortConfig,
    projectsById,
    usersById,
  ]);

  // ── handlers ──────────────────────────────────────────────────────────────
  const handleEdit = (task: Task) => {
    setSelectedTask(task);
    setModalMode("edit");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleSaveTask = async (task: Task) => {
    try {
      if (modalMode === "add") {
        const { id, ...data } = task;
        const created = await createTaskAction(data);
        setAllTasks((prev) => [created, ...prev]);
        setIsModalOpen(false);
        toast.success("Task created successfully");
      } else {
        const { id, workedHours: _wh, ...data } = task;
        await updateTaskAction(id, data);
        // Update local state — task auto-disappears if priority changed
        setAllTasks((prev) =>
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
        setIsModalOpen(false);
        toast.success("Task updated successfully");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save task.");
    }
  };

  const handleDelete = async (task: Task) => {
    if (!confirm("Delete this task? This cannot be undone.")) return;
    try {
      const tasksToRemove = allTasks.filter(
        (t) => t.projectId === task.projectId && t.name === task.name
      );
      await Promise.all(tasksToRemove.map((t) => deleteTaskAction(t.id)));
      setAllTasks((prev) => prev.filter((t) => !(t.projectId === task.projectId && t.name === task.name)));
      setOpenMenuId(null);
      toast.success("Task deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete task.");
    }
  };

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

  const headerBadgeCls = PRIORITY_HEADER_BADGE[priorityValue] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20";
  const nextId         = allTasks.length === 0 ? 1 : Math.max(...allTasks.map((t) => t.id)) + 1;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 md:p-8 min-h-screen">

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/tasks"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Tasks
          </Link>
          <span className="text-muted">/</span>
          <h1 className="text-xl font-bold text-foreground">
            Priority:{" "}
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ml-1 ${headerBadgeCls}`}>
              {priorityValue}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            {isLoading ? "—" : filtered.length} task{filtered.length !== 1 ? "s" : ""}
          </span>
          <button
            onClick={() => {
              setModalMode("add");
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            + Add Task
          </button>
        </div>
      </div>

      {/* ── Table ────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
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
                    Task <SortIcon column="name" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectId")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Project <SortIcon column="projectId" />
                    </div>
                    <button
                      ref={projectFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "project" ? null : "project");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterProjectIds !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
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
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterAssigneeIds !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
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
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterStatuses !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("dueDate")}
                >
                  <div className="flex items-center gap-1">
                    Due Date <SortIcon column="dueDate" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("workedHours")}
                >
                  <div className="flex items-center gap-1">
                    Hours <SortIcon column="workedHours" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <SkeletonTableBody rows={6} cols={8} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                    No tasks with priority &ldquo;{priorityValue}&rdquo;.
                  </td>
                </tr>
              ) : (
                filtered.map((task) => {
                  const project       = projectsById[task.projectId];
                  const assigneeNames = task.assigneeIds.map((id) => usersById[id]?.name).filter(Boolean) as string[];
                  const statusCls     = STATUS_BADGE_CLS[task.status] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20";
                  const isMenuOpen    = openMenuId === task.id;

                  return (
                    <tr key={task.id} className="hover:bg-background/60 transition-colors">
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
                        <Link href={`/admin/tasks/${task.id}`} className="font-semibold text-task-title hover:underline">
                          {task.name}
                        </Link>
                        {task.description && (
                          <p className="text-[11px] text-muted line-clamp-1 max-w-xs mt-0.5">{task.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">{project?.name ?? "Unknown"}</td>
                      <td className="px-4 py-3 text-muted">{formatAssigneesList(assigneeNames)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${statusCls}`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted text-xs">{task.dueDate ?? "—"}</td>
                      <td className="px-4 py-3 text-foreground">{(task.workedHours ?? 0).toFixed(2)} hrs</td>

                      {/* Actions column */}
                      <td className="relative px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          ref={(el) => { menuButtonRefs.current[task.id] = el; }}
                          onClick={() => setOpenMenuId(isMenuOpen ? null : task.id)}
                          className="p-1.5 rounded-lg border border-border bg-background text-muted hover:text-foreground hover:bg-card transition-colors"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-4 top-full mt-1 z-50 min-w-[140px] rounded-xl border border-border bg-card shadow-xl py-1">
                            <Link
                              href={`/admin/tasks/${task.id}`}
                              className="flex items-center gap-2 px-3 py-2 text-xs text-foreground hover:bg-background/80 transition-colors"
                              onClick={() => setOpenMenuId(null)}
                            >
                              <Eye className="h-3.5 w-3.5 text-sky-500" /> View Details
                            </Link>
                            <button
                              onClick={() => handleEdit(task)}
                              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-foreground hover:bg-background/80 transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5 text-emerald-500" /> Edit
                            </button>
                            <button
                              onClick={() => { setActiveLogTask(task); setIsActivityOpen(true); setOpenMenuId(null); }}
                              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-foreground hover:bg-background/80 transition-colors"
                            >
                              <History className="h-3.5 w-3.5 text-violet-500" /> Activity Log
                            </button>
                            <div className="border-t border-border my-1" />
                            <button
                              onClick={() => handleDelete(task)}
                              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────────────────── */}
      {isModalOpen && (
        <TaskModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveTask}
          mode={modalMode}
          task={modalMode === "edit" ? selectedTask : null}
          nextId={nextId}
        />
      )}

      {isActivityOpen && activeLogTask && (
        <TaskActivityLogModal
          isOpen={isActivityOpen}
          onClose={() => setIsActivityOpen(false)}
          projectId={activeLogTask.projectId}
          projectName={projectsById[activeLogTask.projectId]?.name ?? ""}
          taskName={activeLogTask.name}
        />
      )}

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
    </div>
  );
}
