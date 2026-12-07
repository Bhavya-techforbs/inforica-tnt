"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Project, ProjectStatus } from "@/lib/projects";
import {
  fetchProjectsAction,
  updateProjectAction,
  deleteProjectAction,
} from "@/app/actions";
import ProjectModal from "@/components/ProjectModal";
import ActionMenu from "@/components/ActionMenu";
import { ArrowLeft, Eye, Pencil, Trash2, FileDown, ChevronUp, ChevronDown } from "lucide-react";
import { SkeletonTableBody } from "@/components/Skeleton";
import { toast } from "react-hot-toast";

// ── maps ─────────────────────────────────────────────────────────────────────
const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  "on-hold": "On Hold",
  completed: "Completed",
};

const STATUS_BADGE_CLS: Record<string, string> = {
  Active: "bg-emerald-500/10 text-emerald-500 border-emerald-500/40",
  Completed: "bg-sky-500/10 text-sky-500 border-sky-500/40",
  "On Hold": "bg-amber-500/10 text-amber-500 border-amber-500/40",
};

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

// CSV export function
function exportProjectsCSV(projects: Project[], slug: string) {
  const header = ["Project Name", "Code", "Company Name", "Billing Type", "Start Date", "End Date", "Estimated Cost", "Duration"];
  const rows = projects.map((p) => [
    p.name,
    p.code,
    p.clientName,
    p.billingType === "fixed" ? "Fixed bid" : p.billingType === "non-billable" ? "Non-Billable" : "Per hour",
    p.startDate || "",
    p.endDate || "",
    p.estimatedCost || "",
    p.duration || "",
  ]);
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
    download: `projects-status-${slug}.csv`,
  });
  a.click();
}

export default function ProjectsByStatusPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.status as string) ?? "";
  const statusValue = STATUS_LABELS[slug] ?? slug;

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });

  useEffect(() => {
    fetchProjectsAction().then((data) => {
      setProjects(data);
      setIsLoading(false);
    });
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (openMenuId === null) return;
      const btn = actionButtonRefs.current[openMenuId];
      if (btn && !btn.contains(e.target as Node)) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openMenuId]);

  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return projects.filter((p) => {
      if (p.status !== statusValue) return false;
      return (
        !term ||
        p.name.toLowerCase().includes(term) ||
        p.code.toLowerCase().includes(term) ||
        p.clientName.toLowerCase().includes(term)
      );
    });
  }, [projects, statusValue, searchTerm]);

  // Sorting
  const sortedProjects = useMemo(() => {
    const items = [...filteredProjects];
    if (sortConfig.key) {
      items.sort((a, b) => {
        let aVal = (a as any)[sortConfig.key] || "";
        let bVal = (b as any)[sortConfig.key] || "";
        if (typeof aVal === "string") aVal = aVal.toLowerCase();
        if (typeof bVal === "string") bVal = bVal.toLowerCase();
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [filteredProjects, sortConfig]);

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

  const handleRowClick = (id: number) => {
    router.push(`/admin/projects/${id}`);
  };

  const toggleMenu = (id: number) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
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

  const handleRemove = async (id: number) => {
    if (!confirm("Are you sure you want to remove this project?")) return;
    try {
      const res: any = await deleteProjectAction(id);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setOpenMenuId(null);
      toast.success("Project removed successfully");
    } catch (err: any) {
      console.error("Failed to delete project:", err);
      toast.error(err.message || "Failed to delete project. Please try again.");
    }
  };

  const handleSaveProject = async (data: Project) => {
    try {
      const { id } = data;
      // Clean up fields to match controller/action expected formats
      const cleanData = {
        name: data.name,
        code: data.code,
        clientId: Number(data.clientId),
        clientName: data.clientName,
        teamLeadId: data.teamLeadId ? Number(data.teamLeadId) : undefined,
        managerId: data.managerId ? Number(data.managerId) : undefined,
        coordinatorId: data.coordinatorId ? Number(data.coordinatorId) : undefined,
        status: data.status,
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
      setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
      setIsModalOpen(false);
      setSelectedProject(null);
      toast.success("Project updated successfully");
    } catch (err: any) {
      console.error("Failed to save project:", err);
      toast.error(err.message || "Failed to save project. Please try again.");
    }
  };

  const badgeCls = STATUS_BADGE_CLS[statusValue] ?? "bg-slate-500/10 text-slate-500 border-slate-500/20";
  const nextId = projects.length === 0 ? 1 : Math.max(...projects.map((p) => p.id)) + 1;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 md:p-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Projects
          </Link>
          <span className="text-muted">/</span>
          <h1 className="text-xl font-bold text-foreground">
            Status:{" "}
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ml-1 ${badgeCls}`}>
              {statusValue}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            {isLoading ? "—" : filteredProjects.length} project{filteredProjects.length !== 1 ? "s" : ""}
          </span>
          <button
            onClick={() => exportProjectsCSV(filteredProjects, slug)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Export CSV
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
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search projects"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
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
                    Project <SortIcon column="name" />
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
                  <div className="flex items-center gap-1">
                    Company Name <SortIcon column="clientName" />
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("billingType")}
                >
                  <div className="flex items-center gap-1">
                    Billing Type <SortIcon column="billingType" />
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
                <SkeletonTableBody cols={7} />
              ) : sortedProjects.length > 0 ? (
                sortedProjects.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-background/60 cursor-pointer"
                    onClick={() => handleRowClick(project.id)}
                  >
                    <td className="px-4 py-3 text-foreground">
                      {project.name}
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
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No projects found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Project Modal */}
      <ProjectModal
        open={isModalOpen}
        mode={modalMode}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedProject(null);
        }}
        onSave={handleSaveProject}
        nextId={nextId}
        project={selectedProject as any || null}
      />
    </div>
  );
}
