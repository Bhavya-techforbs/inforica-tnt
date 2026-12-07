"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { notFound, useParams } from "next/navigation";
import {
  Employee,
  Project,
  Task,
  fetchAdminEmployeesAction,
  fetchProjectsAction,
  fetchTasksAction,
  updateEmployeeProfileAction,
  fetchClientsAction,
} from "@/app/actions";
import { getTaskStatusRank, compareTasksByDefault } from "@/lib/task-utils";
import {
  UserCircle2,
  Briefcase,
  ListChecks,
  Mail,
  BadgeInfo,
  MapPin,
  Building2,
  ToggleRight,
  Clock4,
  ChevronUp,
  ChevronDown,
  Pencil,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import AddEmployeeModal from "@/components/AddEmployeeModal";
import CoordinatorModal from "@/components/CoordinatorModal";
import { toast } from "react-hot-toast";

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

export default function EmployeeDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const employeeId = Number(id);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [viewMode, setViewMode] = useState<"logs" | "summary">("logs");
  const [sortConfig, setSortConfig] = useState<{
    table: "projects" | "tasks";
    key: string;
    direction: "asc" | "desc"
  }>({ table: "tasks", key: "date", direction: "desc" });
  const [isLoading, setIsLoading] = useState(true);
  const [clients, setClients] = useState<any[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Date range states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [tempStart, setTempStart] = useState("");
  const [tempEnd, setTempEnd] = useState("");
  const dateRangeRef = useRef<HTMLDivElement>(null);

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

  const loadData = () => {
    Promise.all([
      fetchAdminEmployeesAction(),
      fetchProjectsAction(),
      fetchTasksAction(),
      fetchClientsAction()
    ]).then(([e, p, t, c]) => {
      setEmployees(e);
      setProjects(p);
      setTasks(t);
      setClients(c || []);
      setIsLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveEmployee = async (employeePayload: any) => {
    try {
      let payload = { ...employeePayload };
      
      // If we are editing a coordinator, format role/clientId
      if (employee?.role?.includes("coordinator")) {
        payload = {
          ...employeePayload,
          role: "coordinator",
          clientId: employeePayload.clientId ? parseInt(employeePayload.clientId, 10) : null
        };
      }

      const result = await updateEmployeeProfileAction(employeeId, payload);
      if (result && (result as any).error) {
        toast.error((result as any).error);
        return;
      }
      toast.success("Employee profile updated successfully");
      setIsEditModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to update employee profile");
    }
  };

  const employee = useMemo(() =>
    employees.find((e) => e.id === employeeId),
    [employees, employeeId]
  );

  const employeeProjects = useMemo(() => {
    let items = projects.filter((p) => Array.isArray(p.teamMemberIds) && p.teamMemberIds.includes(employeeId));
    if (sortConfig.table === "projects" && sortConfig.key) {
      items.sort((a, b) => {
        const aVal = (a as any)[sortConfig.key];
        const bVal = (b as any)[sortConfig.key];
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [projects, employeeId, sortConfig]);

  const employeeTasks = useMemo(() => {
    let items = tasks.filter((t) => Array.isArray(t.assigneeIds) && t.assigneeIds.includes(employeeId));
    if (startDate && endDate) {
      items = items.filter((t) => t.date && t.date >= startDate && t.date <= endDate);
    }
    if (sortConfig.table === "tasks" && sortConfig.key) {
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
  }, [tasks, employeeId, sortConfig, startDate, endDate]);

  const summarizedTasks = useMemo(() => {
    const groups: Record<string, { task: Task; totalHours: number }> = {};
    employeeTasks.forEach((t) => {
      const key = `${t.projectId}-${t.name}`;
      if (!groups[key]) {
        groups[key] = { task: t, totalHours: 0 };
      }
      groups[key].totalHours += t.workedHours;
    });

    const items = Object.values(groups);
    if (sortConfig.table === "tasks" && sortConfig.key) {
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
  }, [employeeTasks, sortConfig]);

  const handleSort = (table: "projects" | "tasks", key: string) => {
    setSortConfig((prev) => ({
      table,
      key,
      direction: prev.table === table && prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortIcon = ({ table, column }: { table: "projects" | "tasks", column: string }) => {
    if (sortConfig.table !== table || sortConfig.key !== column) return null;
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="h-3 w-3" />
    ) : (
      <ChevronDown className="h-3 w-3" />
    );
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading employee details...
      </main>
    );
  }

  if (!employee) return notFound();

  const detailRows: {
    label: string;
    value: string | number | undefined;
    icon?: React.ReactNode;
  }[] = [
      {
        label: "Name",
        value: employee.name,
        icon: <UserCircle2 className="h-4 w-4 text-emerald-500" />,
      },
      {
        label: "Email",
        value: employee.email,
        icon: <Mail className="h-4 w-4 text-emerald-500" />,
      },
      {
        label: "Code",
        value: employee.code || "N/A",
        icon: <BadgeInfo className="h-4 w-4 text-emerald-500" />,
      },
      {
        label: "Department",
        value: employee.department || "N/A",
        icon: <Building2 className="h-4 w-4 text-emerald-500" />,
      },
      {
        label: "Location",
        value: employee.location || "N/A",
        icon: <MapPin className="h-4 w-4 text-emerald-500" />,
      },
      {
        label: "Status",
        value: employee.status,
        icon: <ToggleRight className="h-4 w-4 text-emerald-500" />,
      },
    ];

  return (
    <main className="space-y-6">
      {/* Header */}
      <header className="flex items-center gap-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <UserCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <span>{employee.name}</span>
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center justify-center p-1 rounded-lg hover:bg-muted text-muted hover:text-foreground transition-colors cursor-pointer"
              title="Edit Profile"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </h1>
          <p className="text-sm text-muted">
            Detailed profile, projects and tasks for this employee.
          </p>
        </div>
      </header>

      {/* Employee details */}
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">
          Employee details
        </h2>
        <dl className="grid gap-3 md:grid-cols-2 text-sm">
          {detailRows.map(
            (row) =>
              row.value !== undefined &&
              row.value !== "" && (
                <div key={row.label} className="flex items-center gap-2">
                  {row.icon}
                  <dt className="text-muted text-xs w-24">{row.label}</dt>
                  <dd className="text-foreground text-sm font-medium">
                    {row.label === "Email" ? (
                      <span className="font-mono text-[11px] sm:text-xs">
                        {row.value}
                      </span>
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              )
          )}
        </dl>
      </section>

      {/* Projects assigned */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-emerald-500">
            <Briefcase className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            Projects assigned
          </h2>
          <span className="text-[11px] text-muted">
            ({employeeProjects.length})
          </span>
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {employeeProjects.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted">
              No projects assigned to this employee.
            </p>
          ) : (
            <table className="min-w-full text-left text-xs sm:text-sm">
              <thead className="bg-background/80 text-muted border-b border-border">
                <tr>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("projects", "name")}
                  >
                    <div className="flex items-center gap-1">
                      Project <SortIcon table="projects" column="name" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("projects", "clientName")}
                  >
                    <div className="flex items-center gap-1">
                      Company Name <SortIcon table="projects" column="clientName" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("projects", "status")}
                  >
                    <div className="flex items-center gap-1">
                      Status <SortIcon table="projects" column="status" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {employeeProjects.map((p) => (
                  <tr key={p.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-foreground">{p.name}</td>
                    <td className="px-4 py-3 text-muted">
                      {p.clientName}
                    </td>
                    <td className="px-4 py-3 text-muted">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Tasks assigned */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background text-emerald-500">
              <ListChecks className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-foreground">
              Tasks assigned
            </h2>
            <span className="text-[11px] text-muted">
              ({employeeTasks.length})
            </span>
          </div>

          {/* Date Range Popover */}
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

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {summarizedTasks.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted">
              No tasks assigned to this employee.
            </p>
          ) : (
            <table className="min-w-full text-left text-xs sm:text-sm">
              <thead className="bg-background/80 text-muted border-b border-border">
                <tr>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("tasks", "name")}
                  >
                    <div className="flex items-center gap-1">
                      Task <SortIcon table="tasks" column="name" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("tasks", "projectName")}
                  >
                    <div className="flex items-center gap-1">
                      Project <SortIcon table="tasks" column="projectName" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("tasks", "status")}
                  >
                    <div className="flex items-center gap-1">
                      Status <SortIcon table="tasks" column="status" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("tasks", "date")}
                  >
                    <div className="flex items-center gap-1">
                      Date <SortIcon table="tasks" column="date" />
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                    onClick={() => handleSort("tasks", "workedHours")}
                  >
                    <div className="flex items-center gap-1">
                      Hours
                      <SortIcon table="tasks" column="workedHours" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {summarizedTasks.map(({ task: t, totalHours }) => (
                  <tr key={`${t.projectId}-${t.name}`} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-foreground">{t.name}</td>
                    <td className="px-4 py-3 text-muted">{t.projectName ?? "-"}</td>
                    <td className="px-4 py-3 text-muted">{t.status}</td>
                    <td className="px-4 py-3 text-muted">{t.dueDate || t.date || "-"}</td>
                    <td className="px-4 py-3 text-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock4 className="h-3.5 w-3.5 text-muted" />
                        {totalHours.toFixed(2)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {employee && isEditModalOpen && (
        /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
        employee.role?.includes("coordinator") ? (
          <CoordinatorModal
            open={isEditModalOpen}
            mode="edit"
            coordinator={employee}
            nextCode={employee.code}
            onClose={() => setIsEditModalOpen(false)}
            onSave={handleSaveEmployee}
            clients={clients}
            showClientField={true}
          />
        ) : (
        */
          <AddEmployeeModal
            open={isEditModalOpen}
            mode="edit"
            employee={employee as any}
            nextCode={employee.code}
            onClose={() => setIsEditModalOpen(false)}
            onSave={handleSaveEmployee}
          />
        /* ) */
      )}
    </main>
  );
}
