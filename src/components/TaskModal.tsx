"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import Select, { type MultiValue } from "react-select";
import type { Task, TaskStatus, TaskBillingType } from "@/lib/tasks";
import { Project, fetchProjectsAction, fetchUsersAction, User } from "@/app/actions";
import {
  FileText,
  Clock,
  Users,
  type LucideIcon,
} from "lucide-react"; // icons for tabs [web:11][web:21][web:23][web:24]

type Mode = "add" | "edit";
type TabKey = "details" | "time" | "people";

type Props = {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  onSave: (task: Task) => void;
  nextId: number;
  task?: Task | null;
  projectFilter?: (p: Project) => boolean;
  defaultAssigneeIds?: number[];
};

// type EmployeeOption = { value: number; label: string }; // moved inside TaskModal

type TabConfig = {
  key: TabKey;
  label: string;
  icon: LucideIcon;
};

const tabs: TabConfig[] = [
  { key: "details", label: "Details", icon: FileText },
  { key: "time", label: "Time & Billing", icon: Clock },
  { key: "people", label: "Assignees", icon: Users },
];

function todayISO() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function TaskModal({
  open,
  mode,
  onClose,
  onSave,
  nextId,
  task,
  projectFilter,
  defaultAssigneeIds,
}: Props) {
  const isEdit = mode === "edit";

  const [projectOptions, setProjectOptions] = useState<Project[]>([]);
  const [employeeOptions, setEmployeeOptions] = useState<User[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("details");

  const [projectId, setProjectId] = useState<number | null>(null);
  const [taskName, setTaskName] = useState("");
  const [estimatedHours, setEstimatedHours] = useState<string>("0");
  const [assigneeIds, setAssigneeIds] = useState<number[]>([]);
  const [startDate, setStartDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [status, setStatus] = useState<TaskStatus>("Not Started");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High" | "Critical">("Medium");
  const [billingType, setBillingType] =
    useState<TaskBillingType>("billable");
  const [description, setDescription] = useState("");
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [existingAttachmentNames, setExistingAttachmentNames] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    setLoadingOptions(true);
    Promise.all([fetchProjectsAction(), fetchUsersAction()]).then(([p, u]) => {
      const filteredP = projectFilter ? p.filter(projectFilter) : p;
      const sortedP = [...filteredP].sort((a, b) => a.name.localeCompare(b.name));
      setProjectOptions(sortedP);
      setEmployeeOptions(u.filter((user) => {
        const roles = user.role ? user.role.split(",") : [];
        return roles.includes("employee") || roles.includes("teamLead");
      }));
      setLoadingOptions(false);
    });

    if (isEdit && task) {
      setProjectId(task.projectId);
      setTaskName(task.name);
      setEstimatedHours(task.estimatedHours != null ? String(task.estimatedHours) : "0");
      setAssigneeIds(task.assigneeIds);
      setStartDate(task.date);
      setDueDate(task.dueDate || "");
      setStatus(task.status);
      setPriority(task.priority || "Medium");
      setBillingType(task.billingType ?? "billable");
      setDescription(task.description || "");
      setExistingAttachmentNames(task.attachmentFileNames || []);
      setAttachmentFiles([]);
      setError("");
      setFieldErrors({});
      setActiveTab("details");
    } else {
      setProjectId(null);
      setTaskName("");
      setEstimatedHours("0");
      setAssigneeIds(defaultAssigneeIds || []);
      setStartDate(todayISO());
      setDueDate("");
      setStatus("Not Started");
      setPriority("Medium");
      setBillingType("billable");
      setDescription("");
      setExistingAttachmentNames([]);
      setAttachmentFiles([]);
      setError("");
      setFieldErrors({});
      setActiveTab("details");
    }
  }, [open, isEdit, task]);

  if (!open) return null;

  const validateDetailsTab = () => {
    const errors: Record<string, string> = {};
    if (projectId == null) {
      errors.projectId = "Project is required";
    }
    if (!taskName.trim()) {
      errors.taskName = "Task name is required";
    }
    if (!startDate) {
      errors.startDate = "Start date is required";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validateDetailsTab()) {
      setActiveTab("details");
      return;
    }

    const estHours = Number(estimatedHours) || 0;
    const existingWorkedHours = isEdit && task ? (task.workedHours || 0) : 0;

    if (status === "Completed" && estHours > 0 && existingWorkedHours <= 0) {
      setFieldErrors({ status: "Cannot mark completed with 0 worked hours" });
      toast.error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
      setActiveTab("details");
      return;
    }

    const project = projectOptions.find((p) => p.id === projectId);
    if (!project) {
      setFieldErrors({ projectId: "Selected project not found" });
      setActiveTab("details");
      return;
    }

    setIsSubmitting(true);
    let uploadedFilenames: string[] = [];

    try {
      if (attachmentFiles.length > 0) {
        const formData = new FormData();
        attachmentFiles.forEach((file) => {
          formData.append("files", file);
        });

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Failed to upload files");
        }

        const data = await res.json();
        uploadedFilenames = data.filenames;
      }

      const combinedFileNames = [
        ...existingAttachmentNames,
        ...uploadedFilenames,
      ];

      const newTask: Task = {
        id: isEdit && task ? task.id : nextId,
        projectId: project.id,
        projectName: project.name,
        name: taskName.trim(),
        workedHours: isEdit && task ? (task.workedHours ?? 0) : 0,
        estimatedHours: estHours,
        assigneeIds,
        date: startDate,
        dueDate: dueDate || undefined,
        status,
        priority,
        billingType,
        description: description.trim() || undefined,
        attachmentFileNames: combinedFileNames,
      };

      onSave(newTask);
      onClose();
    } catch (err: any) {
      setError(err.message || "Something went wrong while saving the task.");
      setActiveTab("details");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setError("");
    setFieldErrors({});
    onClose();
  };

  const goNext = () => {
    if (activeTab === "details") {
      if (!validateDetailsTab()) {
        return;
      }
      setFieldErrors({});
      setError("");
      setActiveTab("time");
    } else if (activeTab === "time") {
      setFieldErrors({});
      setError("");
      setActiveTab("people");
    }
  };

  const goBack = () => {
    if (activeTab === "time") setActiveTab("details");
    else if (activeTab === "people") setActiveTab("time");
  };

  const isFirstStep = activeTab === "details";
  const isLastStep = activeTab === "people";

  const getEmployeeName = (id: number) =>
    employeeOptions.find((e) => e.id === id)?.name ?? "Unknown";

  const customSelectStyles = {
    control: (base: any, state: any) => ({
      ...base,
      backgroundColor: "var(--background)",
      borderColor: state.isFocused
        ? "rgb(16 185 129)"
        : "var(--border)",
      boxShadow: state.isFocused
        ? "0 0 0 1px rgba(16,185,129,0.4)"
        : "none",
      minHeight: "2.5rem",
      borderRadius: "0.5rem",
      cursor: "pointer",
      ":hover": {
        borderColor: state.isFocused
          ? "rgb(16 185 129)"
          : "var(--border)",
      },
    }),
    valueContainer: (base: any) => ({
      ...base,
      padding: "0 0.75rem",
      gap: 0,
    }),
    placeholder: (base: any) => ({
      ...base,
      color: "var(--muted)",
      fontSize: "0.875rem",
    }),
    multiValue: () => ({
      display: "none",
    }),
    input: (base: any) => ({
      ...base,
      color: "var(--foreground)",
      fontSize: "0.875rem",
    }),
    indicatorSeparator: () => ({
      display: "none",
    }),
    dropdownIndicator: (base: any, state: any) => ({
      ...base,
      color: state.isFocused
        ? "rgb(16 185 129)"
        : "var(--muted)",
      paddingRight: "0.5rem",
      ":hover": {
        color: "rgb(16 185 129)",
      },
    }),
    menu: (base: any) => ({
      ...base,
      backgroundColor: "var(--card)",
      borderRadius: "0.5rem",
      overflow: "hidden",
      border: "1px solid var(--border)",
      boxShadow:
        "0 10px 15px -3px rgba(15,23,42,0.25), 0 4px 6px -4px rgba(15,23,42,0.2)",
      zIndex: 9999,
    }),
    menuList: (base: any) => ({
      ...base,
      paddingTop: 4,
      paddingBottom: 4,
    }),
    menuPortal: (base: any) => ({
      ...base,
      zIndex: 9999,
    }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: "0.875rem",
      padding: "0.4rem 0.75rem",
      backgroundColor: state.isSelected
        ? "rgba(16,185,129,0.12)"
        : state.isFocused
          ? "rgba(148,163,184,0.15)"
          : "transparent",
      color: "var(--foreground)",
      cursor: "pointer",
    }),
  };

  const selectedProject = projectOptions.find((p) => p.id === projectId);
  const projectMemberIds = selectedProject
    ? [
        ...(selectedProject.teamMemberIds || []),
        ...(selectedProject.teamLeadId ? [selectedProject.teamLeadId] : []),
        ...(selectedProject.managerId ? [selectedProject.managerId] : []),
        // ...(selectedProject.coordinatorId ? [selectedProject.coordinatorId] : []), // COORDINATOR FEATURE COMMENTED OUT
      ]
    : [];

  const filteredEmployees = employeeOptions.filter((e) =>
    projectMemberIds.includes(e.id)
  );

  type EmployeeOption = { value: number; label: string };
  const employeeSelectOptions: EmployeeOption[] = filteredEmployees.map((e) => ({
    value: e.id,
    label: e.name,
  }));

  const selectedEmployeeOptions: EmployeeOption[] =
    employeeSelectOptions.filter((opt) => assigneeIds.includes(opt.value));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
      <div className="relative w-full max-w-2xl rounded-2xl bg-card text-foreground shadow-2xl border border-border max-h-[90vh] overflow-visible flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">
            {isEdit ? "Edit Task" : "Add Task"}
          </h2>
          <button
            onClick={resetAndClose}
            className="h-7 w-7 rounded-full border border-border text-muted hover:bg-muted"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border px-6 bg-card/80">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex items-center gap-2 px-3 py-3 text-sm font-medium transition-colors ${isActive
                  ? "text-emerald-500"
                  : "text-muted hover:text-foreground"
                  }`}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 bg-emerald-500" />
                )}
              </button>
            );
          })}
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-4 bg-background"
        >
          {/* DETAILS TAB */}
          {activeTab === "details" && (
            <>
              {/* Project select */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">
                    Project<span className="text-red-500">*</span>
                  </label>
                  {fieldErrors.projectId && (
                    <span className="text-[11px] font-medium text-red-500 animate-in fade-in">
                      {fieldErrors.projectId}
                    </span>
                  )}
                </div>
                <select
                  value={projectId == null ? "" : String(projectId)}
                  onChange={(e) => {
                    const nextProjId = e.target.value === "" ? null : Number(e.target.value);
                    setProjectId(nextProjId);
                    if (nextProjId !== null) {
                      setFieldErrors((prev) => ({ ...prev, projectId: "" }));
                      const proj = projectOptions.find((p) => p.id === nextProjId);
                      if (proj) {
                        const memberIds = [
                          ...(proj.teamMemberIds || []),
                          ...(proj.teamLeadId ? [proj.teamLeadId] : []),
                          ...(proj.managerId ? [proj.managerId] : []),
                          // ...(proj.coordinatorId ? [proj.coordinatorId] : []), // COORDINATOR FEATURE COMMENTED OUT
                        ];
                        setAssigneeIds((prev) => prev.filter((id) => memberIds.includes(id)));
                      } else {
                        setAssigneeIds([]);
                      }
                    } else {
                      setAssigneeIds([]);
                    }
                  }}
                  className={`w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors ${
                    fieldErrors.projectId
                      ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
                      : "border-border focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  }`}
                  disabled={projectOptions.length === 0}
                >
                  <option value="">
                    {projectOptions.length === 0
                      ? "No projects available. Add a project first."
                      : "Select project"}
                  </option>
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Task name */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">
                    Task Name<span className="text-red-500">*</span>
                  </label>
                  {fieldErrors.taskName && (
                    <span className="text-[11px] font-medium text-red-500 animate-in fade-in">
                      {fieldErrors.taskName}
                    </span>
                  )}
                </div>
                <input
                  value={taskName}
                  onChange={(e) => {
                    setTaskName(e.target.value);
                    if (e.target.value.trim()) {
                      setFieldErrors((prev) => ({ ...prev, taskName: "" }));
                    }
                  }}
                  className={`w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors ${
                    fieldErrors.taskName
                      ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
                      : "border-border focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Start Date */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground">
                      Start Date<span className="text-red-500">*</span>
                    </label>
                    {fieldErrors.startDate && (
                      <span className="text-[11px] font-medium text-red-500 animate-in fade-in">
                        {fieldErrors.startDate}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value) {
                        setFieldErrors((prev) => ({ ...prev, startDate: "" }));
                      }
                    }}
                    className={`w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors ${
                      fieldErrors.startDate
                        ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
                        : "border-border focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                    }`}
                  />
                </div>

                {/* Due Date */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              {/* Status & Priority */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground">
                      Status
                    </label>
                    {fieldErrors.status && (
                      <span className="text-[11px] font-medium text-red-500 animate-in fade-in">
                        {fieldErrors.status}
                      </span>
                    )}
                  </div>
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as TaskStatus);
                      setFieldErrors((prev) => ({ ...prev, status: "" }));
                    }}
                    className={`w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors ${
                      fieldErrors.status
                        ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/40"
                        : "border-border focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                    }`}
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              {/* Task Description */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Task Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (val.length > 500) {
                      toast.error("Max characters limit reached");
                      val = val.substring(0, 500);
                    }
                    setDescription(val);
                  }}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  placeholder="Provide task details or instructions..."
                />
                <div className="flex justify-end text-[10px] text-muted-foreground">
                  {description.length} / 500 characters
                </div>
              </div>

              {/* Task Attachment */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">
                  Attachment Files
                </label>
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    if (e.target.files) {
                      const newFiles = Array.from(e.target.files);
                      setAttachmentFiles((prev) => [...prev, ...newFiles]);
                    }
                  }}
                  className="block w-full text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground hover:file:bg-muted/80"
                />

                {/* Staged new files list */}
                {attachmentFiles.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] text-muted">New files to attach:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {attachmentFiles.map((file, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs text-foreground">
                          {file.name}
                          <button
                            type="button"
                            onClick={() => setAttachmentFiles((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-400 font-bold"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Existing attachments list */}
                {existingAttachmentNames.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] text-muted">Existing attachments:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {existingAttachmentNames.map((name, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-500">
                          📎 {(() => {
                            const base = name.split("/").pop() || name;
                            return base.includes("-") ? base.substring(base.indexOf("-") + 1) : base;
                          })()}
                          <button
                            type="button"
                            onClick={() => setExistingAttachmentNames((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-400 font-bold ml-1"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* TIME TAB */}
          {activeTab === "time" && (
            <>
              {/* Billing type */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Billing type
                </label>
                <select
                  value={billingType}
                  onChange={(e) =>
                    setBillingType(e.target.value as TaskBillingType)
                  }
                  className="w-full max-w-xs rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                >
                  <option value="billable">Billable</option>
                  <option value="non-billable">Non‑billable</option>
                </select>
                <p className="text-[11px] text-muted">
                  Billable hours are included in invoices; non‑billable are for
                  internal tracking only.
                </p>
              </div>



              {/* Estimated hours */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Estimated Hours
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(e.target.value)}
                  disabled={status === "Completed"}
                  className="w-full max-w-xs rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <p className="text-[11px] text-muted">
                  This field is for informational purposes only and will not be added to timesheets.
                </p>
              </div>
            </>
          )}

          {/* PEOPLE TAB */}
          {activeTab === "people" && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">
                Assigned to
              </label>
              <p className="text-[11px] text-muted">
                Select one or more employees who worked on this task.
              </p>

              {assigneeIds.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {assigneeIds.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-500"
                    >
                      {getEmployeeName(id)}
                      <button
                        type="button"
                        onClick={() =>
                          setAssigneeIds((prev) =>
                            prev.filter((x) => x !== id)
                          )
                        }
                        className="text-[10px] leading-none"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <Select
                isMulti
                options={employeeSelectOptions}
                value={selectedEmployeeOptions}
                onChange={(newValue) => {
                  const arr = (newValue as MultiValue<EmployeeOption>) ?? [];
                  const ids = arr.map((opt) => opt.value);
                  setAssigneeIds(ids);
                }}
                placeholder="Select employee(s)"
                classNamePrefix="react-select"
                styles={customSelectStyles}
                isClearable={false}
                components={{ ClearIndicator: () => null }}
                menuPlacement="auto"
                menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                menuPosition="fixed"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/30 rounded-md px-3 py-2">
              {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-3 bg-card">
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            {!isFirstStep && (
              <button
                type="button"
                onClick={goBack}
                className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted"
              >
                Back
              </button>
            )}

            {!isLastStep && (
              <button
                type="button"
                onClick={goNext}
                className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
              >
                Next
              </button>
            )}

            {isLastStep && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={(e) => {
                  const form =
                    (e.currentTarget.parentElement
                      ?.parentElement?.previousElementSibling as HTMLFormElement) ||
                    null;
                  form?.requestSubmit();
                }}
                className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Save"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
