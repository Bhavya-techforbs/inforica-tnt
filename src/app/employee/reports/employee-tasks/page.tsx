"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileDown,
  ClipboardList,
  Filter,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchTasksAction, fetchUsersAction, getCurrentUserAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Task } from "@/types";

export default function EmployeeTasksReport() {
  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });
  const [activeFilterDesignations, setActiveFilterDesignations] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const designationFilterRef = useRef<HTMLButtonElement>(null);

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
    Promise.all([fetchUsersAction(), fetchTasksAction()])
      .then(([u, t]) => {
        setUsers(u);
        setTasks(t as Task[]);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching data:", err);
        toast.error("Failed to load report data.");
        setIsLoading(false);
      });
  }, []);

  // Compute tasks grouped by employee (only for the logged-in employee, deduplicated)
  const employeeTaskRows = useMemo(() => {
    if (users.length === 0 || currentEmployeeId === null) return [];
    
    const employees = users.filter((u) => u.id === currentEmployeeId);

    return employees.map((emp) => {
      const empTasks = tasks.filter((t) => t.assigneeIds.includes(emp.id));

      const uniqueMap = new Map<string, Task>();
      for (const t of empTasks) {
        const key = `${t.projectId}-${t.name}`;
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, t);
        }
      }
      const uniqueTasks = Array.from(uniqueMap.values());

      const notStarted = uniqueTasks.filter((t) => t.status === "Not Started").length;
      const inProgress = uniqueTasks.filter((t) => t.status === "In Progress").length;
      const onHold = uniqueTasks.filter((t) => t.status === "On Hold").length;
      const completed = uniqueTasks.filter((t) => t.status === "Completed").length;

      return {
        id: emp.id,
        name: emp.name,
        role: emp.role === "teamlead" ? "Team Lead" : emp.role,
        total: uniqueTasks.length,
        notStarted,
        inProgress,
        onHold,
        completed,
        tasks: uniqueTasks
      };
    });
  }, [users, tasks, currentEmployeeId]);

  const designationOptions = useMemo(() => {
    const roles = new Set(employeeTaskRows.map((e) => e.role).filter(Boolean));
    return Array.from(roles).map((r) => ({ id: r, name: r.charAt(0).toUpperCase() + r.slice(1) }));
  }, [employeeTaskRows]);

  const displayedData = useMemo(() => {
    let items = employeeTaskRows;

    if (activeFilterDesignations) {
      items = items.filter((row) => activeFilterDesignations.has(row.role));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "name") {
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
        } else if (sortConfig.key === "role") {
          aVal = a.role.toLowerCase();
          bVal = b.role.toLowerCase();
        } else if (sortConfig.key === "total") {
          aVal = a.total;
          bVal = b.total;
        } else if (sortConfig.key === "notStarted") {
          aVal = a.notStarted;
          bVal = b.notStarted;
        } else if (sortConfig.key === "inProgress") {
          aVal = a.inProgress;
          bVal = b.inProgress;
        } else if (sortConfig.key === "onHold") {
          aVal = a.onHold;
          bVal = b.onHold;
        } else if (sortConfig.key === "completed") {
          aVal = a.completed;
          bVal = b.completed;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [employeeTaskRows, activeFilterDesignations, sortConfig]);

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

  // CSV Export
  const handleExportCSV = () => {
    if (displayedData.length === 0) {
      toast.error("No data to export.");
      return;
    }

    const headers = [
      "Employee Name",
      "Designation",
      "Total Tasks",
      "Not Started",
      "In Progress",
      "On Hold",
      "Completed"
    ];

    const csvRows = [
      headers.join(","),
      ...displayedData.map((row) => [
        `"${row.name.replace(/"/g, '""')}"`,
        `"${row.role}"`,
        `"${row.total}"`,
        `"${row.notStarted}"`,
        `"${row.inProgress}"`,
        `"${row.onHold}"`,
        `"${row.completed}"`
      ].join(",")),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `my_tasks_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV file exported successfully!");
  };

  const showLoading = isLoading || loadingEmployee;

  return (
    <div className="space-y-6">
      {/* Back Link and Header */}
      <div className="flex flex-col gap-3">
        <Link
          href="/employee/reports"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reports
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                My Tasks Report
              </h1>
              <p className="text-sm text-muted">
                Task counts and status allocations breakdown for your assigned tasks.
              </p>
            </div>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 cursor-pointer transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-xs text-muted flex items-center justify-between">
          <span>
            Showing <strong className="text-foreground">{displayedData.length}</strong> employees
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Employee Name <SortIcon column="name" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("role")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Designation <SortIcon column="role" />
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
                  onClick={() => handleSort("total")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Total Tasks <SortIcon column="total" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("notStarted")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Not Started <SortIcon column="notStarted" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("inProgress")}
                >
                  <div className="flex items-center justify-center gap-1">
                    In Progress <SortIcon column="inProgress" />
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
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {showLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    Loading report data...
                  </td>
                </tr>
              ) : displayedData.length > 0 ? (
                displayedData.map((row) => (
                  <tr key={row.id} className="hover:bg-background/40">
                    <td className="px-4 py-3 text-foreground font-medium">
                      <Link
                        href={`/employee/reports/employee-tasks/${row.id}`}
                        className="hover:underline text-left text-foreground font-medium"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted text-xs capitalize">
                      {row.role === "teamlead" ? "Team Lead" : row.role}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold">
                      {row.total > 0 ? (
                        <Link
                          href={`/employee/reports/employee-tasks/${row.id}`}
                          className="text-emerald-500 hover:text-emerald-400 underline transition-colors font-semibold"
                        >
                          {row.total}
                        </Link>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.notStarted > 0 ? (
                        <Link
                          href={`/employee/reports/employee-tasks/${row.id}?status=Not Started`}
                          className="text-slate-400 hover:text-slate-300 underline transition-colors font-medium"
                        >
                          {row.notStarted}
                        </Link>
                      ) : (
                        <span className="text-muted/50">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.inProgress > 0 ? (
                        <Link
                          href={`/employee/reports/employee-tasks/${row.id}?status=In Progress`}
                          className="text-blue-500 hover:text-blue-400 underline transition-colors font-medium"
                        >
                          {row.inProgress}
                        </Link>
                      ) : (
                        <span className="text-muted/50">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.onHold > 0 ? (
                        <Link
                          href={`/employee/reports/employee-tasks/${row.id}?status=On Hold`}
                          className="text-amber-500 hover:text-amber-400 underline transition-colors font-medium"
                        >
                          {row.onHold}
                        </Link>
                      ) : (
                        <span className="text-muted/50">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.completed > 0 ? (
                        <Link
                          href={`/employee/reports/employee-tasks/${row.id}?status=Completed`}
                          className="text-emerald-500 hover:text-emerald-400 underline transition-colors font-medium"
                        >
                          {row.completed}
                        </Link>
                      ) : (
                        <span className="text-muted/50">0</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    No matching report rows found.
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
    </div>
  );
}
