"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { 
  ArrowLeft, 
  FolderKanban, 
  Calendar, 
  Users, 
  Clock, 
  CheckCircle2, 
  Building2,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchClientsAction, fetchProjectsAction, fetchTasksAction, fetchUsersAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Client, Project, Task } from "@/types";

function ProjectBillingBadge({ billingType }: { billingType?: string | null }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border";
  if (billingType === "hourly") {
    return (
      <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>
        Per hour
      </span>
    );
  }
  if (billingType === "fixed") {
    return (
      <span className={`${base} bg-purple-500/10 text-purple-500 border-purple-500/40`}>
        Fixed bid
      </span>
    );
  }
  if (billingType === "non-billable") {
    return (
      <span className={`${base} bg-zinc-500/10 text-zinc-400 border-zinc-500/40`}>
        Non-Billable
      </span>
    );
  }
  return (
    <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>
      Per hour
    </span>
  );
}

type ProjectRowDetail = {
  id: number;
  name: string;
  code: string;
  status: string;
  billingType?: string | null;
  assignedEmployeesList: string;
  assignedEmployeesCount: number;
  totalTasksCount: number;
  totalWorkedHours: number;
  totalEstHours: number;
  pendingHours: number;
};

export default function ClientProjectDetailsPage() {
  const params = useParams();
  const clientId = Number(params?.id);

  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Date range states (default to 1st of current month to current date)
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Initialize date range on client-side mount
  useEffect(() => {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const formatDateString = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    setStartDate(formatDateString(firstOfMonth));
    setEndDate(formatDateString(now));
  }, []);

  useEffect(() => {
    Promise.all([
      fetchClientsAction(),
      fetchProjectsAction(),
      fetchTasksAction(),
      fetchUsersAction()
    ])
      .then(([c, p, t, u]) => {
        setClients(c);
        setProjects(p as Project[]);
        setTasks(t as Task[]);
        setUsers(u);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching client details:", err);
        toast.error("Failed to load details data.");
        setIsLoading(false);
      });
  }, []);

  // Find the selected client
  const client = useMemo(() => {
    if (clients.length === 0 || !clientId) return null;
    return clients.find((c) => c.id === clientId);
  }, [clients, clientId]);

  // Map users by ID for quick name lookup
  const userMap = useMemo(() => {
    const map = new Map<number, any>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  // Compute all projects and date-filtered metrics for this client
  const clientProjectsData = useMemo<ProjectRowDetail[]>(() => {
    if (projects.length === 0 || !clientId || !startDate || !endDate) return [];

    const filteredProjects = projects.filter((p) => p.clientId === clientId);

    return filteredProjects.map((proj) => {
      // Find tasks belonging to this project
      const projectTasks = tasks.filter((t) => t.projectId === proj.id);

      // Collect all unique assigned employees on this project
      const assignedIds = new Set<number>();
      if (proj.managerId) assignedIds.add(proj.managerId);
      if (proj.teamLeadId) assignedIds.add(proj.teamLeadId);
      if (proj.coordinatorId) assignedIds.add(proj.coordinatorId);
      if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds)) {
        proj.teamMemberIds.forEach((id: number) => assignedIds.add(id));
      }

      const employeeNames = Array.from(assignedIds)
        .map((id) => userMap.get(id))
        .filter(Boolean)
        .map((u) => u.name || `${u.firstName || ""} ${u.lastName || ""}`.trim());

      const formatEmployeeDisplayName = (fullName: string) => {
        if (!fullName) return "";
        const parts = fullName.trim().split(/\s+/);
        if (parts.length > 1) {
          const firstName = parts[0];
          const lastName = parts[parts.length - 1];
          const lastInitial = lastName.charAt(0).toUpperCase();
          return `${firstName} ${lastInitial}.`;
        }
        return fullName;
      };

      const assignedEmployeesCount = employeeNames.length;
      let assignedEmployeesList = "-";
      if (assignedEmployeesCount > 0) {
        const firstFormatted = formatEmployeeDisplayName(employeeNames[0]);
        if (assignedEmployeesCount === 1) {
          assignedEmployeesList = firstFormatted;
        } else {
          assignedEmployeesList = `${firstFormatted} + (${assignedEmployeesCount - 1})`;
        }
      }

      // Filter tasks by date range
      const tasksInRange = projectTasks.filter((t) => {
        const tDate = t.date;
        if (!tDate) return false;
        return tDate >= startDate && tDate <= endDate;
      });

      // Total unique tasks in the range
      const totalTasksCount = new Set(tasksInRange.map(t => `${t.projectId}-${t.name}`)).size;

      // Total hours spent in the range
      const totalWorkedHours = tasksInRange.reduce((sum, t) => sum + (t.workedHours || 0), 0);

      // Total estimated hours for tasks in that project in the range
      const totalEstHours = tasksInRange.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);

      // Pending hours: total est. hours in range - total worked hours in range, allowing negative values
      const pendingHours = totalEstHours - totalWorkedHours;

      return {
        id: proj.id,
        name: proj.name,
        code: proj.code,
        status: proj.status,
        billingType: proj.billingType || "hourly",
        assignedEmployeesList,
        assignedEmployeesCount,
        totalTasksCount,
        totalWorkedHours,
        totalEstHours,
        pendingHours,
      };
    });
  }, [projects, tasks, userMap, clientId, startDate, endDate]);

  // Overall client total worked hours sum
  const clientTotalWorkedHours = useMemo(() => {
    return clientProjectsData.reduce((sum, p) => sum + (p.totalWorkedHours || 0), 0);
  }, [clientProjectsData]);

  // Sorting & Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "code", direction: "asc" });
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterBillingTypes, setActiveFilterBillingTypes] = useState<Set<string> | null>(null);
  const [activeFilterEmployees, setActiveFilterEmployees] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const billingTypeFilterRef = useRef<HTMLButtonElement>(null);
  const employeeFilterRef = useRef<HTMLButtonElement>(null);

  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "Completed", name: "Completed" },
    { id: "On Hold", name: "On Hold" },
  ], []);

  const billingTypeOptions = useMemo(() => [
    { id: "hourly", name: "Per hour" },
    { id: "fixed", name: "Fixed bid" },
    { id: "non-billable", name: "Non-Billable" },
  ], []);

  const employeeOptions = useMemo(() => {
    const assignedIds = new Set<number>();
    projects.filter((p) => p.clientId === clientId).forEach((proj) => {
      if (proj.managerId) assignedIds.add(proj.managerId);
      if (proj.teamLeadId) assignedIds.add(proj.teamLeadId);
      if (proj.coordinatorId) assignedIds.add(proj.coordinatorId);
      if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds)) {
        proj.teamMemberIds.forEach((id: number) => assignedIds.add(id));
      }
    });
    return Array.from(assignedIds)
      .map((id) => userMap.get(id))
      .filter(Boolean)
      .map((u) => ({ id: u.name, name: u.name }));
  }, [projects, clientId, userMap]);

  const displayedProjects = useMemo(() => {
    let items = clientProjectsData;

    if (activeFilterStatuses) {
      items = items.filter((p) => activeFilterStatuses.has(p.status));
    }
    if (activeFilterBillingTypes) {
      items = items.filter((p) => activeFilterBillingTypes.has(p.billingType || "hourly"));
    }
    if (activeFilterEmployees) {
      items = items.filter((p) => {
        const proj = projects.find((proj) => proj.id === p.id);
        if (!proj) return false;
        const assignedIds = new Set<number>();
        if (proj.managerId) assignedIds.add(proj.managerId);
        if (proj.teamLeadId) assignedIds.add(proj.teamLeadId);
        if (proj.coordinatorId) assignedIds.add(proj.coordinatorId);
        if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds)) {
          proj.teamMemberIds.forEach((id: number) => assignedIds.add(id));
        }
        const empNames = Array.from(assignedIds).map((id) => userMap.get(id)?.name).filter(Boolean);
        return empNames.some((name) => activeFilterEmployees.has(name));
      });
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = (a as any)[sortConfig.key];
        let bVal: any = (b as any)[sortConfig.key];

        if (typeof aVal === "string") {
          aVal = aVal.toLowerCase();
          bVal = (bVal || "").toLowerCase();
        } else if (typeof aVal === "number") {
          aVal = aVal || 0;
          bVal = bVal || 0;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [clientProjectsData, activeFilterStatuses, activeFilterEmployees, sortConfig, projects, userMap]);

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

  if (isLoading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <p className="text-sm text-muted">Loading client details...</p>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/reports/clients-projects"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted font-medium">Client not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Back Link */}
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/reports/clients-projects"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {client.name}
              </h1>
              <p className="text-sm text-muted">
                Detailed project allocations, completed tasks, and worked hours.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <span className="bg-card border border-border px-3 py-1.5 rounded-lg">
              Total Projects: <strong className="text-foreground">{clientProjectsData.length}</strong>
            </span>
            <span className="bg-card border border-border px-3 py-1.5 rounded-lg">
              Total Worked Hours: <strong className="text-foreground">{clientTotalWorkedHours.toFixed(2)}h</strong>
            </span>
            <span className="bg-card border border-border px-3 py-1.5 rounded-lg flex items-center gap-1">
              Status: 
              <strong className={`px-1.5 py-0.5 rounded text-[10px] uppercase border ${
                client.status === "Active"
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-500 border-rose-500/30"
              }`}>
                {client.status}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="h-4.5 w-4.5 text-emerald-500" />
          <h2 className="text-sm font-semibold text-foreground">Filter Hours & Completed Tasks by Date Range</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Start Date */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted font-medium">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
          {/* End Date */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted font-medium">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
        </div>
      </div>

      {/* Projects List Table */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <FolderKanban className="h-4.5 w-4.5 text-emerald-500" />
          Projects List
        </h2>

        {clientProjectsData.length > 0 ? (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs sm:text-sm">
                <thead className="bg-background/80 text-muted border-b border-border">
                  <tr>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("code")}
                    >
                      <div className="flex items-center gap-1">
                        Project Code <SortIcon column="code" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("name")}
                    >
                      <div className="flex items-center gap-1">
                        Project Name <SortIcon column="name" />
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
                      onClick={() => handleSort("billingType")}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          Billing Type <SortIcon column="billingType" />
                        </div>
                        <button
                          ref={billingTypeFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "billingType" ? null : "billingType");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterBillingTypes !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("assignedEmployeesList")}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          Assigned Employees <SortIcon column="assignedEmployeesList" />
                        </div>
                        <button
                          ref={employeeFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "employee" ? null : "employee");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterEmployees !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("totalTasksCount")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Total Tasks <SortIcon column="totalTasksCount" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("totalEstHours")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Total Est. Hours <SortIcon column="totalEstHours" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("totalWorkedHours")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Total Worked Hours <SortIcon column="totalWorkedHours" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("pendingHours")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        Pending Hours <SortIcon column="pendingHours" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {displayedProjects.map((project) => (
                    <tr key={project.id} className="hover:bg-background/40">
                      <td className="px-4 py-3">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-muted px-2 py-0.5 bg-background border border-border rounded">
                          {project.code}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-foreground font-semibold">
                        <Link 
                          href={`/admin/projects/${project.id}`}
                          className="hover:underline hover:text-emerald-500 transition-colors"
                        >
                          {project.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                            project.status === "Active"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                              : project.status === "Completed"
                              ? "bg-sky-500/10 text-sky-500 border-sky-500/30"
                              : "bg-amber-500/10 text-amber-500 border-amber-500/30"
                          }`}
                        >
                          {project.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ProjectBillingBadge billingType={project.billingType} />
                      </td>
                      <td className="px-4 py-3 text-muted text-xs break-all max-w-xs sm:max-w-sm">
                        {project.assignedEmployeesList}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <Link 
                          href={`/admin/reports/project-tasks/${project.id}`}
                          className="flex items-center justify-center gap-1 text-emerald-500 hover:text-emerald-400 underline transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{project.totalTasksCount}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1 text-foreground">
                          <Clock className="h-3.5 w-3.5 text-sky-500" />
                          <span>{project.totalEstHours.toFixed(2)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1 text-foreground">
                          <Clock className="h-3.5 w-3.5 text-muted" />
                          <span>{project.totalWorkedHours.toFixed(2)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        <div className="flex items-center justify-center gap-1 text-foreground">
                          <Clock className="h-3.5 w-3.5 text-amber-500" />
                          <span>{project.pendingHours.toFixed(2)}h</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-12 text-center flex flex-col items-center justify-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-border text-muted">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">No projects found</p>
              <p className="text-xs text-muted mt-1">This client does not have any projects registered.</p>
            </div>
          </div>
        )}
      </div>

      {/* Column Filter Dropdowns */}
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
        title="Filter by Billing Type"
        options={billingTypeOptions}
        activeSelection={activeFilterBillingTypes}
        onApply={(sel) => setActiveFilterBillingTypes(sel as Set<string> | null)}
        triggerRef={billingTypeFilterRef}
        isOpen={openFilterColumn === "billingType"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Employee"
        options={employeeOptions}
        activeSelection={activeFilterEmployees}
        onApply={(sel) => setActiveFilterEmployees(sel as Set<string> | null)}
        triggerRef={employeeFilterRef}
        isOpen={openFilterColumn === "employee"}
        onClose={() => setOpenFilterColumn(null)}
      />
    </div>
  );
}
