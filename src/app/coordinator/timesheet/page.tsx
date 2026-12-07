"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchTasksAction, fetchProjectsAction, fetchUsersAction } from "@/app/actions";
import type { Task, Project, User } from "@/types";
import {
  CalendarRange,
  Clock4,
  FileSpreadsheet,
  Timer,
  BadgeDollarSign,
  Filter,
  Users,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { useUser } from "@/components/UserProvider";
import { toast } from "react-hot-toast";

const getEmployeesById = (users: User[]) => Object.fromEntries(users.map((u) => [u.id, u]));

function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekRangeFromAnchor(anchor: Date): {
  days: string[];
  startISO: string;
  endISO: string;
} {
  const day = anchor.getDay();
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToMonday);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    days.push(toLocalISODate(d));
  }
  return { days, startISO: days[0], endISO: days[6] };
}

function formatDateShortWithYear(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatDateLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.toLocaleDateString(undefined, { day: "2-digit" });
  const mon = date.toLocaleDateString(undefined, { month: "short" });
  return `${day} ${mon}`;
}

function formatDayName(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date
    .toLocaleDateString(undefined, {
      weekday: "short",
    })
    .toUpperCase();
}

type DateRangeFilter = "today" | "this_week" | "this_month" | "custom";

export default function CoordinatorTimesheetPage() {
  const { user } = useUser();
  const [currentAnchor, setCurrentAnchor] = useState<Date>(new Date());

  const { days, startISO, endISO } = useMemo(
    () => getWeekRangeFromAnchor(currentAnchor),
    [currentAnchor]
  );
  const todayISO = toLocalISODate(new Date());

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      Promise.all([
        fetchTasksAction(),
        fetchProjectsAction(),
        fetchUsersAction(),
      ]).then(([t, p, u]) => {
        setTasks(t);
        setProjects(p);
        setUsers(u);
        setIsLoading(false);
      }).catch((err) => {
        console.error("Failed to load coordinator timesheet data:", err);
        setIsLoading(false);
      });
    }
  }, [user]);

  // Coordinated Projects
  const coordinatedProjects = useMemo(() => {
    if (!user) return [];
    return projects.filter((p) => p.coordinatorId === user.id);
  }, [projects, user]);

  const coordinatedProjectIds = useMemo(() => {
    return new Set(coordinatedProjects.map((p) => p.id));
  }, [coordinatedProjects]);

  const projectsById = useMemo(() => {
    return Object.fromEntries(coordinatedProjects.map((p) => [p.id, p]));
  }, [coordinatedProjects]);

  const employeesById = useMemo(() => getEmployeesById(users), [users]);

  // Tasks in coordinated projects
  const coordinatedTasks = useMemo(() => {
    return tasks.filter((t) => coordinatedProjectIds.has(t.projectId));
  }, [tasks, coordinatedProjectIds]);

  const [projectFilter, setProjectFilter] = useState<number | "all">("all");
  const [employeeFilter, setEmployeeFilter] = useState<number | "all">("all");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [dateRangeFilter, setDateRangeFilter] =
    useState<DateRangeFilter>("this_week");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [exportFormat, setExportFormat] = useState<"csv" | "xlsx" | "pdf">(
    "csv"
  );

  const { rangeStart, rangeEnd } = useMemo(() => {
    const now = new Date();
    if (dateRangeFilter === "today") {
      const iso = toLocalISODate(now);
      return { rangeStart: iso, rangeEnd: iso };
    }
    if (dateRangeFilter === "this_month") {
      const y = now.getFullYear();
      const m = now.getMonth();
      const start = toLocalISODate(new Date(y, m, 1));
      const end = toLocalISODate(new Date(y, m + 1, 0));
      return { rangeStart: start, rangeEnd: end };
    }
    if (dateRangeFilter === "custom" && customStart && customEnd) {
      return { rangeStart: customStart, rangeEnd: customEnd };
    }
    return { rangeStart: startISO, rangeEnd: endISO };
  }, [dateRangeFilter, customStart, customEnd, startISO, endISO]);

  const rawRangeTasks: Task[] = useMemo(
    () => coordinatedTasks.filter((t) => {
      const taskStart = t.startDate || t.date || t.createdAt;
      if (taskStart && taskStart > rangeEnd) return false;
      if (t.status !== "Completed") return true;
      if (t.date >= rangeStart && t.date <= rangeEnd && t.workedHours > 0) return true;
      return t.dueDate ? t.dueDate >= rangeStart : (t.date >= rangeStart && t.date <= rangeEnd);
    }),
    [coordinatedTasks, rangeStart, rangeEnd]
  );

  const rangeTasks: Task[] = useMemo(
    () =>
      rawRangeTasks.filter((t) => {
        if (projectFilter !== "all" && t.projectId !== projectFilter) return false;
        if (
          employeeFilter !== "all" &&
          !t.assigneeIds.includes(employeeFilter)
        ) {
          return false;
        }
        if (dateFilter && t.date !== dateFilter) return false;
        return true;
      }),
    [rawRangeTasks, projectFilter, employeeFilter, dateFilter]
  );

  const weekTasks = useMemo(
    () => rangeTasks.filter((t) => {
      const taskStart = t.startDate || t.date || t.createdAt;
      if (taskStart && taskStart > endISO) return false;
      if (t.status !== "Completed") return true;
      if (t.date >= startISO && t.date <= endISO && t.workedHours > 0) return true;
      return t.dueDate ? t.dueDate >= startISO : (t.date >= startISO && t.date <= endISO);
    }),
    [rangeTasks, startISO, endISO]
  );

  const getTaskGroupKey = (t: Task) => `${t.projectId}::${t.name}::${[...(t.assigneeIds || [])].sort().join(",")}`;

  const displayTasks = useMemo(() => {
    const groups: Record<string, Task> = {};
    weekTasks.forEach((t) => {
      const gKey = getTaskGroupKey(t);
      if (!groups[gKey]) {
        groups[gKey] = t;
      }
    });
    return groups;
  }, [weekTasks]);

  const hoursByTaskDay: Record<string, Record<string, number>> = {};
  for (const t of weekTasks) {
    const gKey = getTaskGroupKey(t);
    if (!hoursByTaskDay[gKey]) hoursByTaskDay[gKey] = {};
    if (t.date >= startISO && t.date <= endISO) {
      hoursByTaskDay[gKey][t.date] =
        (hoursByTaskDay[gKey][t.date] ?? 0) + t.workedHours;
    }
  }

  const totalWorkedToday = rangeTasks
    .filter((t) => t.date === todayISO)
    .reduce((sum, t) => sum + t.workedHours, 0);

  const totalWorkedRange = rangeTasks
    .filter((t) => t.date >= rangeStart && t.date <= rangeEnd)
    .reduce(
      (sum, t) => sum + t.workedHours,
      0
    );
  const billableHours = rangeTasks
    .filter((t) => t.billingType === "billable" && t.date >= rangeStart && t.date <= rangeEnd)
    .reduce((sum, t) => sum + t.workedHours, 0);

  const nonBillableHours = rangeTasks
    .filter((t) => t.billingType === "non-billable" && t.date >= rangeStart && t.date <= rangeEnd)
    .reduce((sum, t) => sum + t.workedHours, 0);

  const tasksByGroup = useMemo(() => {
    return Object.entries(displayTasks).sort((a, b) => b[1].id - a[1].id);
  }, [displayTasks]);

  const exportRows = useMemo(
    () =>
      rangeTasks.map((t) => {
        const assignees = t.assigneeIds
          .map((id) => employeesById[id]?.name)
          .filter(Boolean)
          .join(", ");
        return {
          Date: t.date,
          Project: t.projectName,
          Task: t.name,
          Status: t.status,
          Assignees: assignees,
          WorkedHours: t.workedHours.toFixed(2),
          BillingType: t.billingType,
          Description: t.description ?? "",
        };
      }),
    [rangeTasks, employeesById]
  );

  const handleExportCSV = () => {
    if (exportRows.length === 0) {
      toast.error("No data to export for current filters.");
      return;
    }
    const header = Object.keys(exportRows[0]);
    const rows = exportRows.map((row) => header.map((key) => (row as any)[key]));
    const csv = [header, ...rows]
      .map((r) =>
        r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `timesheet_${rangeStart}_${rangeEnd}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportXLSX = () => {
    if (exportRows.length === 0) {
      toast.error("No data to export for current filters.");
      return;
    }
    toast.error("XLSX export: connect SheetJS here using exportRows.");
  };

  const handleExportPDF = () => {
    if (exportRows.length === 0) {
      toast.error("No data to export for current filters.");
      return;
    }
    toast.error("PDF export: connect jsPDF + autotable here using exportRows.");
  };

  const handleExport = () => {
    if (exportFormat === "csv") handleExportCSV();
    else if (exportFormat === "xlsx") handleExportXLSX();
    else handleExportPDF();
  };

  const formatAssignees = (assigneeIds: number[]) => {
    if (!assigneeIds || assigneeIds.length === 0) return "-";
    const names = assigneeIds
      .map((id) => employeesById[id]?.name)
      .filter(Boolean) as string[];
    if (names.length === 0) return "-";
    if (names.length === 1) return names[0];
    if (names.length === 2) return names.join(", ");
    return `${names[0]}, ${names[1]} +${names.length - 2} more`;
  };

  const projectOptions = coordinatedProjects;
  const employeeOptions = useMemo(() => {
    const map: Record<number, User> = {};
    const employees = users.filter((u) => u.role ? u.role.split(",").includes("employee") : false);
    coordinatedTasks.forEach((task) => {
      task.assigneeIds?.forEach((id) => {
        const emp = employees.find((e) => e.id === id);
        if (emp) {
          map[id] = emp;
        }
      });
    });
    return Object.values(map);
  }, [users, coordinatedTasks]);

  const goPrevWeek = () => {
    const d = new Date(currentAnchor);
    d.setDate(d.getDate() - 7);
    setCurrentAnchor(d);
  };

  const goNextWeek = () => {
    const d = new Date(currentAnchor);
    d.setDate(d.getDate() + 7);
    setCurrentAnchor(d);
  };

  const handleExactDateChange = (value: string) => {
    setDateFilter(value);
    if (value) {
      const d = new Date(value);
      setCurrentAnchor(d);
    }
  };

  const handleCustomStartChange = (value: string) => {
    setCustomStart(value);
    if (value) {
      const d = new Date(value);
      setCurrentAnchor(d);
    }
  };

  const handleDateRangeFilterChange = (value: DateRangeFilter) => {
    setDateRangeFilter(value);
    if (value === "this_week") {
      setCurrentAnchor(new Date());
    } else if (value === "today") {
      setCurrentAnchor(new Date());
    } else if (value === "custom" && customStart) {
      setCurrentAnchor(new Date(customStart));
    }
  };

  const handleClearFilters = () => {
    setProjectFilter("all");
    setEmployeeFilter("all");
    setDateFilter("");
    setDateRangeFilter("this_week");
    setCustomStart("");
    setCustomEnd("");
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading timesheet...
      </main>
    );
  }

  const hasAnyTasksThisWeek = tasksByGroup.length > 0;

  return (
    <main className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary-500/10 text-primary-500">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Timesheet</h1>
            <p className="text-sm text-muted">
              Weekly hours logged on coordinated projects with flexible filters and export options.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                {formatDateShortWithYear(startISO)} – {formatDateShortWithYear(endISO)}
              </span>
              <div className="relative">
                <input
                  type="date"
                  value={startISO}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const selectedDate = new Date(e.target.value);
                    setCurrentAnchor(selectedDate);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  aria-label="Select week date"
                />
                <div className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted hover:bg-card cursor-pointer pointer-events-none">
                  <Calendar className="h-3.5 w-3.5" />
                </div>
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
      </div>

      {/* Filters */}
      <section className="rounded-2xl border border-border bg-card px-4 py-3 text-xs space-y-3">
        <div className="flex items-center gap-2 text-foreground">
          <Filter className="h-4 w-4 text-emerald-500" />
          <span className="font-semibold text-sm">Filters</span>
          <span className="text-[11px] text-muted">
            Narrow down by project, employee, and date range before exporting.
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          {/* Project filter */}
          <div className="space-y-1">
            <label className="flex items-center gap-1 text-[11px] font-medium text-foreground">
              <Briefcase className="h-3.5 w-3.5 text-emerald-500" />
              Project
            </label>
            <select
              value={projectFilter === "all" ? "" : String(projectFilter)}
              onChange={(e) =>
                setProjectFilter(e.target.value === "" ? "all" : Number(e.target.value))
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="">All projects</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Employee filter */}
          <div className="space-y-1">
            <label className="flex items-center gap-1 text-[11px] font-medium text-foreground">
              <Users className="h-3.5 w-3.5 text-emerald-500" />
              Employee
            </label>
            <select
              value={employeeFilter === "all" ? "" : String(employeeFilter)}
              onChange={(e) =>
                setEmployeeFilter(e.target.value === "" ? "all" : Number(e.target.value))
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="">All employees</option>
              {employeeOptions.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date range filter */}
          <div className="space-y-1">
            <label className="flex items-center gap-1 text-[11px] font-medium text-foreground">
              <CalendarRange className="h-3.5 w-3.5 text-emerald-500" />
              Date range
            </label>
            <select
              value={dateRangeFilter}
              onChange={(e) =>
                handleDateRangeFilterChange(e.target.value as DateRangeFilter)
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="today">Today</option>
              <option value="this_week">This week</option>
              <option value="this_month">This month</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {/* Exact date */}
          <div className="space-y-1">
            <label className="flex items-center gap-1 text-[11px] font-medium text-foreground">
              <CalendarRange className="h-3.5 w-3.5 text-emerald-500" />
              Exact date (optional)
            </label>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => handleExactDateChange(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {dateRangeFilter === "custom" && (
          <div className="grid gap-3 sm:grid-cols-2 pt-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-foreground text-xs">From</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => handleCustomStartChange(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-foreground text-xs">To</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
              />
            </div>
          </div>
        )}

        {(projectFilter !== "all" ||
          employeeFilter !== "all" ||
          dateFilter ||
          dateRangeFilter !== "this_week" ||
          customStart ||
          customEnd) && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-1 text-[11px] text-emerald-500 hover:underline"
          >
            Clear filters
          </button>
        )}
      </section>

      {/* Stats */}
      <section className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-primary-500">
            <Clock4 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-muted mb-1 font-medium text-xs">Worked Today</p>
            <p className="text-xl font-semibold">{totalWorkedToday.toFixed(2)} h</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-primary-500">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <p className="text-muted mb-1 font-medium text-xs">Total Range Hours</p>
            <p className="text-xl font-semibold">{totalWorkedRange.toFixed(2)} h</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-primary-500">
            <BadgeDollarSign className="h-4 w-4" />
          </div>
          <div>
            <p className="text-muted mb-1 font-medium text-xs">Billable Hours</p>
            <p className="text-xl font-semibold">{billableHours.toFixed(2)} h</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-muted">
            <BadgeDollarSign className="h-4 w-4 opacity-60" />
          </div>
          <div>
            <p className="text-muted mb-1 font-medium text-xs">Non‑Billable Hours</p>
            <p className="text-xl font-semibold">{nonBillableHours.toFixed(2)} h</p>
          </div>
        </div>
      </section>

      {/* Export */}
      <section className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 text-xs text-foreground">
          <span>Export as</span>
          <select
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as "csv" | "xlsx" | "pdf")}
            className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
          >
            <option value="csv">CSV</option>
            <option value="xlsx">XLSX</option>
            <option value="pdf">PDF</option>
          </select>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          <span>Export filtered data</span>
        </button>
        <span className="text-[11px] text-muted">
          {exportRows.length} rows will be exported based on current filters and date range.
        </span>
      </section>

      {/* Weekly grid */}
      <section className="rounded-2xl border border-border bg-card overflow-visible">
        <div className="border-b border-border px-4 py-2 bg-background/60 flex justify-between items-center">
          <span className="text-xs text-muted">Weekly timesheet log.</span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium w-64">Project – Task</th>
                {days.map((iso) => {
                  const isToday = iso === todayISO;
                  return (
                    <th
                      key={iso}
                      className={`px-3 py-3 text-center transition-colors ${
                        isToday
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border-b-2 border-emerald-500"
                          : "font-medium text-muted"
                      }`}
                    >
                      <div>{formatDayName(iso)}</div>
                      <div className={`text-[11px] mt-0.5 ${
                        isToday
                          ? "text-emerald-600/90 dark:text-emerald-400/90 font-semibold"
                          : "text-muted"
                      }`}>
                        {formatDateLabel(iso)}
                      </div>
                    </th>
                  );
                })}
                <th className="px-4 py-3 font-medium text-right w-20">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {tasksByGroup.map(([gKey, task]) => (
                <tr key={gKey}>
                  <td className="px-4 py-3">
                    <p className="text-foreground font-medium">{task.name}</p>
                    <p className="text-[11px] text-muted inline-flex items-center gap-1 flex-wrap">
                      <span>{projectsById[task.projectId]?.name ?? task.projectName}</span>
                      <span className="h-1 w-1 rounded-full bg-border" />
                      <span>{task.status}</span>
                      <span className="h-1 w-1 rounded-full bg-border" />
                      <span>{formatAssignees(task.assigneeIds)}</span>
                      <span className="h-1 w-1 rounded-full bg-border" />
                      <span>{task.billingType === "billable" ? "Billable" : "Non‑billable"}</span>
                    </p>
                  </td>
                  {days.map((iso) => {
                    const isToday = iso === todayISO;
                    const hours = hoursByTaskDay[gKey]?.[iso] ?? 0;
                    return (
                      <td
                        key={iso}
                        className={`px-3 py-3 text-center text-foreground transition-colors ${
                          isToday ? "bg-emerald-500/[0.04] dark:bg-emerald-500/[0.07]" : ""
                        }`}
                      >
                        {hours > 0 ? (
                          <span className={isToday ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""}>
                            {hours.toFixed(2)}
                          </span>
                        ) : (
                          <span className={isToday ? "text-muted-foreground font-medium" : "text-muted/60"}>
                            0.00
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right text-foreground font-medium">
                    {Object.values(hoursByTaskDay[gKey] || {})
                      .reduce((sum, h) => sum + h, 0)
                      .toFixed(2)}
                  </td>
                </tr>
              ))}

              {!hasAnyTasksThisWeek && (
                <tr>
                  <td
                    className="px-4 py-6 text-center text-xs text-muted"
                    colSpan={days.length + 2}
                  >
                    No tasks found
                  </td>
                </tr>
              )}
            </tbody>

            {tasksByGroup.length > 0 && (
              <tfoot className="bg-background/80 border-t border-border text-xs text-muted">
                <tr>
                  <td className="px-4 py-3 font-medium">TOTAL HOURS</td>
                  {days.map((iso) => {
                    const isToday = iso === todayISO;
                    const dayTotal = tasksByGroup.reduce((sum, [gKey, task]) => {
                      const h = hoursByTaskDay[gKey]?.[iso] ?? 0;
                      return sum + h;
                    }, 0);
                    return (
                      <td
                        key={iso}
                        className={`px-3 py-3 text-center transition-colors ${
                          isToday
                            ? "bg-emerald-500/10 font-bold text-emerald-600 dark:text-emerald-400"
                            : ""
                        }`}
                      >
                        {dayTotal.toFixed(2)}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right font-semibold text-foreground">
                    {Object.values(hoursByTaskDay)
                      .reduce((sumTask, dayMap) => {
                        const taskTotal = Object.values(dayMap).reduce((s, h) => s + h, 0);
                        return sumTask + taskTotal;
                      }, 0)
                      .toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </main>
  );
}
