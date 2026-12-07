"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { notFound, useParams } from "next/navigation";
import {
  Project,
  Task,
  User,
  fetchProjectsAction,
  fetchTasksAction,
  fetchUsersAction,
  updateProjectAction
} from "@/app/actions";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";
import {
  FolderKanban,
  Hash,
  Briefcase,
  BadgeCheck,
  CalendarDays,
  FileText,
  Clock4,
  Users,
  Banknote,
  Timer,
  ChevronUp,
  ChevronDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Pencil,
} from "lucide-react";
import ProjectModal from "@/components/ProjectModal";
import { toast } from "react-hot-toast";

function StatusBadge({ status }: { status: string }) {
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

const formatDateShortWithYear = (iso: string) => {
  if (!iso) return "";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return new Date(y, m, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function ProjectDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const projectId = Number(id);

  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [viewMode, setViewMode] = useState<"logs" | "summary">("summary");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [tempStart, setTempStart] = useState("");
  const [tempEnd, setTempEnd] = useState("");
  const dateRangeRef = useRef<HTMLDivElement>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const loadData = () => {
    Promise.all([
      fetchProjectsAction(),
      fetchTasksAction(),
      fetchUsersAction()
    ]).then(([p, t, u]) => {
      setProjects(p);
      setTasks(t);
      setUsers(u);
      setIsLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProject = async (projectPayload: Project) => {
    try {
      const { id, ...data } = projectPayload;
      const cleanData = {
        ...data,
        description: data.description ?? undefined,
        defaultBillingRate: data.defaultBillingRate ?? undefined,
        fixedCost: data.fixedCost ?? undefined,
        budget: data.budget ?? undefined,
        estimatedCost: data.estimatedCost ?? undefined,
        billingType: (data.billingType as "fixed" | "hourly" | "non-billable" | undefined) ?? undefined,
        startDate: data.startDate ?? undefined,
        endDate: data.endDate ?? undefined,
        invoiceFileName: data.invoiceFileName ?? undefined,
        duration: data.duration ?? undefined,
      };
      await updateProjectAction(projectId, cleanData);
      toast.success("Project updated successfully");
      setIsEditModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to update project");
    }
  };

  useEffect(() => {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const formatDateString = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const start = formatDateString(firstOfMonth);
    const end = formatDateString(now);
    setStartDate(start);
    setEndDate(end);
    setTempStart(start);
    setTempEnd(end);
  }, []);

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
    if (!startDate) return;
    const [y, m, d] = startDate.split("-").map(Number);
    const prev = new Date(y, m - 1, d - 7);
    const { start, end } = getWeekRange(prev);
    setStartDate(start);
    setEndDate(end);
  };

  const goNextWeek = () => {
    if (!startDate) return;
    const [y, m, d] = startDate.split("-").map(Number);
    const next = new Date(y, m - 1, d + 7);
    const { start, end } = getWeekRange(next);
    setStartDate(start);
    setEndDate(end);
  };

  const employeesById = useMemo(() =>
    Object.fromEntries(users.map((u) => [u.id, u])),
    [users]
  );

  const project = useMemo(() =>
    projects.find((p) => p.id === projectId),
    [projects, projectId]
  );

  const projectTasks = useMemo(() => {
    let items = tasks.filter((t) => t.projectId === projectId);
    if (startDate && endDate) {
      items = items.filter((t) => t.date && t.date >= startDate && t.date <= endDate);
    }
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
  }, [tasks, projectId, sortConfig, startDate, endDate]);

  const summarizedTasks = useMemo(() => {
    const groups: Record<string, { task: Task; totalHours: number }> = {};
    projectTasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`; // In project context, just name is enough but project-name is safer
      if (!groups[key]) {
        groups[key] = { task: t, totalHours: 0 };
      }
      groups[key].totalHours += t.workedHours;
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
        } else if (sortConfig.key === "status") {
          const rankA = getTaskStatusRank(a.task.status);
          const rankB = getTaskStatusRank(b.task.status);
          if (rankA !== rankB) {
            return sortConfig.direction === "asc" ? rankA - rankB : rankB - rankA;
          }
          return b.task.id - a.task.id;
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
  }, [projectTasks, sortConfig]);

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

  const totalHours = useMemo(() =>
    projectTasks.reduce((sum, t) => sum + t.workedHours, 0),
    [projectTasks]
  );

  const teamSize = useMemo(() => {
    if (!project) return 0;
    const uniqueIds = new Set<number>();
    if (project.managerId) uniqueIds.add(project.managerId);
    if (project.teamLeadId) uniqueIds.add(project.teamLeadId);
    if (project.coordinatorId) uniqueIds.add(project.coordinatorId);
    if (project.teamMemberIds && Array.isArray(project.teamMemberIds)) {
      project.teamMemberIds.forEach((id) => uniqueIds.add(id));
    }
    return uniqueIds.size;
  }, [project]);

  const formatAssignees = (assigneeIds: number[]) => {
    if (assigneeIds.length === 0) return "-";
    const names = assigneeIds
      .map((id) => employeesById[id]?.name)
      .filter(Boolean) as string[];
    if (names.length === 0) return "-";
    if (names.length === 1) return names[0];
    if (names.length === 2) return names.join(", ");
    return `${names[0]}, ${names[1]} +${names.length - 2} more`;
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading project details...
      </main>
    );
  }

  if (!project) return notFound();

  const DetailRow = ({ label, value, icon }: { label: string; value: any; icon: React.ReactNode }) => (
    <div className="flex items-center gap-2">
      {icon}
      <dt className="text-muted text-xs w-24 shrink-0">{label}</dt>
      <dd className="text-foreground text-sm font-medium">
        {value}
      </dd>
    </div>
  );

  return (
    <main className="space-y-6">
      {/* Header */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
              <span>Project: {project.name}</span>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="inline-flex items-center justify-center p-1 rounded-lg hover:bg-muted text-muted hover:text-foreground transition-colors cursor-pointer"
                title="Edit Project"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </h1>
            <p className="text-sm text-muted">
              Key project details plus tasks, assignees, and worked hours.
            </p>
          </div>
        </div>

        {/* Project details */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground mb-3">
            Project details
          </h2>
          <dl className="grid gap-3 md:grid-cols-2 text-sm">
            <DetailRow
              label="Code"
              value={project.code}
              icon={<Hash className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="Company Name"
              value={project.clientName}
              icon={<Briefcase className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="Status"
              value={project.status}
              icon={<BadgeCheck className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="Start Date"
              value={project.startDate || "-"}
              icon={<CalendarDays className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="End Date"
              value={project.endDate || "-"}
              icon={<CalendarDays className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="Billing"
              value={
                project.billingType
                  ? project.billingType === "hourly"
                    ? `Hourly • ${project.defaultBillingRate ?? "-"} /hr`
                    : project.billingType === "non-billable"
                      ? "Non-Billable"
                      : `Fixed • ${project.fixedCost ?? "-"}`
                  : "-"
              }
              icon={<Banknote className="h-4 w-4 text-emerald-500" />}
            />
            {(project.estimatedCost || project.duration) && (
              <DetailRow
                label="Estimate"
                value={`${project.estimatedCost ? `Cost ${project.estimatedCost}` : ""}${project.estimatedCost && project.duration ? " • " : ""}${project.duration ? `Duration ${project.duration}` : ""}`}
                icon={<Timer className="h-4 w-4 text-emerald-500" />}
              />
            )}
            <DetailRow
              label="Team size"
              value={teamSize > 0 ? `${teamSize} member${teamSize > 1 ? "s" : ""}` : "Not set"}
              icon={<Users className="h-4 w-4 text-emerald-500" />}
            />
            <DetailRow
              label="Assigned To"
              value={formatAssignees(project.teamMemberIds || [])}
              icon={<Users className="h-4 w-4 text-emerald-500" />}
            />
          </dl>

          {project.description && (
            <div className="mt-3 pt-3 border-t border-border flex items-start gap-2 text-sm">
              <FileText className="h-4 w-4 mt-0.5 text-emerald-500 shrink-0" />
              <div>
                <span className="font-medium text-foreground text-xs block mb-1 text-muted">Description</span>
                <p className="text-foreground font-medium leading-relaxed">{project.description}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Tasks */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <h2 className="text-lg font-semibold tracking-tight">
              Tasks for this project
            </h2>
            
            {/* Popover style date picker component */}
            <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground self-start sm:self-auto">
              <button
                type="button"
                onClick={goPrevWeek}
                className="p-1 rounded-lg hover:bg-background/85 transition-colors cursor-pointer"
                title="Previous week"
              >
                <ChevronLeft className="h-4 w-4 text-muted hover:text-foreground" />
              </button>

              <div className="flex items-center gap-2">
                <span className="font-medium text-xs">
                  {formatDateShortWithYear(startDate)} –{" "}
                  {formatDateShortWithYear(endDate)}
                </span>
                
                <div className="relative" ref={dateRangeRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setTempStart(startDate);
                      setTempEnd(endDate);
                      setIsDatePickerOpen(!isDatePickerOpen);
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted hover:text-foreground hover:bg-card cursor-pointer transition-colors"
                    title="Select date range"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                  </button>

                  {isDatePickerOpen && (
                    <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-50 w-72 rounded-xl border border-border bg-card p-4 shadow-xl flex flex-col gap-3">
                      <div className="text-xs font-semibold text-foreground">Select Date Range</div>
                      
                      <div className="flex flex-col gap-2">
                        <div>
                          <label className="text-[10px] text-muted block mb-1">Start Date</label>
                          <input
                            type="date"
                            value={tempStart}
                            onChange={(e) => setTempStart(e.target.value)}
                            className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted block mb-1">End Date</label>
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
                            const { start, end } = getWeekRange(new Date());
                            setTempStart(start);
                            setTempEnd(end);
                          }}
                          className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground cursor-pointer"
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
                          className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground cursor-pointer"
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
                          className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground cursor-pointer"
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
                          className="px-2 py-1 bg-background hover:bg-background/80 rounded border border-border text-center transition-colors font-medium text-foreground cursor-pointer"
                        >
                          Last Month
                        </button>
                      </div>
                      
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                        <button
                          type="button"
                          onClick={() => setIsDatePickerOpen(false)}
                          className="px-3 py-1.5 text-[11px] rounded-lg hover:bg-background border border-transparent transition-colors text-foreground cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStartDate(tempStart);
                            setEndDate(tempEnd);
                            setIsDatePickerOpen(false);
                          }}
                          className="px-3 py-1.5 text-[11px] rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-400 transition-colors shadow-sm cursor-pointer"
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
                className="p-1 rounded-lg hover:bg-background/85 transition-colors cursor-pointer"
                title="Next week"
              >
                <ChevronRight className="h-4 w-4 text-muted hover:text-foreground" />
              </button>
            </div>
          </div>
          
          <p className="text-xs text-muted flex items-center gap-2 md:self-end">
            <span>{viewMode === "logs" ? projectTasks.length : summarizedTasks.length} tasks</span>
            <span className="h-1 w-1 rounded-full bg-border" />
            <span className="inline-flex items-center gap-1">
              <Clock4 className="h-3.5 w-3.5 text-muted" />
              Total worked hours:
              <span className="font-semibold text-foreground">
                {totalHours.toFixed(2)}
              </span>
            </span>
          </p>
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

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {projectTasks.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">
              No tasks have been added for this project yet.
            </p>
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
                        Task <SortIcon column="name" />
                      </div>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("workedHours")}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Clock4 className="h-3.5 w-3.5" />
                        {viewMode === "logs" ? "Worked Hours" : "Total Hours"}
                        <SortIcon column="workedHours" />
                      </span>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("status")}
                    >
                      <span className="inline-flex items-center gap-1">
                        Status <SortIcon column="status" />
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {viewMode === "logs" ? (
                    projectTasks.map((task) => (
                      <tr key={task.id} className="hover:bg-background/60">
                        <td className="px-4 py-3 text-foreground">
                          {task.name}
                        </td>
                        <td className="px-4 py-3 text-foreground">
                          {task.workedHours.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <StatusBadge status={task.status} />
                        </td>
                      </tr>
                    ))
                  ) : (
                    summarizedTasks.map(({ task, totalHours }) => (
                      <tr key={`${task.projectId}-${task.name}`} className="hover:bg-background/60">
                        <td className="px-4 py-3 text-foreground">
                          {task.name}
                        </td>
                        <td className="px-4 py-3 text-foreground font-semibold text-emerald-500">
                          {totalHours.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <StatusBadge status={task.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {project && (
        <ProjectModal
          open={isEditModalOpen}
          mode="edit"
          project={project}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveProject}
          nextId={project.id}
        />
      )}
    </main>
  );
}
