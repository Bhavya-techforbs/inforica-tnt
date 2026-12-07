"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Employee } from "@/lib/employees";
import {
  fetchAdminEmployeesAction,
  createEmployeeAction,
  deleteEmployeeAction,
  updateEmployeeProfileAction,
  importEmployeesAction,
} from "@/app/actions";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Filter, Upload } from "lucide-react";
import AddEmployeeModal from "@/components/AddEmployeeModal";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import ActionMenu from "@/components/ActionMenu";
import ImportModal from "@/components/ImportModal";
import { toast } from "react-hot-toast";
import { SkeletonTableBody } from "@/components/Skeleton";
import { getHighestRole } from "@/lib/roles";

function AvatarCircle({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500 text-xs font-semibold text-white">
      {initials}
    </div>
  );
}

function StatusBadge({ status }: { status: Employee["status"] }) {
  const isActive = status === "Active";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border ${isActive
        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/40"
        : "bg-muted text-muted-foreground border-border"
        }`}
    >
      {status}
    </span>
  );
}

export default function AdminEmployees() {
  const router = useRouter();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

  useEffect(() => {
    fetchAdminEmployeesAction().then((data) => {
      setEmployees(data);
      setIsLoading(false);
    });
  }, []);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    null
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const [sortConfig, setSortConfig] = useState<{
    key: keyof Employee | "name";
    direction: "asc" | "desc";
  }>({ key: "name", direction: "asc" });

  // Filter states
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterDepartments, setActiveFilterDepartments] = useState<Set<string> | null>(null);
  const [activeFilterLocations, setActiveFilterLocations] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const deptFilterRef = useRef<HTMLButtonElement>(null);
  const locFilterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeFilterStatuses, activeFilterDepartments, activeFilterLocations]);

  const handleRowClick = (id: number) => {
    router.push(`/admin/employees/${id}`);
  };

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  };

  const handleRemove = async (id: number) => {
    try {
      await deleteEmployeeAction(id);
      setEmployees((prev) => prev.filter((e) => e.id !== id));
      setOpenMenuId(null);
      toast.success("Employee removed successfully");
    } catch (err: any) {
      console.error("Failed to delete employee:", err);
      toast.error(err.message || "Failed to delete employee. Please try again.");
    }
  };

  const handleView = (emp: Employee) => {
    router.push(`/admin/employees/${emp.id}`);
    setOpenMenuId(null);
  };

  const handleEdit = (emp: Employee) => {
    setSelectedEmployee(emp);
    setModalMode("edit");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleAddEmployeeClick = () => {
    setSelectedEmployee(null);
    setModalMode("add");
    setIsModalOpen(true);
  };

  const handleSaveEmployee = async (empData: any) => {
    try {
      if (modalMode === "add") {
        let created: any;
        try {
          created = await createEmployeeAction(empData);
        } catch (serverErr: any) {
          if (serverErr.message && serverErr.message.toLowerCase().includes("server action")) {
            toast.error("The server has just been updated. Refreshing your browser automatically...");
            window.location.reload();
            return;
          }
          throw serverErr;
        }
        if (created.error) {
          toast.error(created.error);
          return;
        }

        if (!created.emailSent) {
          const errorDetail = created.emailErrorMsg ? `\nError: ${created.emailErrorMsg}` : "";
          toast.success(`Employee created successfully, but the setup email failed to send!${errorDetail}\n\nSetup Link: ${created.setupLink}\n\nPlease share this link with the employee manually.`, { duration: 15000 });
        } else {
          toast.success(`Employee created successfully! A setup password email has been sent to ${created.email}.\n\nSetup Link: ${created.setupLink}`, { duration: 10000 });
        }
        // Try mapping the created employee safely. If it fails, close modal and tell user to refresh.
        try {
          const summary: Employee = {
            id: created.id,
            name: `${created.firstName || created.first_name || ""} ${created.lastName || created.last_name || ""}`.trim() || "New Employee",
            firstName: created.firstName || created.first_name || "",
            middleName: created.middleName || created.middle_name || "",
            lastName: created.lastName || created.last_name || "",
            email: created.email || "",
            department: created.department || "",
            location: created.location || "",
            code: created.code || "",
            status: "Active",
            role: created.role || "Employee",
            shift: created.shift || "",
            address: created.address,
            city: created.city,
            stateRegion: created.stateRegion || created.state_region,
            country: created.country,
            zip: created.zip,
            phone: created.phone,
            hireDate: created.hireDate || created.hire_date ? new Date(created.hireDate || created.hire_date).toISOString().split('T')[0] : "",
            terminationDate: created.terminationDate || created.termination_date ? new Date(created.terminationDate || created.termination_date).toISOString().split('T')[0] : "",
            workType: created.workType || created.work_type || "",
            billingType: created.billingType || created.billing_type || "",
            employeeRate: created.employeeRate || created.employee_rate ? String(created.employeeRate || created.employee_rate) : "",
            employeeCurrency: created.employeeCurrency || created.employee_currency || "",
            billingRateType: created.billingRateType || created.billing_rate_type || "",
            billingCurrency: created.billingCurrency || created.billing_currency || "",
            billingStart: created.billingStart || created.billing_start ? new Date(created.billingStart || created.billing_start).toISOString().split('T')[0] : "",
            billingEnd: created.billingEnd || created.billing_end ? new Date(created.billingEnd || created.billing_end).toISOString().split('T')[0] : "",
            setupToken: created.setupToken,
            setupTokenExpires: created.setupTokenExpires,
          };
          setEmployees((prev) => [...prev, summary]);
        } catch (mappingErr) {
          console.error("Error mapping created employee to UI:", mappingErr, "Raw API Return:", created);
          toast.success("Employee created and email result shown! Please refresh the page to see them in the list.");
        }
      } else {
        if (!selectedEmployee) return;
        let updated: any;
        try {
          updated = await updateEmployeeProfileAction(selectedEmployee.id, empData);
        } catch (serverErr: any) {
          if (serverErr.message && serverErr.message.toLowerCase().includes("server action")) {
            toast.error("The server has just been updated. Refreshing your browser automatically...");
            window.location.reload();
            return;
          }
          throw serverErr;
        }
        if (updated.error) {
          toast.error(updated.error);
          return;
        }
        const summary: Employee = {
          id: updated.id,
          name: `${updated.firstName} ${updated.lastName}`,
          firstName: updated.firstName,
          middleName: updated.middleName || undefined,
          lastName: updated.lastName,
          email: updated.email,
          department: updated.department,
          location: updated.location,
          code: updated.code,
          status: "Active",
          role: updated.role,
          shift: updated.shift,
          address: updated.address,
          city: updated.city,
          stateRegion: updated.stateRegion,
          country: updated.country,
          zip: updated.zip,
          phone: updated.phone,
          hireDate: updated.hireDate,
          terminationDate: updated.terminationDate || undefined,
          workType: updated.workType,
          billingType: updated.billingType,
          employeeRate: updated.employeeRate,
          employeeCurrency: updated.employeeCurrency,
          billingRateType: updated.billingRateType,
          billingCurrency: updated.billingCurrency,
          billingStart: updated.billingStart,
          billingEnd: updated.billingEnd || undefined,
        };
        setEmployees((prev) =>
          prev.map((e) => (e.id === summary.id ? summary : e))
        );
      }
      setIsModalOpen(false);
      setSelectedEmployee(null);
      if (modalMode === "edit") {
        toast.success("Employee updated successfully");
      }
    } catch (err: any) {
      console.error("Failed to save employee:", err);
      toast.error(err.message || "Failed to save employee. Please try again.");
    }
  };

  const handleSort = (key: keyof Employee | "name") => {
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

  const nextCode = String(employees.length + 1).padStart(3, "0");

  // Dropdown options
  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "Inactive", name: "Inactive" },
  ], []);

  const departmentOptions = useMemo(() => {
    const depts = new Set(
      employees
        .filter((emp) => {
          const roles = (emp.role || "").toLowerCase().split(",");
          return !roles.includes("client") && !roles.includes("coordinator");
        })
        .map((emp) => emp.department)
        .filter(Boolean)
    );
    return Array.from(depts).sort().map((d) => ({ id: d as string, name: d as string }));
  }, [employees]);

  const locationOptions = useMemo(() => {
    const locs = new Set(
      employees
        .filter((emp) => {
          const roles = (emp.role || "").toLowerCase().split(",");
          return !roles.includes("client") && !roles.includes("coordinator");
        })
        .map((emp) => emp.location)
        .filter(Boolean)
    );
    return Array.from(locs).sort().map((l) => ({ id: l as string, name: l as string }));
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    let items = employees.filter((emp) => {
      // Exclude client and coordinator roles from this page
      const roles = (emp.role || "").toLowerCase().split(",");
      if (roles.includes("client") || roles.includes("coordinator")) return false;

      const matchesSearch =
        !term ||
        emp.name.toLowerCase().includes(term) ||
        emp.email.toLowerCase().includes(term) ||
        (emp.department || "").toLowerCase().includes(term) ||
        emp.code.toLowerCase().includes(term);

      const matchesStatus = !activeFilterStatuses || activeFilterStatuses.has(emp.status || "");
      const matchesDept = !activeFilterDepartments || activeFilterDepartments.has(emp.department || "");
      const matchesLoc = !activeFilterLocations || activeFilterLocations.has(emp.location || "");

      return matchesSearch && matchesStatus && matchesDept && matchesLoc;
    });

    if (sortConfig.key) {
      items.sort((a, b) => {
        const aVal = String((a as any)[sortConfig.key] ?? "");
        const bVal = String((b as any)[sortConfig.key] ?? "");
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [employees, searchTerm, sortConfig, activeFilterStatuses, activeFilterDepartments, activeFilterLocations]);

  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredEmployees.slice(startIndex, startIndex + pageSize);
  }, [filteredEmployees, currentPage]);

  const totalEmployeesCount = filteredEmployees.length;
  const totalPages = Math.ceil(totalEmployeesCount / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + paginatedEmployees.length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="text-sm text-muted">
            All registered employees visible to the admin.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted/50 transition-all active:scale-95 cursor-pointer shadow-sm"
          >
            <Upload className="h-4 w-4 text-emerald-500" />
            Import
          </button>
          <button
            onClick={handleAddEmployeeClick}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 active:scale-95 cursor-pointer"
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-medium text-foreground">
              {filteredEmployees.length}
            </span>
            <span>employees</span>
            {searchTerm ? (
              <span className="text-[11px] text-muted">
                (filtered from {employees.length})
              </span>
            ) : null}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, email, code..."
              className="w-full sm:w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Employee <SortIcon column="name" />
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
                  onClick={() => handleSort("code")}
                >
                  <div className="flex items-center gap-1">
                    Code <SortIcon column="code" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("role")}
                >
                  <div className="flex items-center gap-1">
                    Role <SortIcon column="role" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("email")}
                >
                  <div className="flex items-center gap-1">
                    Email <SortIcon column="email" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium hidden lg:table-cell cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("department")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Department <SortIcon column="department" />
                    </div>
                    <button
                      ref={deptFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "department" ? null : "department");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterDepartments !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium hidden lg:table-cell cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("location")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Location <SortIcon column="location" />
                    </div>
                    <button
                      ref={locFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "location" ? null : "location");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterLocations !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {paginatedEmployees.map((emp) => (
                <tr
                  key={emp.id}
                  className="hover:bg-background/60 cursor-pointer"
                  onClick={() => handleRowClick(emp.id)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AvatarCircle name={emp.name} />
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-foreground">
                          {emp.name}
                        </p>
                        <p className="text-[11px] text-muted lg:hidden">
                          {emp.department}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {emp.setupToken ? (
                      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border bg-amber-500/10 text-amber-500 border-amber-500/40">
                        Pending Setup
                      </span>
                    ) : (
                      <StatusBadge status={emp.status} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted text-xs">
                    {emp.code}
                  </td>
                  <td className="px-4 py-3 text-muted text-xs capitalize">
                    {getHighestRole(emp.role) || "-"}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    <span className="font-mono text-[11px] sm:text-xs">
                      {emp.email}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-muted">
                    {emp.department}
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-muted">
                    {emp.location}
                  </td>
                  <td
                    className="relative px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      ref={(el) => {
                        actionButtonRefs.current[emp.id] = el;
                      }}
                      onClick={() => toggleMenu(emp.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
                    >
                      ⋮
                    </button>

                    <ActionMenu
                      isOpen={openMenuId === emp.id}
                      onClose={() => setOpenMenuId(null)}
                      triggerRef={{ current: actionButtonRefs.current[emp.id] ?? null }}
                    >
                      <button
                        onClick={() => handleView(emp)}
                        className="block w-full px-3 py-2 text-left hover:bg-background/70"
                      >
                        View details
                      </button>
                      <button
                        onClick={() => handleEdit(emp)}
                        className="block w-full px-3 py-2 text-left hover:bg-background/70"
                      >
                        Edit
                      </button>
                      {emp.setupToken && (
                        <>
                          <button
                            onClick={async () => {
                              const appUrl = window.location.origin || "http://localhost:3000";
                              const link = `${appUrl}/setup-password?token=${emp.setupToken}`;
                              try {
                                await navigator.clipboard.writeText(link);
                                toast.success("Setup link copied to clipboard!");
                              } catch (err) {
                                toast.error("Failed to copy link. Link: " + link);
                              }
                              setOpenMenuId(null);
                            }}
                            className="block w-full px-3 py-2 text-left text-emerald-500 hover:bg-emerald-500/10"
                          >
                            Copy Setup Link
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                const { regenerateSetupTokenAction } = await import("@/app/actions");
                                const res = await regenerateSetupTokenAction(emp.id);
                                if (res.success) {
                                  toast.success("Setup link regenerated & emailed successfully!");
                                  setEmployees((prev) =>
                                    prev.map((e) =>
                                      e.id === emp.id
                                        ? { ...e, setupToken: res.setupLink?.split("token=")[1] || null }
                                        : e
                                    )
                                  );
                                } else {
                                  toast.error(res.error || "Failed to regenerate link");
                                }
                              } catch (err) {
                                toast.error("Failed to regenerate setup link");
                              }
                              setOpenMenuId(null);
                            }}
                            className="block w-full px-3 py-2 text-left text-emerald-500 hover:bg-emerald-500/10"
                          >
                            Regenerate Setup Link
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleRemove(emp.id)}
                        className="block w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
                      >
                        Remove
                      </button>
                    </ActionMenu>
                  </td>
                </tr>
              ))}

              {(filteredEmployees.length === 0 && !isLoading) && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No employees found.
                  </td>
                </tr>
              )}

              {isLoading && <SkeletonTableBody cols={7} />}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-6 bg-card">
            <div className="flex flex-1 justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="relative ml-3 inline-flex items-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted">
                  Showing <span className="font-medium">{startIndex + 1}</span> to{" "}
                  <span className="font-medium">{Math.min(endIndex, totalEmployeesCount)}</span> of{" "}
                  <span className="font-medium">{totalEmployeesCount}</span> results
                </p>
              </div>
              <div>
                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center rounded-l-md px-2 py-2 text-muted border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Previous</span>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {Array.from({ length: totalPages }).map((_, idx) => {
                    const pNum = idx + 1;
                    const isCurrent = pNum === currentPage;
                    return (
                      <button
                        key={pNum}
                        onClick={() => setCurrentPage(pNum)}
                        className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold border ${
                          isCurrent
                            ? "z-10 bg-emerald-500 text-white border-emerald-500"
                            : "text-foreground border-border bg-background hover:bg-muted"
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center rounded-r-md px-2 py-2 text-muted border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit employee modal */}
      <AddEmployeeModal
        open={isModalOpen}
        mode={modalMode}
        employee={selectedEmployee}
        nextCode={nextCode}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveEmployee}
      />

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
        title="Filter by Department"
        options={departmentOptions}
        activeSelection={activeFilterDepartments}
        onApply={(sel) => setActiveFilterDepartments(sel as Set<string> | null)}
        triggerRef={deptFilterRef}
        isOpen={openFilterColumn === "department"}
        onClose={() => setOpenFilterColumn(null)}
      />

      <ColumnFilterDropdown
        title="Filter by Location"
        options={locationOptions}
        activeSelection={activeFilterLocations}
        onApply={(sel) => setActiveFilterLocations(sel as Set<string> | null)}
        triggerRef={locFilterRef}
        isOpen={openFilterColumn === "location"}
        onClose={() => setOpenFilterColumn(null)}
      />

      {/* Reusable Import Modal */}
      <ImportModal
        open={isImportModalOpen}
        title="Import Employees"
        entityName="Employees"
        description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive employees reports directly."
        expectedColumns={[
          "Employee Id",
          "Employee Name",
          "Email Address",
          "Role",
          "Department Name",
          "Location Name"
        ]}
        sampleTemplateData={[
          {
            "Employee Id": 122136,
            "Employee Code": "EMP001",
            "Employee Name": "ye foxe",
            "Email Address": "yefoxe7166@kranove.com",
            "Role": "Administrator",
            "Department Name": "Management",
            "Location Name": "Default Location"
          },
          {
            "Employee Id": 122138,
            "Employee Code": "EMP002",
            "Employee Name": "Karan Desai",
            "Email Address": "karan.desai@kdeai.com",
            "Role": "User",
            "Department Name": "E-commerce Development",
            "Location Name": "Default Location"
          }
        ]}
        onClose={() => setIsImportModalOpen(false)}
        onImport={importEmployeesAction}
        onSuccess={() => {
          fetchAdminEmployeesAction().then((data) => setEmployees(data));
        }}
      />
    </div>
  );
}
