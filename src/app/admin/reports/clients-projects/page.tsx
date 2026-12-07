"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Search, 
  FileDown, 
  Filter, 
  Building2,
  Users,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { fetchClientsAction, fetchProjectsAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import type { Client, Project } from "@/types";

type ClientRowData = {
  clientId: number;
  clientName: string;
  nickname: string;
  status: string;
  projectCount: number;
  assignedEmployeesCount: number;
};

export default function ClientsProjectsReport() {
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Sorting & Column Filtering
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "clientName", direction: "asc" });
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  const statusFilterRef = useRef<HTMLButtonElement>(null);

  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "Inactive", name: "Inactive" },
  ], []);

  useEffect(() => {
    Promise.all([fetchClientsAction(), fetchProjectsAction()])
      .then(([c, p]) => {
        setClients(c);
        setProjects(p as Project[]);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Error loading clients-projects report data:", err);
        toast.error("Failed to load report data.");
        setIsLoading(false);
      });
  }, []);

  // Compute stats grouped by client
  const clientRows = useMemo<ClientRowData[]>(() => {
    if (clients.length === 0) return [];

    return clients.map((client) => {
      // Find all projects belonging to this client
      const clientProjects = projects.filter((proj) => proj.clientId === client.id);

      // Collect all unique assigned employee IDs across client's projects
      const uniqueEmployeeIds = new Set<number>();
      clientProjects.forEach((proj) => {
        if (proj.managerId) uniqueEmployeeIds.add(proj.managerId);
        if (proj.teamLeadId) uniqueEmployeeIds.add(proj.teamLeadId);
        if (proj.coordinatorId) uniqueEmployeeIds.add(proj.coordinatorId);
        if (proj.teamMemberIds && Array.isArray(proj.teamMemberIds)) {
          proj.teamMemberIds.forEach((id: number) => uniqueEmployeeIds.add(id));
        }
      });

      return {
        clientId: client.id,
        clientName: client.name,
        nickname: client.nickname || "",
        status: client.status || "Active",
        projectCount: clientProjects.length,
        assignedEmployeesCount: uniqueEmployeeIds.size,
      };
    });
  }, [clients, projects]);

  // Filtered and Sorted rows
  const displayedRows = useMemo(() => {
    let items = clientRows.filter((row) => {
      const nameMatches =
        row.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.nickname.toLowerCase().includes(searchTerm.toLowerCase());

      const statusMatches =
        statusFilter === "All" || row.status === statusFilter;

      return nameMatches && statusMatches;
    });

    if (activeFilterStatuses) {
      items = items.filter((row) => activeFilterStatuses.has(row.status));
    }

    if (sortConfig.key) {
      items = [...items].sort((a, b) => {
        let aVal: any = "";
        let bVal: any = "";

        if (sortConfig.key === "clientName") {
          aVal = a.clientName.toLowerCase();
          bVal = b.clientName.toLowerCase();
        } else if (sortConfig.key === "nickname") {
          aVal = a.nickname.toLowerCase();
          bVal = b.nickname.toLowerCase();
        } else if (sortConfig.key === "status") {
          aVal = a.status.toLowerCase();
          bVal = b.status.toLowerCase();
        } else if (sortConfig.key === "projectCount") {
          aVal = a.projectCount;
          bVal = b.projectCount;
        } else if (sortConfig.key === "assignedEmployeesCount") {
          aVal = a.assignedEmployeesCount;
          bVal = b.assignedEmployeesCount;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [clientRows, searchTerm, statusFilter, activeFilterStatuses, sortConfig]);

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
    if (displayedRows.length === 0) {
      toast.error("No report data to export.");
      return;
    }

    const headers = [
      "Client Name",
      "Nickname",
      "Status",
      "Total Projects",
      "Assigned Employees Count"
    ];

    const csvRows = [
      headers.join(","),
      ...displayedRows.map((row) => [
        `"${row.clientName.replace(/"/g, '""')}"`,
        `"${row.nickname.replace(/"/g, '""')}"`,
        `"${row.status}"`,
        `"${row.projectCount}"`,
        `"${row.assignedEmployeesCount}"`
      ].join(",")),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `clients_projects_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV file exported successfully!");
  };

  return (
    <div className="space-y-6">
      {/* Navigation and Title */}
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
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Clients x Projects Report
              </h1>
              <p className="text-sm text-muted">
                Summary of client accounts, total projects, and associated assigned employees.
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

      {/* Search and Filters */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Search Input */}
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Search by client name or nickname..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            >
              <option value="All">All Client Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-xs text-muted flex items-center justify-between">
          <span>
            Showing <strong className="text-foreground">{displayedRows.length}</strong> clients
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("clientName")}
                >
                  <div className="flex items-center gap-1">
                    Client Name <SortIcon column="clientName" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("nickname")}
                >
                  <div className="flex items-center gap-1">
                    Nickname <SortIcon column="nickname" />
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
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("projectCount")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Total Projects <SortIcon column="projectCount" />
                  </div>
                </th>
                <th 
                  className="px-4 py-3 font-medium text-center cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("assignedEmployeesCount")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Assigned Employees <SortIcon column="assignedEmployeesCount" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
                    Loading report data...
                  </td>
                </tr>
              ) : displayedRows.length > 0 ? (
                displayedRows.map((row) => (
                  <tr key={row.clientId} className="hover:bg-background/40">
                    <td className="px-4 py-3 text-foreground font-medium">
                      <Link
                        href={`/admin/reports/clients-projects/${row.clientId}`}
                        className="hover:underline text-foreground font-semibold hover:text-emerald-500 transition-colors"
                      >
                        {row.clientName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted text-xs">
                      {row.nickname || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                          row.status === "Active"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                            : "bg-rose-500/10 text-rose-500 border-rose-500/30"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.projectCount > 0 ? (
                        <Link
                          href={`/admin/reports/clients-projects/${row.clientId}`}
                          className="text-emerald-500 hover:text-emerald-400 underline transition-colors font-semibold"
                        >
                          {row.projectCount}
                        </Link>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {row.assignedEmployeesCount > 0 ? (
                        <Link
                          href={`/admin/reports/clients-projects/${row.clientId}`}
                          className="inline-flex items-center gap-1.5 text-emerald-500 hover:text-emerald-400 underline transition-colors font-semibold"
                        >
                          <Users className="h-3 w-3" />
                          {row.assignedEmployeesCount}
                        </Link>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
                    No matching clients found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
    </div>
  );
}
