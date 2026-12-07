"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  FileDown,
  Inbox,
  CheckCircle2,
  XCircle,
  Eye,
  Calendar,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  UserCheck,
  Building2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { fetchQueueAuditReportAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import TaskActivityLogModal from "@/components/TaskActivityLogModal";
import type { TaskStatus, TaskPriority } from "@/types";

interface QueueAuditItem {
  id: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  name: string;
  description: string;
  status: string;
  priority: string;
  billingType: string;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  assignees: { id: number; name: string; email: string; avatarUrl?: string | null }[];
  claimedBy: { userName: string; claimedAt: string | null } | null;
  seenBy: { userName: string; seenAt: string; count: number }[];
  rejectedBy: { userName: string; rejectedAt: string; reason?: string }[];
  totalActivitiesCount: number;
}

function StatusBadge({ status }: { status: string }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (status === "Completed") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Completed</span>;
  }
  if (status === "In Progress") {
    return <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>In Progress</span>;
  }
  if (status === "On Hold") {
    return <span className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/40`}>On Hold</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-400 border-slate-500/40`}>Not Started</span>;
}

function PriorityBadge({ priority }: { priority: string }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border";
  if (priority === "Critical" || priority === "High") {
    return <span className={`${base} bg-rose-500/10 text-rose-500 border-rose-500/30`}>{priority}</span>;
  }
  if (priority === "Medium") {
    return <span className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/30`}>Medium</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-400 border-slate-500/30`}>Low</span>;
}

