"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Project, ProjectStatus } from "@/lib/projects";
import {
  fetchProjectsAction,
  createProjectAction,
  updateProjectAction,
  deleteProjectAction,
  importProjectsAction,
} from "@/app/actions";
import ProjectModal from "@/components/ProjectModal";
import ImportModal from "@/components/ImportModal";
import ActionMenu from "@/components/ActionMenu";
import { ChevronLeft, ChevronRight, Calendar, ChevronUp, ChevronDown, FileDown, Filter } from "lucide-react";
import { toast } from "react-hot-toast";
import { SkeletonTableBody } from "@/components/Skeleton";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";

function StatusBadge({ status }: { status: ProjectStatus }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
  if (status === "Active") {
    return (
      <span
        className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}
      >
        Active
      </span>
    );
  }
  if (status === "Completed") {
    return (
      <span
        className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}
      >
        Completed
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/40`}
    >
      On Hold
    </span>
  );
}

function ProjectBillingBadge({ billingType }: { billingType?: string | null }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border";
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

type StatusFilter = "All" | ProjectStatus;

const formatDateShortWithYear = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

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

export default function AdminProjects() {
  const router = useRouter();

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

  useEffect(() => {
    fetchProjectsAction().then((data) => {
      setProjects(data);
      setIsLoading(false);
    });
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });

  // Filter states
  const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
  const [activeFilterClientNames, setActiveFilterClientNames] = useState<Set<string> | null>(null);
  const [activeFilterBillingTypes, setActiveFilterBillingTypes] = useState<Set<string> | null>(null);
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);
  const clientFilterRef = useRef<HTMLButtonElement>(null);
  const billingTypeFilterRef = useRef<HTMLButtonElement>(null);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeFilterStatuses, activeFilterClientNames, activeFilterBillingTypes]);

  // weekly range
  const { start: initialStart, end: initialEnd } = useMemo(() => getWeekRange(), []);

  const [startISO, setStartISO] = useState<string>(initialStart);
  const [endISO, setEndISO] = useState<string>(initialEnd);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, startISO, endISO]);

  const goPrevWeek = () => {
    const [y, m, d] = startISO.split("-").map(Number);
    const prev = new Date(y, m - 1, d - 7);
    const { start, end } = getWeekRange(prev);
    setStartISO(start);
    setEndISO(end);
  };

  const goNextWeek = () => {
    const [y, m, d] = startISO.split("-").map(Number);
    const next = new Date(y, m - 1, d + 7);
    const { start, end } = getWeekRange(next);
    setStartISO(start);
    setEndISO(end);
  };

  const setWeekFromAnchor = (anchor: Date) => {
    const { start, end } = getWeekRange(anchor);
    setStartISO(start);
    setEndISO(end);
  };

  // Dropdown options
  const statusOptions = useMemo(() => [
    { id: "Active", name: "Active" },
    { id: "On Hold", name: "On Hold" },
    { id: "Completed", name: "Completed" },
  ], []);

  const clientNameOptions = useMemo(() => {
    const names = new Set(projects.map((p) => p.clientName).filter(Boolean));
    return Array.from(names).sort().map((name) => ({ id: name, name }));
  }, [projects]);

  const billingTypeOptions = useMemo(() => [
    { id: "hourly", name: "Per hour" },
    { id: "fixed", name: "Fixed bid" },
    { id: "non-billable", name: "Non-Billable" },
  ], []);

  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    let items = projects.filter((project) => {
      const projectStart =
        project.startDate && project.startDate.length >= 10
          ? project.startDate.slice(0, 10)
          : "0000-01-01";
      const projectEnd =
        project.endDate && project.endDate.length >= 10
          ? project.endDate.slice(0, 10)
          : "9999-12-31";

      const inRange = true;

      const matchesSearch =
        !term ||
        project.name.toLowerCase().includes(term) ||
        project.code.toLowerCase().includes(term) ||
        project.clientName.toLowerCase().includes(term) ||
        (project.billingType || "").toLowerCase().includes(term) ||
        project.status.toLowerCase().includes(term);

      const matchesStatus = !activeFilterStatuses || activeFilterStatuses.has(project.status);
      const matchesClient = !activeFilterClientNames || activeFilterClientNames.has(project.clientName);
      const matchesBillingType = !activeFilterBillingTypes || activeFilterBillingTypes.has(project.billingType || "hourly");

      return inRange && matchesSearch && matchesStatus && matchesClient && matchesBillingType;
    });

    if (sortConfig.key) {
      items.sort((a, b) => {
        let aVal = (a as any)[sortConfig.key] || "";
        let bVal = (b as any)[sortConfig.key] || "";

        if (sortConfig.key === "startDate" || sortConfig.key === "endDate") {
          aVal = aVal || (sortConfig.direction === "asc" ? "9999-99-99" : "0000-00-00");
          bVal = bVal || (sortConfig.direction === "asc" ? "9999-99-99" : "0000-00-00");
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [projects, searchTerm, startISO, endISO, sortConfig, activeFilterStatuses, activeFilterClientNames, activeFilterBillingTypes]);

  const paginatedProjects = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredProjects.slice(startIndex, startIndex + pageSize);
  }, [filteredProjects, currentPage]);

  const totalProjectsCount = filteredProjects.length;
  const totalPages = Math.ceil(totalProjectsCount / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + paginatedProjects.length;

  const handleRowClick = (id: number) => {
    router.push(`/admin/projects/${id}`);
  };

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  };

  const handleRemove = async (id: number) => {
    try {
      await deleteProjectAction(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setOpenMenuId(null);
      toast.success("Project deleted successfully");
    } catch (err: any) {
      console.error("Failed to delete project:", err);
      toast.error(err.message || "Failed to delete project. Please try again.");
    }
  };

  const handleView = (project: Project) => {
    router.push(`/admin/projects/${project.id}`);
    setOpenMenuId(null);
  };

  const handleEdit = (project: Project) => {
    setSelectedProject(project);
    setModalMode("edit");
    setIsModalOpen(true);
    setOpenMenuId(null);
  };

  const handleAddProjectClick = () => {
    setSelectedProject(null);
    setModalMode("add");
    setIsModalOpen(true);
  };

  // SAVE: update list, close modal, clear selection
  const handleSaveProject = async (project: Project) => {
    try {
      if (modalMode === "add") {
        const { id, ...data } = project;
        // Convert null values to undefined for API compatibility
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
        const created = await createProjectAction(cleanData);
        setProjects((prev) => [...prev, created]);
      } else {
        const { id, ...data } = project;
        // Convert null values to undefined for API compatibility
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
        const updated = await updateProjectAction(id, cleanData);
        setProjects((prev) =>
          prev.map((p) => (p.id === id ? updated : p))
        );
      }
      setIsModalOpen(false);
      setSelectedProject(null);
      toast.success(modalMode === "add" ? "Project created successfully" : "Project updated successfully");
    } catch (err: any) {
      console.error("Failed to save project:", err);
      toast.error(err.message || "Failed to save project. Please try again.");
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedProject(null);
  };

  const handleExportCSV = () => {
    if (filteredProjects.length === 0) {
      toast.error("No data to export for current filters.");
      return;
    }

    const exportRows = filteredProjects.map((p) => ({
      Name: p.name,
      Status: p.status,
      BillingType: p.billingType === "fixed" ? "Fixed bid" : p.billingType === "non-billable" ? "Non-Billable" : "Per hour",
      Code: p.code,
      Client: p.clientName,
      StartDate: p.startDate || "",
      EndDate: p.endDate || "",
      Budget: p.budget || 0,
      TotalHours: p.totalHours || 0,
    }));

    const header = Object.keys(exportRows[0]);
    const csv = [
      header,
      ...exportRows.map((row) => header.map((key) => (row as any)[key])),
    ]
      .map((r) =>
        r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `projects_${startISO}_to_${endISO}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const nextId =
    projects.length === 0 ? 1 : Math.max(...projects.map((p) => p.id)) + 1;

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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted">
            Active, on‑hold and completed projects for all clients.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* Date range pill
          <div className="flex flex-wrap items-center justify-end">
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
                  {formatDateShortWithYear(startISO)} –{" "}
                  {formatDateShortWithYear(endISO)}
                </span>
                <div className="relative">
                  <input
                    type="date"
                    value={startISO}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const selectedDate = new Date(e.target.value);
                      setWeekFromAnchor(selectedDate);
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
          */}

          {/* Import button */}
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-sm hover:bg-muted/10 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Import
          </button>

          {/* Add Project button */}
          <button
            onClick={handleAddProjectClick}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
          >
            + Add Project
          </button>
        </div>
      </div>

      {/* Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-medium text-foreground">
              {filteredProjects.length}
            </span>
            <span>projects</span>
            {(searchTerm) && (
              <span className="text-[11px] text-muted">
                (filtered from {projects.length})
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search projects"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-1.5 text-xs font-medium text-foreground hover:bg-card transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export CSV
            </button>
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
                    Project <SortIcon column="name" />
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
                  onClick={() => handleSort("clientName")}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      Company Name <SortIcon column="clientName" />
                    </div>
                    <button
                      ref={clientFilterRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFilterColumn(openFilterColumn === "client" ? null : "client");
                      }}
                      className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                        activeFilterClientNames !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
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
                  className="px-4 py-3 font-medium hidden md:table-cell cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("startDate")}
                >
                  <div className="flex items-center gap-1">
                    Start Date <SortIcon column="startDate" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium hidden md:table-cell cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("endDate")}
                >
                  <div className="flex items-center gap-1">
                    End Date <SortIcon column="endDate" />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <SkeletonTableBody cols={8} />
              ) : filteredProjects.length > 0 ? (
                paginatedProjects.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-background/60 cursor-pointer"
                    onClick={() => handleRowClick(project.id)}
                  >
                    <td className="px-4 py-3 text-foreground">
                      {project.name}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={project.status} />
                    </td>
                    <td className="px-4 py-3 text-muted text-xs">
                      {project.code}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {project.clientName}
                    </td>
                    <td className="px-4 py-3">
                      <ProjectBillingBadge billingType={project.billingType} />
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted">
                      {project.startDate || "-"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted">
                      {project.endDate || "-"}
                    </td>
                    <td
                      className="relative px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        ref={(el) => {
                          actionButtonRefs.current[project.id] = el;
                        }}
                        onClick={() => toggleMenu(project.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
                      >
                        ⋮
                      </button>

                      <ActionMenu
                        isOpen={openMenuId === project.id}
                        onClose={() => setOpenMenuId(null)}
                        triggerRef={{ current: actionButtonRefs.current[project.id] ?? null }}
                      >
                        <button
                          onClick={() => handleView(project)}
                          className="block w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          View details
                        </button>
                        <button
                          onClick={() => handleEdit(project)}
                          className="block w-full px-3 py-2 text-left hover:bg-background/70"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemove(project.id)}
                          className="block w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
                        >
                          Remove
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No matching projects.
                  </td>
                </tr>
              )}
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
                  <span className="font-medium">{Math.min(endIndex, totalProjectsCount)}</span> of{" "}
                  <span className="font-medium">{totalProjectsCount}</span> results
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

      {/* Add / Edit Project Modal */}
      <ProjectModal
        open={isModalOpen}
        mode={modalMode}
        onClose={handleCloseModal}
        onSave={handleSaveProject}
        nextId={nextId}
        project={selectedProject as any || null}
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
        title="Filter by Client Company"
        options={clientNameOptions}
        activeSelection={activeFilterClientNames}
        onApply={(sel) => setActiveFilterClientNames(sel as Set<string> | null)}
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

      <ImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Projects"
        entityName="Projects"
        description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive projects reports directly."
        expectedColumns={["Project Id", "Project Code", "Project Name", "Project Description", "Client Nick", "Client Name", "Project Type", "Project Status", "Estimated Duration", "Is Disabled"]}
        sampleTemplateData={[
          {
            "Project Id": 400089,
            "Project Code": "PRJ-400089",
            "Project Name": "FreshBite Food Delivery",
            "Project Description": "Development of an online food ordering and delivery platform.",
            "Client Nick": "Bite",
            "Client Name": "FreshBite Foods",
            "Project Type": "Training",
            "Project Status": "Started",
            "Estimated Duration": 340,
            "Is Disabled": "No"
          }
        ]}
        onImport={importProjectsAction}
        onSuccess={() => {
          fetchProjectsAction().then((data) => setProjects(data));
        }}
      />
    </div>
  );
}
