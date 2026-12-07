"use client";

import { useEffect, useMemo, useState } from "react";
import {
  type Task,
  fetchTasksAction,
  updateTaskAction,
  getCurrentUserAction,
  rejectTaskQueueAction,
  fetchRejectedTaskKeysForUserAction,
} from "@/app/actions";
import type { TaskStatus, TaskBillingType } from "@/types";
import { compareTasksByDefault, getTaskStatusRank } from "@/lib/task-utils";
import Link from "next/link";
import { Inbox, Briefcase, Calendar, ChevronUp, ChevronDown, Check, Eye, XCircle, X } from "lucide-react";
import { toast } from "react-hot-toast";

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

export default function EmployeeQueuePage() {
  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [dbTasks, setDbTasks] = useState<Task[]>([]);
  const [rejectedKeys, setRejectedKeys] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [claimingTaskId, setClaimingTaskId] = useState<number | null>(null);

  // Reject Modal State
  const [rejectingTask, setRejectingTask] = useState<Task | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Sorting
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "date", direction: "desc" });

  const loadData = async () => {
    try {
      const [t, rKeys] = await Promise.all([
        fetchTasksAction(),
        fetchRejectedTaskKeysForUserAction(),
      ]);
      setDbTasks(t);
      setRejectedKeys(rKeys);
    } catch (err: any) {
      toast.error("Failed to load tasks");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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

  // Filter tasks to show only unassigned ones and exclude rejected ones
  const unassignedTasks = useMemo(() => {
    const raw = dbTasks.filter((t) => !t.assigneeIds || t.assigneeIds.length === 0);
    const groups: Record<string, Task> = {};
    raw.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!rejectedKeys.includes(key) && !groups[key]) {
        groups[key] = t;
      }
    });
    return Object.values(groups);
  }, [dbTasks, rejectedKeys]);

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

  const handleClaimTask = async (task: Task) => {
    if (!currentEmployeeId) {
      toast.error("Employee profile not loaded. Please try again.");
      return;
    }

    setClaimingTaskId(task.id);
    try {
      await updateTaskAction(task.id, {
        assigneeIds: [currentEmployeeId],
      });
      toast.success(`Claimed task: "${task.name}"`);
      window.dispatchEvent(new Event("task_queue_updated"));
      window.dispatchEvent(new Event("tasks_updated"));
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to claim task");
    } finally {
      setClaimingTaskId(null);
    }
  };

  const handleOpenRejectModal = (task: Task) => {
    setRejectingTask(task);
    setRejectReason("");
  };

  const handleCloseRejectModal = () => {
    setRejectingTask(null);
    setRejectReason("");
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTask) return;

    setIsSubmittingReject(true);
    try {
      await rejectTaskQueueAction(rejectingTask.id, rejectReason);
      const key = `${rejectingTask.projectId}-${rejectingTask.name}`;
      setRejectedKeys((prev) => [...prev, key]);
      toast.success(`Rejected task: "${rejectingTask.name}"`);
      window.dispatchEvent(new Event("task_queue_updated"));
      window.dispatchEvent(new Event("tasks_updated"));
      handleCloseRejectModal();
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject task");
    } finally {
      setIsSubmittingReject(false);
    }
  };

  if (loadingEmployee || isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading Task Queue...
      </main>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <Inbox className="h-4 w-4" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Task Queue</h1>
          <p className="text-sm text-muted">
            Claim or reject unassigned tasks and start tracking your work.
          </p>
        </div>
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
              All tasks have been claimed or reviewed. No unassigned tasks are currently available.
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
                        href={`/employee/tasks/${task.id}`}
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
                          href={`/employee/tasks/${task.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Link>
                        <button
                          type="button"
                          disabled={claimingTaskId !== null || isSubmittingReject}
                          onClick={() => handleOpenRejectModal(task)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/20 disabled:opacity-50 transition"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={claimingTaskId !== null || isSubmittingReject}
                          onClick={() => handleClaimTask(task)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-50 transition"
                        >
                          {claimingTaskId === task.id ? (
                            "Claiming..."
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Claim Task
                            </>
                          )}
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

      {/* Reject Confirmation Modal */}
      {rejectingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2 text-rose-500">
                <XCircle className="h-5 w-5" />
                <h3 className="font-semibold text-foreground text-sm">Reject Task from Queue</h3>
              </div>
              <button
                type="button"
                onClick={handleCloseRejectModal}
                className="rounded-lg p-1 text-muted hover:bg-muted/10 hover:text-foreground transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-5 space-y-4">
              <div className="space-y-1">
                <p className="text-xs text-muted">
                  You are rejecting task:
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {rejectingTask.name} ({rejectingTask.projectName})
                </p>
                <p className="text-xs text-muted mt-2">
                  This task will be removed from your queue, and your rejection will be recorded in the task activity report for administrators.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Reason for Rejection <span className="text-muted text-[11px]">(Optional)</span>
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g., Not in my tech stack, high workload this week, requires different domain expertise..."
                  rows={3}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={handleCloseRejectModal}
                  disabled={isSubmittingReject}
                  className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReject}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-600 disabled:opacity-50 transition"
                >
                  {isSubmittingReject ? (
                    "Rejecting..."
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" />
                      Confirm Reject
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
