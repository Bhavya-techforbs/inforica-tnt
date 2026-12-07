"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Search, 
  FileDown, 
  Users, 
  FolderKanban, 
  Filter, 
  Briefcase,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchProjectsAction, fetchUsersAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";

type ProjectAssignment = {
  projectId: number;
  projectName: string;
  projectCode: string;
  projectStatus: string;
  assignmentRoles: ("Team Member" | "Team Lead" | "Manager")[];
};

type GroupedEmployeeAssignment = {
  employeeId: number;
  employeeName: string;
  employeeRole: string; // The Designation: admin, teamLead, coordinator, employee, etc.
  projects: ProjectAssignment[];
};

export default function EmployeeProjectReport() {
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter and Search states
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "employeeName", direction: "asc" });
  const [activeFilterDesignations, setActiveFilterDesignations] = useState<Set<string> | null>(null);
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterRoles, setActiveFilterRoles] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const designationFilterRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const roleFilterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    Promise.all([fetchUsersAction(), fetchProjectsAction()])
      .then(([u, p]) => {
        setUsers(u);
        setProjects(p);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching data:", err);
        toast.error("Failed to load report data.");
        setIsLoading(false);
      });
  }, []);

  // Compute assignments grouped by employee
  const employeeAssignments = useMemo(() => {
    const list: GroupedEmployeeAssignment[] = [];
    if (projects.length === 0 || users.length === 0) return list;

    // Create a fast lookup for users by ID
    const userMap = new Map<number, any>();
    users.forEach((u) => userMap.set(u.id, u));

    // Map: employeeId -> GroupedEmployeeAssignment
    const employeeMap = new Map<number, GroupedEmployeeAssignment>();

    const addRole = (employee: any, proj: any, role: "Team Member" | "Team Lead" | "Manager") => {
      let entry = employeeMap.get(employee.id);
      if (!entry) {
        entry = {
          employeeId: employee.id,
          employeeName: employee.name,
          employeeRole: employee.role,
          projects: [],
        };
        employeeMap.set(employee.id, entry);
      }

      let projEntry = entry.projects.find((p) => p.projectId === proj.id);
      if (!projEntry) {
        projEntry = {
          projectId: proj.id,
          projectName: proj.name,
          projectCode: proj.code,
          projectStatus: proj.status,
          assignmentRoles: [],
        };
        entry.projects.push(projEntry);
      }
      if (!projEntry.assignmentRoles.includes(role)) {
        projEntry.assignmentRoles.push(role);
      }
    };

    projects.forEach((proj) => {
      // 1. Manager
      if (proj.managerId) {
        const mgr = userMap.get(proj.managerId);
        if (mgr && mgr.role !== "coordinator" && mgr.role !== "client") {
          addRole(mgr, proj, "Manager");
        }
      }

      // 2. Team Lead
      if (proj.teamLeadId) {
        const lead = userMap.get(proj.teamLeadId);
        if (lead && lead.role !== "coordinator" && lead.role !== "client") {
          addRole(lead, proj, "Team Lead");
        }
      }

      // 3. Team Members
      if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds)) {
        proj.teamMemberIds.forEach((memId: number) => {
          const mem = userMap.get(memId);
          if (mem && mem.role !== "coordinator" && mem.role !== "client") {
            addRole(mem, proj, "Team Member");
          }
        });
      }
    });

    employeeMap.forEach((value) => {
      list.push(value);
    });

    return list;
  }, [projects, users]);

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return employeeAssignments.filter((item) => {
      const employeeNameMatches = item.employeeName.toLowerCase().includes(searchTerm.toLowerCase());

      // If search term matches the name and no filters are set, it passes immediately
      if (searchTerm && employeeNameMatches && roleFilter === "All" && statusFilter === "All") {
        return true;
      }

      // Check if there is any project that matches the criteria
      const hasMatchingProject = item.projects.some((p) => {
        const projectSearchMatches = searchTerm
          ? p.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.projectCode.toLowerCase().includes(searchTerm.toLowerCase())
          : true;

        const roleMatches = roleFilter === "All" || p.assignmentRoles.includes(roleFilter as any);
        const statusMatches = statusFilter === "All" || p.projectStatus === statusFilter;

        return projectSearchMatches && roleMatches && statusMatches;
      });

      // General filters check for the employee
      const passesFilters = 
        (roleFilter === "All" || item.projects.some(p => p.assignmentRoles.includes(roleFilter as any))) &&
        (statusFilter === "All" || item.projects.some(p => p.projectStatus === statusFilter));

      if (searchTerm) {
        return (employeeNameMatches && passesFilters) || hasMatchingProject;
      }

      return passesFilters;
    });
  }, [employeeAssignments, searchTerm, roleFilter, statusFilter]);

  const designationOptions = useMemo(() => {
    const roles = new Set(employeeAssignments.map((e) => e.employeeRole).filter(Boolean));
    return Array.from(roles).map((r) => ({ id: r, name: r.charAt(0).toUpperCase() + r.slice(1) }));
  }, [employeeAssignments]);

  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "On Hold", name: "On Hold" },
    { id: "Completed", name: "Completed" },
  ], []);

  const roleOptions = useMemo(() => [
    { id: "Manager", name: "Manager" },
    { id: "Team Lead", name: "Team Lead" },
    { id: "Team Member", name: "Team Member" },
  ], []);

  const displayedAssignments = useMemo(() => {
    let items = filteredAssignments;

    if (activeFilterDesignations) {
      items = items.filter((row) => activeFilterDesignations.has(row.employeeRole));
    }
    if (activeFilterStatuses) {
      items = items.filter((row) => row.projects.some((p) => activeFilterStatuses.has(p.projectStatus)));
    }
    if (activeFilterRoles) {
      items = items.filter((row) => row.projects.some((p) => p.assignmentRoles.some((r) => activeFilterRoles.has(r))));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "employeeName") {
          aVal = a.employeeName.toLowerCase();
          bVal = b.employeeName.toLowerCase();
        } else if (sortConfig.key === "employeeRole") {
          aVal = a.employeeRole.toLowerCase();
          bVal = b.employeeRole.toLowerCase();
        } else if (sortConfig.key === "projectsCount") {
          aVal = a.projects.length;
          bVal = b.projects.length;
        } else if (sortConfig.key === "active") {
          aVal = a.projects.filter((p) => p.projectStatus === "Active").length;
          bVal = b.projects.filter((p) => p.projectStatus === "Active").length;
        } else if (sortConfig.key === "onHold") {
          aVal = a.projects.filter((p) => p.projectStatus === "On Hold").length;
          bVal = b.projects.filter((p) => p.projectStatus === "On Hold").length;
        } else if (sortConfig.key === "completed") {
          aVal = a.projects.filter((p) => p.projectStatus === "Completed").length;
          bVal = b.projects.filter((p) => p.projectStatus === "Completed").length;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [filteredAssignments, activeFilterDesignations, activeFilterStatuses, activeFilterRoles, sortConfig]);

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

  // Export CSV
  const handleExportCSV = () => {
    if (displayedAssignments.length === 0) {
      toast.error("No assignment data to export.");
      return;
    }

    const headers = [
      "Employee Name",
      "Designation",
      "Total Projects",
      "Active Projects",
      "On Hold Projects",
      "Completed Projects",
      "Project Roles"
    ];

    const csvRows = [
      headers.join(","),
      ...displayedAssignments.map((row) => {
        const activeCount = row.projects.filter((p) => p.projectStatus === "Active").length;
        const onHoldCount = row.projects.filter((p) => p.projectStatus === "On Hold").length;
        const completedCount = row.projects.filter((p) => p.projectStatus === "Completed").length;
        const projectRoles = Array.from(new Set(row.projects.flatMap((p) => p.assignmentRoles))).join("; ");

        return [
          `"${row.employeeName.replace(/"/g, '""')}"`,
          `"${row.employeeRole}"`,
          `"${row.projects.length}"`,
          `"${activeCount}"`,
          `"${onHoldCount}"`,
          `"${completedCount}"`,
          `"${projectRoles}"`
        ].join(",");
      }),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `employee_project_assignments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV file exported successfully!");
  };

  return (
    <div className="space-y-6">
      {/* Back link and Page Header */}
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/reports"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reports
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Employee x Project Report
              </h1>
              <p className="text-sm text-muted">
                Complete log of employee project allocations and roles.
              </p>
            </div>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
          >
            <FileDown className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {/* Search bar */}
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Search employee or project"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>

          {/* Role filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted shrink-0" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="All">All Roles in Project</option>
              <option value="Team Member">Team Member</option>
              <option value="Team Lead">Team Lead</option>
              <option value="Manager">Manager</option>
            </select>
          </div>

          {/* Project Status filter */}
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-muted shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="All">All Project Statuses</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-xs text-muted flex items-center justify-between">
          <span>
            Showing <strong className="text-foreground">{displayedAssignments.length}</strong> employees
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("employeeName")}
                >
                  <div className="flex items-center gap-1">
                    Employee Name <SortIcon column="employeeName" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("employeeRole")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Designation <SortIcon column="employeeRole" />
                    </div>
                    <button
                      ref={designationFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "designation" ? null : "designation");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterDesignations !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectsCount")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Total Projects <SortIcon column="projectsCount" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("active")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Active <SortIcon column="active" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("onHold")}
                >
                  <div className="flex items-center justify-center gap-1">
                    On Hold <SortIcon column="onHold" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("completed")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Completed <SortIcon column="completed" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium">
                  <div className="flex items-center gap-2">
                    <span>Project Role/s</span>
                    <button
                      ref={roleFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "role" ? null : "role");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterRoles !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    Loading report data...
                  </td>
                </tr>
              ) : displayedAssignments.length > 0 ? (
                displayedAssignments.map((row) => {
                  const projectCount = row.projects.length;
                  const activeCount = row.projects.filter((p) => p.projectStatus === "Active").length;
                  const onHoldCount = row.projects.filter((p) => p.projectStatus === "On Hold").length;
                  const completedCount = row.projects.filter((p) => p.projectStatus === "Completed").length;
                  
                  // Sort roles to maintain consistent order
                  const roleOrder: Record<string, number> = { "Manager": 1, "Team Lead": 2, "Team Member": 3 };
                  const uniqueRoles = Array.from(
                    new Set(row.projects.flatMap((p) => p.assignmentRoles))
                  ).sort((a, b) => (roleOrder[a] || 99) - (roleOrder[b] || 99));

                  return (
                    <tr key={row.employeeId} className="hover:bg-background/40">
                      <td className="px-4 py-3 text-foreground font-medium">
                        <Link 
                          href={`/admin/reports/employee-project/${row.employeeId}`}
                          className="hover:underline text-foreground"
                        >
                          {row.employeeName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted text-xs capitalize">
                        {row.employeeRole}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-center">
                        {projectCount > 0 ? (
                          <Link
                            href={`/admin/reports/employee-project/${row.employeeId}`}
                            className="text-emerald-500 hover:text-emerald-400 underline transition-colors font-semibold"
                          >
                            {projectCount}
                          </Link>
                        ) : (
                          <span className="text-muted">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-medium">
                        {activeCount > 0 ? (
                          <Link
                            href={`/admin/reports/employee-project/${row.employeeId}?status=Active`}
                            className="text-emerald-500 hover:text-emerald-400 underline transition-colors font-medium"
                          >
                            {activeCount}
                          </Link>
                        ) : (
                          <span className="text-muted/50">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-medium">
                        {onHoldCount > 0 ? (
                          <Link
                            href={`/admin/reports/employee-project/${row.employeeId}?status=On Hold`}
                            className="text-amber-500 hover:text-amber-400 underline transition-colors font-medium"
                          >
                            {onHoldCount}
                          </Link>
                        ) : (
                          <span className="text-muted/50">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-medium">
                        {completedCount > 0 ? (
                          <Link
                            href={`/admin/reports/employee-project/${row.employeeId}?status=Completed`}
                            className="text-sky-500 hover:text-sky-400 underline transition-colors font-medium"
                          >
                            {completedCount}
                          </Link>
                        ) : (
                          <span className="text-muted/50">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {projectCount > 0 ? (
                            uniqueRoles.map((role) => (
                              <span
                                key={role}
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                                  role === "Manager"
                                    ? "bg-purple-500/10 text-purple-400 border-purple-500/30"
                                    : role === "Team Lead"
                                    ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
                                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                }`}
                              >
                                {role}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted text-xs">-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    No matching assignments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Column Filter Dropdowns */}
      <ColumnFilterDropdown
        title="Filter by Designation"
        options={designationOptions}
        activeSelection={activeFilterDesignations}
        onApply={(sel) => setActiveFilterDesignations(sel as Set<string> | null)}
        triggerRef={designationFilterRef}
        isOpen={openFilterColumn === "designation"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Project Status"
        options={statusOptions}
        activeSelection={activeFilterStatuses}
        onApply={(sel) => setActiveFilterStatuses(sel as Set<string> | null)}
        triggerRef={statusFilterRef}
        isOpen={openFilterColumn === "status"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Project Role"
        options={roleOptions}
        activeSelection={activeFilterRoles}
        onApply={(sel) => setActiveFilterRoles(sel as Set<string> | null)}
        triggerRef={roleFilterRef}
        isOpen={openFilterColumn === "role"}
        onClose={() => setOpenFilterColumn(null)}
      />
    </div>
  );
}
