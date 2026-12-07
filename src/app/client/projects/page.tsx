"use client";

import React, { useEffect, useState } from "react";
import { useUser } from "@/components/UserProvider";
import {
  fetchClientProjectsAction,
  fetchClientCoordinatorsAction,
  createClientProjectAction,
  updateClientProjectAction,
  deleteProjectAction,
} from "@/app/actions";
import { Plus, Edit, Trash2, Calendar, FileDown, Briefcase, User, X } from "lucide-react";
import { toast } from "react-hot-toast";

type ProjectFormData = {
  name: string;
  coordinatorId: string;
  startDate: string;
  endDate: string;
  description: string;
  status: string;
  billingType: string;
  defaultBillingRate: string;
  fixedCost: string;
  estimatedCost: string;
};

const initialFormData: ProjectFormData = {
  name: "",
  coordinatorId: "",
  startDate: "",
  endDate: "",
  description: "",
  status: "Active",
  billingType: "hourly",
  defaultBillingRate: "",
  fixedCost: "",
  estimatedCost: "",
};

export default function ClientProjectsPage() {
  const { user } = useUser();
  const [projects, setProjects] = useState<any[]>([]);
  const [coordinators, setCoordinators] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [formData, setFormData] = useState<ProjectFormData>(initialFormData);
  const [editingId, setEditingId] = useState<number | null>(null);

  const loadData = async () => {
    if (user?.clientId) {
      setIsLoading(true);
      try {
        const [projectsData, coordsData] = await Promise.all([
          fetchClientProjectsAction(user.clientId),
          fetchClientCoordinatorsAction(user.clientId),
        ]);
        setProjects(projectsData);
        setCoordinators(coordsData);
      } catch (err) {
        console.error("Failed to load project details:", err);
        toast.error("Failed to load projects");
      } finally {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleOpenAdd = () => {
    setFormData(initialFormData);
    setEditingId(null);
    setModalMode("add");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (project: any) => {
    setFormData({
      name: project.name || "",
      coordinatorId: project.coordinatorId ? String(project.coordinatorId) : "",
      startDate: project.startDate || "",
      endDate: project.endDate || "",
      description: project.description || "",
      status: project.status || "Active",
      billingType: project.billingType || "hourly",
      defaultBillingRate: project.defaultBillingRate || "",
      fixedCost: project.fixedCost || "",
      estimatedCost: project.estimatedCost || "",
    });
    setEditingId(project.id);
    setModalMode("edit");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.clientId) return;

    try {
      if (modalMode === "add") {
        await createClientProjectAction(user.clientId, formData);
        toast.success("Project created successfully");
      } else if (modalMode === "edit" && editingId !== null) {
        await updateClientProjectAction(editingId, formData);
        toast.success("Project updated successfully");
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      console.error("Failed to save project:", err);
      toast.error(err.message || "Failed to save project");
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this project?")) {
      try {
        await deleteProjectAction(id);
        toast.success("Project deleted successfully");
        loadData();
      } catch (err: any) {
        console.error("Failed to delete project:", err);
        toast.error(err.message || "Failed to delete project");
      }
    }
  };

  const handleExportCSV = () => {
    if (projects.length === 0) {
      toast.error("No projects to export.");
      return;
    }
    const csvHeader = "Code,Name,Coordinator,Status,Billing Type,Start Date,End Date,Estimated Cost\n";
    const csvRows = projects
      .map(
        (p) =>
          `"${p.code}","${p.name}","${p.coordinatorName}","${p.status}","${p.billingType}","${p.startDate || "-"}","${
            p.endDate || "-"
          }","${p.estimatedCost || "0"}"`
      )
      .join("\n");
    const blob = new Blob([csvHeader + csvRows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `client_projects.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted">
            Overview of client projects, coordinators, and billing structures.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <FileDown className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" /> Add Project
          </button>
        </div>
      </div>

      {/* Projects List */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Project Name</th>
                <th className="px-4 py-3 font-medium">Coordinator</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Billing</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Dates</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    Loading projects...
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    No projects found. Get started by adding a project.
                  </td>
                </tr>
              ) : (
                projects.map((project) => (
                  <tr key={project.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 text-muted text-xs font-mono">{project.code}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{project.name}</td>
                    <td className="px-4 py-3 text-muted flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-amber-500" />
                      <span>{project.coordinatorName}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                          project.status === "Active"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                            : project.status === "Completed"
                            ? "bg-sky-500/10 text-sky-500 border-sky-500/20"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                        }`}
                      >
                        {project.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted capitalize">
                      {project.billingType === "fixed" ? (
                        <span className="text-xs">Fixed Bid (${project.fixedCost || "0"})</span>
                      ) : project.billingType === "non-billable" ? (
                        <span className="text-xs">Non-Billable</span>
                      ) : (
                        <span className="text-xs">Hourly (${project.defaultBillingRate || "0"}/hr)</span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted text-xs">
                      {project.startDate && project.endDate ? (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {project.startDate} to {project.endDate}
                        </span>
                      ) : (
                        <span>-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(project)}
                          className="p-1 rounded border border-border bg-background text-muted hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(project.id)}
                          className="p-1 rounded border border-border bg-background text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-2xl bg-card border border-border shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {modalMode === "add" ? "Create Project" : "Edit Project"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="h-8 w-8 rounded-full border border-border flex items-center justify-center text-muted hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Project Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Website Redesign"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Assign Coordinator</label>
                  <select
                    value={formData.coordinatorId}
                    onChange={(e) => setFormData({ ...formData, coordinatorId: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="">Unassigned</option>
                    {coordinators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.firstName} {c.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Project Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="Active">Active</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Billing Model</label>
                  <select
                    value={formData.billingType}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      billingType: e.target.value,
                      ...(e.target.value === "non-billable" ? { defaultBillingRate: "", fixedCost: "" } : {})
                    })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="hourly">Hourly Billing</option>
                    <option value="fixed">Fixed Bid</option>
                    <option value="non-billable">Non-Billable</option>
                  </select>
                </div>

                {formData.billingType === "hourly" ? (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Hourly Rate (USD)</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={formData.defaultBillingRate}
                      onChange={(e) => setFormData({ ...formData, defaultBillingRate: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                ) : formData.billingType === "fixed" ? (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Fixed Budget (USD)</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={formData.fixedCost}
                      onChange={(e) => setFormData({ ...formData, fixedCost: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted">Billing Rate / Cost</label>
                    <input
                      type="text"
                      disabled
                      value="Not Applicable (Non-Billable)"
                      className="w-full rounded-lg border border-border bg-background/50 px-3 py-2 text-sm text-muted cursor-not-allowed outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Start Date</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">End Date</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the scope of this project..."
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