function formatDateTime(isoString: string) {
  const d = new Date(isoString);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateOnly(isoString: string) {
  const d = new Date(isoString);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export default function TaskQueueAuditReportPage() {
  const [reportData, setReportData] = useState<QueueAuditItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [projectFilter, setProjectFilter] = useState("All");
  const [eventFilter, setEventFilter] = useState<"All" | "Claimed" | "Rejected" | "Seen" | "Unassigned">("All");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Sorting
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "createdAt",
    direction: "desc",
  });

  // Modal State
  const [activityModalTask, setActivityModalTask] = useState<{
    projectId: number;
    projectName: string;
    taskName: string;
  } | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, projectFilter, eventFilter, pageSize]);

  useEffect(() => {
    fetchQueueAuditReportAction()
      .then((data) => {
        setReportData(data as QueueAuditItem[]);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load queue audit report:", err);
        toast.error("Failed to load audit report data");
        setIsLoading(false);
      });
  }, []);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalTasks = reportData.length;
    const totalClaimed = reportData.filter((t) => t.claimedBy !== null).length;
    const totalWithRejections = reportData.filter((t) => t.rejectedBy.length > 0).length;
    const totalRejectionEvents = reportData.reduce((sum, t) => sum + t.rejectedBy.length, 0);
    const totalSeenTasks = reportData.filter((t) => t.seenBy.length > 0).length;
    const totalViewEvents = reportData.reduce(
      (sum, t) => sum + t.seenBy.reduce((s, v) => s + v.count, 0),
      0
    );

    return {
      totalTasks,
      totalClaimed,
      totalWithRejections,
      totalRejectionEvents,
      totalSeenTasks,
      totalViewEvents,
    };
  }, [reportData]);

  // Project Filter Options
  const projectOptions = useMemo(() => {
    const set = new Set(reportData.map((t) => t.projectName).filter(Boolean));
    return Array.from(set).sort();
  }, [reportData]);

  // Filtered & Sorted Dataset
  const filteredData = useMemo(() => {
    let list = reportData.filter((task) => {
      // Search
      const search = searchTerm.toLowerCase();
      const matchSearch =
        task.name.toLowerCase().includes(search) ||
        task.projectName.toLowerCase().includes(search) ||
        task.projectCode.toLowerCase().includes(search) ||
        (task.claimedBy?.userName.toLowerCase().includes(search) ?? false) ||
        task.seenBy.some((s) => s.userName.toLowerCase().includes(search)) ||
        task.rejectedBy.some((r) => r.userName.toLowerCase().includes(search) || (r.reason?.toLowerCase().includes(search) ?? false));

      if (!matchSearch) return false;

      // Project filter
      if (projectFilter !== "All" && task.projectName !== projectFilter) {
        return false;
      }

      // Event filter
      if (eventFilter === "Claimed" && !task.claimedBy) return false;
      if (eventFilter === "Rejected" && task.rejectedBy.length === 0) return false;
      if (eventFilter === "Seen" && task.seenBy.length === 0) return false;
      if (eventFilter === "Unassigned" && task.assignees.length > 0) return false;

      return true;
    });

    if (sortConfig.key) {
      list.sort((a, b) => {
        let aVal: any = (a as any)[sortConfig.key] || "";
        let bVal: any = (b as any)[sortConfig.key] || "";

        if (sortConfig.key === "claimedBy") {
          aVal = a.claimedBy?.userName || "";
          bVal = b.claimedBy?.userName || "";
        } else if (sortConfig.key === "seenCount") {
          aVal = a.seenBy.length;
          bVal = b.seenBy.length;
        } else if (sortConfig.key === "rejectedCount") {
          aVal = a.rejectedBy.length;
          bVal = b.rejectedBy.length;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return list;
  }, [reportData, searchTerm, projectFilter, eventFilter, sortConfig]);

  // Pagination computations
  const totalTasksCount = filteredData.length;
  const totalPages = Math.ceil(totalTasksCount / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedData = useMemo(
    () => filteredData.slice(startIndex, endIndex),
    [filteredData, startIndex, endIndex]
  );

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, "...", totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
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
      <ChevronUp className="h-3.5 w-3.5" />
    ) : (
      <ChevronDown className="h-3.5 w-3.5" />
    );
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredData.length === 0) {
      toast.error("No data to export");
      return;
    }

    const headers = [
      "Task Name",
      "Project",
      "Project Code",
      "Status",
      "Priority",
      "Claimed By",
      "Claimed At",
      "Seen By (Employees)",
      "Rejected By (Employees & Reasons)",
      "Created Date",
    ];

    const rows = filteredData.map((item) => {
      const seenStr = item.seenBy.map((s) => `${s.userName} (${s.count}x)`).join("; ") || "None";
      const rejectedStr = item.rejectedBy
        .map((r) => `${r.userName}${r.reason ? ` [Reason: ${r.reason}]` : ""} at ${formatDateOnly(r.rejectedAt)}`)
        .join("; ") || "None";

      return [
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.projectName.replace(/"/g, '""')}"`,
        `"${item.projectCode.replace(/"/g, '""')}"`,
        `"${item.status}"`,
        `"${item.priority}"`,
        `"${item.claimedBy ? item.claimedBy.userName.replace(/"/g, '""') : "Unassigned"}"`,
        `"${item.claimedBy?.claimedAt ? formatDateOnly(item.claimedBy.claimedAt) : "N/A"}"`,
        `"${seenStr.replace(/"/g, '""')}"`,
        `"${rejectedStr.replace(/"/g, '""')}"`,
        `"${formatDateOnly(item.createdAt)}"`,
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `task_queue_audit_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV export downloaded");
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading Task Queue & Audit Report...
      </main>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Reports
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
              <Inbox className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Task Queue & Audit Report
              </h1>
              <p className="text-xs text-muted">
                Audit who viewed, claimed, or rejected tasks across the workspace.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-background transition shadow-sm"
          >
            <FileDown className="h-4 w-4 text-emerald-500" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Total Tasks Audited</p>
            <ClipboardList className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{metrics.totalTasks}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Claimed Tasks</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-500">{metrics.totalClaimed}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Tasks with Rejections</p>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-500">{metrics.totalWithRejections}</span>
            <span className="text-[11px] text-muted">({metrics.totalRejectionEvents} total rejects)</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Tasks Viewed / Seen</p>
            <Eye className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-sky-400">{metrics.totalSeenTasks}</span>
            <span className="text-[11px] text-muted">({metrics.totalViewEvents} total views)</span>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search tasks, projects, employees, rejection reasons..."
              className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Project Filter */}
          <div>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="All">All Projects</option>
              {projectOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Event / Lifecycle Filter */}
          <div>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value as any)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="All">All Lifecycle Statuses</option>
              <option value="Claimed">Claimed Tasks</option>
              <option value="Rejected">Rejected by Employees</option>
              <option value="Seen">Viewed / Seen Tasks</option>
              <option value="Unassigned">Unassigned in Queue</option>
            </select>
          </div>
        </div>
      </div>

      {/* Report Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        {filteredData.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted/10 text-muted mb-3">
              <Inbox className="h-6 w-6" />
            </span>
            <h3 className="text-base font-semibold text-foreground">No Task Records Found</h3>
            <p className="text-xs text-muted mt-1 max-w-sm">
              No tasks matched your current search and filter criteria.
            </p>
          </div>
        ) : (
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
                    onClick={() => handleSort("projectName")}
                  >
                    <div className="flex items-center gap-1">
                      Project <SortIcon column="projectName" />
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
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("claimedBy")}
                  >
                    <div className="flex items-center gap-1">
                      Claimed By <SortIcon column="claimedBy" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("seenCount")}
                  >
                    <div className="flex items-center gap-1">
                      Seen / Viewed By <SortIcon column="seenCount" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("rejectedCount")}
                  >
                    <div className="flex items-center gap-1">
                      Rejected By <SortIcon column="rejectedCount" />
                    </div>
                  </th>
                  <th className="px-4 py-3 font-medium text-right">Activity Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {paginatedData.map((task) => (
                  <tr key={task.id} className="hover:bg-background/60 transition-colors">
                    {/* Task Info */}
                    <td className="px-4 py-3 text-foreground font-medium max-w-xs">
                      <Link
                        href={`/admin/tasks/${task.id}`}
                        className="hover:underline hover:text-emerald-500 transition-colors font-medium text-foreground flex items-center gap-1 group"
                      >
                        <span>{task.name}</span>
                        <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity text-muted" />
                      </Link>
                      {task.description && (
                        <p className="text-[11px] text-muted line-clamp-1 mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </td>

                    {/* Project */}
                    <td className="px-4 py-3 text-muted">
                      <span className="text-foreground font-medium">{task.projectName}</span>
                      {task.projectCode && (
                        <span className="block text-[11px] text-muted font-mono">{task.projectCode}</span>
                      )}
                    </td>

                    {/* Status & Priority */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                      </div>
                    </td>

                    {/* Claimed By */}
                    <td className="px-4 py-3">
                      {task.claimedBy ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-500 text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {task.claimedBy.userName}
                          </span>
                          {task.claimedBy.claimedAt && (
                            <p className="text-[11px] text-muted">
                              {formatDateTime(task.claimedBy.claimedAt)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium bg-muted/10 text-muted border border-border">
                          Unassigned (In Queue)
                        </span>
                      )}
                    </td>

                    {/* Seen By */}
                    <td className="px-4 py-3">
                      {task.seenBy.length === 0 ? (
                        <span className="text-xs text-muted/60">—</span>
                      ) : (
                        <div className="space-y-1">
                          {task.seenBy.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-xs text-foreground">
                              <Eye className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                              <span className="font-medium">{s.userName}</span>
                              <span className="text-[10px] text-muted font-mono">
                                ({s.count > 1 ? `${s.count}x • ` : ""}{formatDateOnly(s.seenAt)})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Rejected By */}
                    <td className="px-4 py-3">
                      {task.rejectedBy.length === 0 ? (
                        <span className="text-xs text-muted/60">—</span>
                      ) : (
                        <div className="space-y-1.5">
                          {task.rejectedBy.map((r, idx) => (
                            <div
                              key={idx}
                              className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-1.5 text-xs"
                            >
                              <div className="flex items-center gap-1 text-rose-500 font-medium">
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>{r.userName}</span>
                                <span className="text-[10px] text-muted ml-auto font-mono">
                                  {formatDateOnly(r.rejectedAt)}
                                </span>
                              </div>
                              {r.reason && (
                                <p className="text-[11px] text-foreground/80 mt-1 pl-4 italic">
                                  "{r.reason}"
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setActivityModalTask({
                            projectId: task.projectId,
                            projectName: task.projectName,
                            taskName: task.name,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background transition"
                      >
                        <ClipboardList className="h-3.5 w-3.5 text-emerald-500" />
                        Audit Log
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Toolbar */}
        {totalTasksCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border px-4 py-3 bg-card">
            {/* Left: Summary and Page Size */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span>
                Showing <strong className="text-foreground">{startIndex + 1}</strong> to{" "}
                <strong className="text-foreground">{Math.min(endIndex, totalTasksCount)}</strong> of{" "}
                <strong className="text-foreground">{totalTasksCount}</strong> tasks
              </span>
              <span className="text-border">|</span>
              <div className="flex items-center gap-1.5">
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            {/* Right: Page Navigation Buttons */}
            {totalPages > 1 && (
              <nav className="inline-flex items-center -space-x-px rounded-xl border border-border bg-background overflow-hidden shadow-sm" aria-label="Pagination">
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs text-muted hover:bg-muted/10 hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {getPageNumbers().map((pNum, idx) => {
                  if (pNum === "...") {
                    return (
                      <span key={`ellipsis-${idx}`} className="px-3 py-1.5 text-xs text-muted select-none">
                        ...
                      </span>
                    );
                  }
                  const isCurrent = pNum === currentPage;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setCurrentPage(pNum as number)}
                      className={`inline-flex items-center px-3 py-1.5 text-xs font-medium transition ${
                        isCurrent
                          ? "bg-emerald-500 text-white font-semibold"
                          : "text-muted hover:bg-muted/10 hover:text-foreground"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs text-muted hover:bg-muted/10 hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Next Page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Task Activity Modal */}
      {activityModalTask && (
        <TaskActivityLogModal
          isOpen={true}
          onClose={() => setActivityModalTask(null)}
          projectId={activityModalTask.projectId}
          projectName={activityModalTask.projectName}
          taskName={activityModalTask.taskName}
        />
      )}
    </div>
  );
}
