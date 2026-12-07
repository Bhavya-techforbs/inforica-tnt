"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Search, 
  ClipboardList,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchProjectsAction, fetchTasksAction, getCurrentUserAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Project, Task } from "@/types";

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

type ProjectRowData = {
  projectId: number;
  projectCode: string;
  projectName: string;
  clientName: string;
  billingType?: string | null;
  projectStatus: string;
  totalTasksCount: number;
  totalWorkedHours: number;
};

export default function ProjectTasksMasterReport() {
  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search input state
  const [searchTerm, setSearchTerm] = useState("");

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "projectName", direction: "asc" });
  const [activeFilterClients, setActiveFilterClients] = useState<Set<string> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterBillingTypes, setActiveFilterBillingTypes] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const clientFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const billingTypeFilterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    async function loadSession() {
      try {
        const session = await getCurrentUserAction();
        if (session) {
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

  useEffect(() => {
    Promise.all([fetchProjectsAction(), fetchTasksAction()])
      .then(([p, t]) => {
        setProjects(p as Project[]);
        setTasks(t as Task[]);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error loading project-tasks master report data:", err);
        toast.error("Failed to load report data.");
        setIsLoading(false);
      });
  }, []);

  // Filter projects to only those the employee is assigned to
  const employeeProjects = useMemo(() => {
    if (currentEmployeeId === null) return [];
    return projects.filter((p) =>
      (p.teamMemberIds && p.teamMemberIds.includes(currentEmployeeId)) ||
      p.teamLeadId === currentEmployeeId ||
      p.managerId === currentEmployeeId ||
      p.coordinatorId === currentEmployeeId
    );
  }, [projects, currentEmployeeId]);

  // Compute master rows based on the employee's own tasks in those projects
  const projectRows = useMemo<ProjectRowData[]>(() => {
    if (employeeProjects.length === 0 || currentEmployeeId === null) return [];

    return employeeProjects.map((proj) => {
      // Filter tasks to only those in the project AND assigned to currentEmployeeId
      const projectTasks = tasks.filter(
        (t) => t.projectId === proj.id && t.assigneeIds.includes(currentEmployeeId)
      );
      const totalTasksCount = new Set(projectTasks.map((t) => t.name)).size;
      const totalWorkedHours = projectTasks.reduce((sum, t) => sum + (t.workedHours || 0), 0);

      return {
        projectId: proj.id,
        projectCode: proj.code,
        projectName: proj.name,
        clientName: proj.clientName || "-",
        billingType: proj.billingType || "hourly",
        projectStatus: proj.status,
        totalTasksCount,
        totalWorkedHours,
      };
    });
  }, [employeeProjects, tasks, currentEmployeeId]);

  const clientOptions = useMemo(() => {
    const clients = new Set(projectRows.map((p) => p.clientName).filter((c) => c && c !== "-"));
    return Array.from(clients).map((name) => ({ id: name, name }));
  }, [projectRows]);

  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "On Hold", name: "On Hold" },
    { id: "Completed", name: "Completed" },
  ], []);

  const billingTypeOptions = useMemo(() => [
    { id: "hourly", name: "Per hour" },
    { id: "fixed", name: "Fixed bid" },
    { id: "non-billable", name: "Non-Billable" },
  ], []);

  // Filtered and Sorted rows
  const displayedRows = useMemo(() => {
    let items = projectRows.filter((row) => {
      return (
        row.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.projectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (row.billingType || "").toLowerCase().includes(searchTerm.toLowerCase())
      );
    });

    if (activeFilterClients) {
      items = items.filter((row) => activeFilterClients.has(row.clientName));
    }
    if (activeFilterStatuses) {
      items = items.filter((row) => activeFilterStatuses.has(row.projectStatus));
    }
    if (activeFilterBillingTypes) {
      items = items.filter((row) => activeFilterBillingTypes.has(row.billingType || "hourly"));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "projectCode") {
          aVal = a.projectCode.toLowerCase();
          bVal = b.projectCode.toLowerCase();
        } else if (sortConfig.key === "projectName") {
          aVal = a.projectName.toLowerCase();
          bVal = b.projectName.toLowerCase();
        } else if (sortConfig.key === "clientName") {
          aVal = a.clientName.toLowerCase();
          bVal = b.clientName.toLowerCase();
        } else if (sortConfig.key === "billingType") {
          aVal = (a.billingType || "").toLowerCase();
          bVal = (b.billingType || "").toLowerCase();
        } else if (sortConfig.key === "projectStatus") {
          aVal = a.projectStatus.toLowerCase();
          bVal = b.projectStatus.toLowerCase();
        } else if (sortConfig.key === "totalTasksCount") {
          aVal = a.totalTasksCount;
          bVal = b.totalTasksCount;
        } else if (sortConfig.key === "totalWorkedHours") {
          aVal = a.totalWorkedHours;
          bVal = b.totalWorkedHours;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [projectRows, searchTerm, activeFilterClients, activeFilterStatuses, activeFilterBillingTypes, sortConfig]);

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

  const showLoading = isLoading || loadingEmployee;

  return (
    <div className="space-y-6">
      {/* Title & Navigation */}
      <div className="flex flex-col gap-3">
        <Link
          href="/employee/reports"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reports
        </Link>
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Project x Tasks Report
            </h1>
            <p className="text-sm text-muted">
              Project summary with your logged task metrics and direct links to task details.
            </p>
          </div>
        </div>
      </div>

      {/* Search Filter */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="relative max-w-md">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search by project name, code, or client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
          />
        </div>
      </div>

      {/* Master Projects Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-xs text-muted flex items-center justify-between">
          <span>
            Showing <strong className="text-foreground">{displayedRows.length}</strong> projects
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectCode")}
                >
                  <div className="flex items-center gap-1">
                    Project Code <SortIcon column="projectCode" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectName")}
                >
                  <div className="flex items-center gap-1">
                    Project Name <SortIcon column="projectName" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("clientName")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Client Name <SortIcon column="clientName" />
                    </div>
                    <button
                      ref={clientFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "client" ? null : "client");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterClients !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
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
                  onClick={() => handleSort("projectStatus")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Status <SortIcon column="projectStatus" />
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
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("totalTasksCount")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Total Tasks <SortIcon column="totalTasksCount" />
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
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {showLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    Loading report data...
                  </td>
                </tr>
              ) : displayedRows.length > 0 ? (
                displayedRows.map((row) => (
                  <tr key={row.projectId} className="hover:bg-background/40">
                    <td className="px-4 py-3">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-muted px-2 py-0.5 bg-background border border-border rounded">
                        {row.projectCode}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-foreground font-semibold">
                      <Link
                        href={`/employee/projects/${row.projectId}`}
                        className="hover:underline hover:text-emerald-500 transition-colors"
                      >
                        {row.projectName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted text-xs">
                      {row.clientName}
                    </td>
                    <td className="px-4 py-3">
                      <ProjectBillingBadge billingType={row.billingType} />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                          row.projectStatus === "Active"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                            : row.projectStatus === "Completed"
                            ? "bg-sky-500/10 text-sky-500 border-sky-500/30"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/30"
                        }`}
                      >
                        {row.projectStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold">
                      <Link
                        href={`/employee/reports/project-tasks/${row.projectId}`}
                        className="text-emerald-500 hover:text-emerald-400 underline transition-colors"
                      >
                        {row.totalTasksCount}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-center text-foreground font-medium">
                      {row.totalWorkedHours.toFixed(2)}h
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    No projects found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Client"
        options={clientOptions}
        activeSelection={activeFilterClients}
        onApply={(sel) => setActiveFilterClients(sel as Set<string> | null)}
        triggerRef={clientFilterRef}
        isOpen={openFilterColumn === "client"}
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
