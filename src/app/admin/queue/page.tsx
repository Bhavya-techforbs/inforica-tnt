"use client";

import { useEffect, useMemo, useState } from "react";
import {
  type Task,
  fetchTasksAction,
  updateTaskAction,
} from "@/app/actions";
import type { TaskStatus, TaskBillingType } from "@/types";
import { compareTasksByDefault, getTaskStatusRank } from "@/lib/task-utils";
import Link from "next/link";
import { Inbox, Briefcase, Calendar, ChevronUp, ChevronDown, UserPlus, Pencil, ClipboardList, Eye } from "lucide-react";
import { toast } from "react-hot-toast";
import TaskModal from "@/components/TaskModal";

function formatHumanDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (status === "Completed") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Completed</span>;
  }
  if (status === "In Progress") {
    return <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>In Progress</span>;
  }
  return <span className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/40`}>Not Started</span>;
}

function BillingBadge({ billingType }: { billingType: TaskBillingType }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (billingType === "billable") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Billable</span>;
  }
  return <span className={`${base} bg-zinc-200 text-black border-zinc-300`}>Non‑billable</span>;
}

export default function AdminQueuePage() {
  const [dbTasks, setDbTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Sorting
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "date", direction: "desc" });

  const loadData = async () => {
    try {
      const t = await fetchTasksAction();
      setDbTasks(t);
    } catch (err: any) {
      toast.error("Failed to load tasks");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter tasks to show only unassigned ones (deduplicated by project and name)
  const unassignedTasks = useMemo(() => {
    const raw = dbTasks.filter((t) => !t.assigneeIds || t.assigneeIds.length === 0);
    const groups: Record<string, Task> = {};
    raw.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        groups[key] = t;
      }
    });
    return Object.values(groups);
  }, [dbTasks]);

  // Sort tasks
  const sortedTasks = useMemo(() => {
    const items = [...unassignedTasks];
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
        const aVal = (a as any)[sortConfig.key] || "";
        const bVal = (b as any)[sortConfig.key] || "";
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    } else {
      items.sort(compareTasksByDefault);
    }
    return items;
  }, [unassignedTasks, sortConfig]);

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

  const handleOpenAssignModal = (task: Task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleSaveAssignment = async (updatedTask: Task) => {
    try {
      const { id, workedHours: _wh, ...data } = updatedTask;
      await updateTaskAction(id, data);
      toast.success("Task updated successfully");
      window.dispatchEvent(new Event("task_queue_updated"));
      window.dispatchEvent(new Event("tasks_updated"));
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save task");
    }
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading Task Queue...
      </main>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <Inbox className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Task Queue</h1>
            <p className="text-sm text-muted">
              Manage and assign tasks that do not have any employees assigned.
            </p>
          </div>
        </div>
        <Link
          href="/admin/reports/task-queue"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-background transition shadow-sm self-start sm:self-auto"
        >
          <ClipboardList className="h-4 w-4 text-rose-500" />
          Queue Audit Report
        </Link>
      </div>

      {/* Main Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {sortedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 mb-3">
              <Inbox className="h-6 w-6" />
            </span>
            <h3 className="text-base font-semibold text-foreground">Queue is Empty</h3>
            <p className="text-sm text-muted mt-1 max-w-sm">
              All tasks have been assigned. No unassigned tasks are currently waiting.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs sm:text-sm">
              <thead className="bg-background/80 text-muted border-b border-border">
                <tr>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("date")}
                  >
                    <div className="flex items-center gap-1">
                      Start Date <SortIcon column="date" />
                    </div>
                  </th>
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
                    onClick={() => handleSort("billingType")}
                  >
                    <div className="flex items-center gap-1">
                      Billing <SortIcon column="billingType" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("status")}
                  >
                    <div className="flex items-center gap-1">
                      Status <SortIcon column="status" />
                    </div>
                  </th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {sortedTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-muted">
                      {formatHumanDate(task.date)}
                    </td>
                    <td className="px-4 py-3 text-foreground font-medium">
                      <Link
                        href={`/admin/tasks/${task.id}`}
                        className="hover:underline hover:text-emerald-500 transition-colors font-medium text-foreground"
                      >
                        {task.name}
                      </Link>
                      {task.description && (
                        <p className="text-[11px] text-muted line-clamp-1 mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {task.projectName}
                    </td>
                    <td className="px-4 py-3">
                      <BillingBadge billingType={task.billingType} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/tasks/${task.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background transition"
                          title="View Details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(task)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background transition"
                          title="Edit Task"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(task)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-400 transition"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Assign Task
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assignment / Edit Modal */}
      {isModalOpen && (
        <TaskModal
          open={isModalOpen}
          mode="edit"
          onClose={() => {
            setIsModalOpen(false);
            setEditingTask(null);
          }}
          onSave={handleSaveAssignment}
          nextId={0}
          task={editingTask}
        />
      )}
    </div>
  );
}
