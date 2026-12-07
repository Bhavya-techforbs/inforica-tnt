"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  Users, 
  FolderKanban,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchProjectsAction, fetchUsersAction, getCurrentUserAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import { getHighestRole } from "@/lib/roles";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";

const STATUSES = ["All", "Active", "On Hold", "Completed"];

type ProjectAssignmentDetail = {
  projectId: number;
  projectName: string;
  projectCode: string;
  projectStatus: string;
  clientName: string;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  estimatedCost: string | null;
  billingType: string | null;
  roles: ("Team Member" | "Team Lead" | "Manager")[];
};

export default function EmployeeProjectDetailsPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const employeeIdFromUrl = Number(params?.id);
  const initialStatusFilter = searchParams?.get("status") || "All";

  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStatusTab, setActiveStatusTab] = useState(initialStatusFilter);

  // Sync state with URL parameter if it changes
  useEffect(() => {
    const statusParam = searchParams?.get("status") || "All";
    setActiveStatusTab(statusParam);
  }, [searchParams]);

  // Sorting & Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "projectCode", direction: "asc" });
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterCompanies, setActiveFilterCompanies] = useState<Set<string> | null>(null);
  const [activeFilterRoles, setActiveFilterRoles] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const companyFilterRef = useRef<HTMLButtonElement>(null);
  const roleFilterRef = useRef<HTMLButtonElement>(null);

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
    Promise.all([fetchUsersAction(), fetchProjectsAction()])
      .then(([u, p]) => {
        setUsers(u);
        setProjects(p);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching detail data:", err);
        toast.error("Failed to load employee project details.");
        setIsLoading(false);
      });
  }, []);

  // Find employee details
  const employee = useMemo(() => {
    if (users.length === 0 || !employeeIdFromUrl) return null;
    return users.find((u) => u.id === employeeIdFromUrl);
  }, [users, employeeIdFromUrl]);

  // Compute all project allocations for this specific employee
  const employeeProjects = useMemo(() => {
    const list: ProjectAssignmentDetail[] = [];
    if (projects.length === 0 || !employeeIdFromUrl) return list;

    projects.forEach((proj) => {
      const roles: ("Team Member" | "Team Lead" | "Manager")[] = [];

      // 1. Manager check
      if (proj.managerId === employeeIdFromUrl) {
        roles.push("Manager");
      }

      // 2. Team Lead check
      if (proj.teamLeadId === employeeIdFromUrl) {
        roles.push("Team Lead");
      }

      // 3. Team Member check
      if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds) && proj.teamMemberIds.includes(employeeIdFromUrl)) {
        roles.push("Team Member");
      }

      if (roles.length > 0) {
        list.push({
          projectId: proj.id,
          projectName: proj.name,
          projectCode: proj.code,
          projectStatus: proj.status,
          clientName: proj.clientName,
          startDate: proj.startDate || null,
          endDate: proj.endDate || null,
          description: proj.description || null,
          estimatedCost: proj.estimatedCost || null,
          billingType: proj.billingType || null,
          roles,
        });
      }
    });

    return list;
  }, [projects, employeeIdFromUrl]);

  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "Completed", name: "Completed" },
    { id: "On Hold", name: "On Hold" },
  ], []);

  const companyOptions = useMemo(() => {
    const names = new Set(employeeProjects.map((p) => p.clientName).filter(Boolean));
    return Array.from(names).map((name) => ({ id: name, name }));
  }, [employeeProjects]);

  const roleOptions = useMemo(() => [
    { id: "Manager", name: "Manager" },
    { id: "Team Lead", name: "Team Lead" },
    { id: "Team Member", name: "Team Member" },
  ], []);

  const countsByStatus = useMemo(() => {
    const counts: Record<string, number> = {
      All: employeeProjects.length,
      Active: employeeProjects.filter((p) => p.projectStatus === "Active").length,
      "On Hold": employeeProjects.filter((p) => p.projectStatus === "On Hold").length,
      Completed: employeeProjects.filter((p) => p.projectStatus === "Completed").length,
    };
    return counts;
  }, [employeeProjects]);

  const handleTabChange = (status: string) => {
    setActiveStatusTab(status);
    const url = new URL(window.location.href);
    if (status === "All") {
      url.searchParams.delete("status");
    } else {
      url.searchParams.set("status", status);
    }
    router.push(url.pathname + url.search);
  };

  const displayedProjects = useMemo(() => {
    let items = employeeProjects;

    if (activeStatusTab !== "All") {
      items = items.filter((p) => p.projectStatus === activeStatusTab);
    }

    if (activeFilterStatuses) {
      items = items.filter((p) => activeFilterStatuses.has(p.projectStatus));
    }
    if (activeFilterCompanies) {
      items = items.filter((p) => activeFilterCompanies.has(p.clientName));
    }
    if (activeFilterRoles) {
      items = items.filter((p) => p.roles.some((r) => activeFilterRoles.has(r)));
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
        } else if (sortConfig.key === "roles") {
          aVal = a.roles.join(", ").toLowerCase();
          bVal = b.roles.join(", ").toLowerCase();
        } else if (sortConfig.key === "startDate") {
          aVal = a.startDate || "";
          bVal = b.startDate || "";
        } else if (sortConfig.key === "billingType") {
          aVal = a.billingType || "";
          bVal = b.billingType || "";
        } else if (sortConfig.key === "projectStatus") {
          aVal = a.projectStatus.toLowerCase();
          bVal = b.projectStatus.toLowerCase();
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [employeeProjects, activeStatusTab, activeFilterStatuses, activeFilterCompanies, activeFilterRoles, sortConfig]);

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

  if (showLoading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <p className="text-sm text-muted">Loading employee details...</p>
      </div>
    );
  }

  // Security enforcement: check if employee matches the logged-in user
  if (currentEmployeeId !== null && employeeIdFromUrl !== currentEmployeeId) {
    return (
      <div className="space-y-6">
        <Link
          href="/employee/reports/employee-project"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-rose-500 font-medium">Unauthorized: You can only view your own report details.</p>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="space-y-6">
        <Link
          href="/employee/reports/employee-project"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted font-medium">Employee not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and navigation */}
      <div className="flex flex-col gap-3">
        <Link
          href="/employee/reports/employee-project"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Report
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {employee.name}
              </h1>
              <p className="text-sm text-muted capitalize">
                Designation: {getHighestRole(employee.role)}
              </p>
            </div>
          </div>
          <div className="text-xs text-muted bg-card border border-border px-3 py-1.5 rounded-lg w-fit">
            Total Projects: <strong className="text-foreground">{employeeProjects.length}</strong>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-px">
        {STATUSES.map((status) => {
          const isActive = activeStatusTab === status;
          const count = countsByStatus[status] || 0;
          return (
            <button
              key={status}
              type="button"
              onClick={() => handleTabChange(status)}
              className={`pb-2.5 px-4 text-sm font-medium border-b-2 transition-all cursor-pointer flex items-center gap-1.5 -mb-px outline-none ${
                isActive
                  ? "border-emerald-500 text-emerald-500 font-semibold"
                  : "border-transparent text-muted hover:text-foreground"
              }`}
            >
              <span>{status}</span>
              <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isActive
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "bg-muted text-muted-foreground"
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Projects List Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <FolderKanban className="h-4.5 w-4.5 text-emerald-500" />
          Assigned Projects list
        </h2>

        {employeeProjects.length > 0 ? (
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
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
                          Company Name <SortIcon column="clientName" />
                        </div>
                        <button
                          ref={companyFilterRef}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenFilterColumn(openFilterColumn === "company" ? null : "company");
                          }}
                          className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                            activeFilterCompanies !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                          }`}
                        >
                          <Filter className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("roles")}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          Assigned Roles <SortIcon column="roles" />
                        </div>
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
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("startDate")}
                    >
                      <div className="flex items-center gap-1">
                        Timeline <SortIcon column="startDate" />
                      </div>
                    </th>
                    <th 
                      className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                      onClick={() => handleSort("billingType")}
                    >
                      <div className="flex items-center gap-1">
                        Billing Details <SortIcon column="billingType" />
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
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {displayedProjects.map((assignment) => (
                    <tr key={assignment.projectId} className="hover:bg-background/40">
                      <td className="px-4 py-3">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-muted px-2 py-0.5 bg-background border border-border rounded">
                          {assignment.projectCode}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-foreground font-medium">
                        <div>
                          <div className="font-semibold">{assignment.projectName}</div>
                          {assignment.description && (
                            <div className="text-xs text-muted font-normal mt-0.5 line-clamp-1 max-w-xs" title={assignment.description}>
                              {assignment.description}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-foreground font-medium">
                        {assignment.clientName}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {assignment.roles.map((role) => (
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
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted text-xs">
                        {(assignment.startDate || assignment.endDate) ? (
                          <span>
                            {assignment.startDate || "N/A"} to {assignment.endDate || "Present"}
                          </span>
                        ) : (
                          <span>-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted text-xs">
                        <div className="space-y-0.5">
                          <div>Billing: <span className="text-foreground capitalize">{assignment.billingType || "Standard"}</span></div>
                          {assignment.estimatedCost && (
                            <div>Budget: <span className="text-foreground">{assignment.estimatedCost}</span></div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                            assignment.projectStatus === "Active"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                              : assignment.projectStatus === "Completed"
                              ? "bg-sky-500/10 text-sky-500 border-sky-500/30"
                              : "bg-amber-500/10 text-amber-500 border-amber-500/30"
                          }`}
                        >
                          {assignment.projectStatus}
                        </span>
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
              <p className="text-sm font-semibold text-foreground">No assigned projects</p>
              <p className="text-xs text-muted mt-1">You are not currently assigned to any projects.</p>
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
        title="Filter by Company"
        options={companyOptions}
        activeSelection={activeFilterCompanies}
        onApply={(sel) => setActiveFilterCompanies(sel as Set<string> | null)}
        triggerRef={companyFilterRef}
        isOpen={openFilterColumn === "company"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Role"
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
