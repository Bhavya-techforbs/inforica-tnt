"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import Select from "react-select";
import {
  ArrowLeft,
  Search,
  RotateCcw,
  Sparkles,
  Calendar,
  Clock,
  CheckCircle2,
  FolderKanban,
  Users,
  Briefcase,
  UserCheck,
  Building2,
  Inbox,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns,
  Eye,
  SlidersHorizontal,
  X,
  Check,
  FileSpreadsheet,
  Download,
  FilterX
} from "lucide-react";
import { fetchAllDetailsReportAction, type AllDetailsReportItem } from "@/app/actions";
import { toast } from "react-hot-toast";
import * as XLSX from "xlsx";
import TaskActivityLogModal from "@/components/TaskActivityLogModal";

// Badges
function StatusBadge({ status }: { status: string }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border whitespace-nowrap";
  if (status === "Completed") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Completed</span>;
  }
  if (status === "In Progress") {
    return <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>In Progress</span>;
  }
  if (status === "On Hold") {
    return <span className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/40`}>On Hold</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-400 border-slate-500/40`}>Not Started</span>;
}

function PriorityBadge({ priority }: { priority: string }) {
  const base = "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border whitespace-nowrap";
  if (priority === "Critical" || priority === "High") {
    return <span className={`${base} bg-rose-500/10 text-rose-500 border-rose-500/30`}>{priority}</span>;
  }
  if (priority === "Medium") {
    return <span className={`${base} bg-amber-500/10 text-amber-500 border-amber-500/30`}>Medium</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-400 border-slate-500/30`}>Low</span>;
}

function BillingBadge({ type }: { type: string }) {
  const isBillable = type.toLowerCase() === "billable" || type.toLowerCase() === "hourly" || type.toLowerCase() === "fixed";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border whitespace-nowrap ${
        isBillable ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30" : "bg-slate-500/10 text-slate-400 border-slate-500/30"
      }`}
    >
      {type}
    </span>
  );
}

function formatDateDisplay(dStr?: string | null) {
  if (!dStr) return "-";
  try {
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric"
    });
  } catch {
    return dStr;
  }
}

type DatePreset = "" | "all" | "today" | "yesterday" | "this_week" | "last_week" | "this_month" | "last_month" | "this_quarter" | "this_year" | "custom";
type DateFieldType = "startDate" | "dueDate" | "createdAt" | "updatedAt";

interface SelectOption {
  value: string;
  label: string;
}

export default function AllDetailsReportPage() {
  const [allTasks, setAllTasks] = useState<AllDetailsReportItem[]>([]);
  const [filterOptions, setFilterOptions] = useState<{
    clients: { id: number; name: string; status: string }[];
    projects: { id: number; name: string; code: string; status: string; billingType?: string | null; clientId: number }[];
    employees: { id: number; name: string; email: string; role: string; department: string; departmentId?: number | null; avatarUrl?: string | null }[];
    admins: { id: number; name: string; email: string; role: string; department?: string }[];
    coordinators: { id: number; name: string; email: string }[];
    managers: { id: number; name: string; email: string }[];
    teamLeads: { id: number; name: string; email: string }[];
    departments: { id: number; name: string }[];
  }>({
    clients: [],
    projects: [],
    employees: [],
    admins: [],
    coordinators: [],
    managers: [],
    teamLeads: [],
    departments: []
  });

  const [isLoading, setIsLoading] = useState(true);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Active Report Data (frozen when generated, until regenerated)
  const [generatedData, setGeneratedData] = useState<AllDetailsReportItem[]>([]);

  // Filter States - Default all empty
  const [datePreset, setDatePreset] = useState<DatePreset>("");
  const [dateField, setDateField] = useState<DateFieldType>("startDate");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [clientStatusFilter, setClientStatusFilter] = useState<string>("");

  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>("");
  const [projectBillingFilter, setProjectBillingFilter] = useState<string>("");

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");

  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState<string>("");
  const [selectedAdminId, setSelectedAdminId] = useState<string>("");
  const [selectedManagerId, setSelectedManagerId] = useState<string>("");
  const [selectedTeamLeadId, setSelectedTeamLeadId] = useState<string>("");

  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [selectedBillingType, setSelectedBillingType] = useState<string>("");

  const [queueFilterMode, setQueueFilterMode] = useState<string>("");
  const [workedHoursFilter, setWorkedHoursFilter] = useState<string>("");

  const [searchKeyword, setSearchKeyword] = useState("");

  // Table View States
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "id",
    direction: "desc"
  });

  // Column Visibility
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    id: true,
    name: true,
    project: true,
    client: true,
    coordinator: false, // COORDINATOR FEATURE COMMENTED OUT
    managerTeamLead: true,
    assignees: true,
    status: true,
    priority: true,
    billingType: true,
    hours: true,
    dates: true,
    createdAt: true,
    queueAudit: true
  });
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false);
  const colDropdownRef = useRef<HTMLDivElement>(null);

  // Modals
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [selectedTaskForActivity, setSelectedTaskForActivity] = useState<{
    projectId: number;
    projectName: string;
    taskName: string;
  } | null>(null);

  // Custom react-select Styles
  const customSelectStyles = {
    control: (base: any, state: any) => ({
      ...base,
      backgroundColor: "var(--background)",
      borderColor: state.isFocused ? "rgb(16 185 129)" : "var(--border)",
      boxShadow: state.isFocused ? "0 0 0 1px rgba(16,185,129,0.3)" : "none",
      minHeight: "2.35rem",
      height: "2.35rem",
      borderRadius: "0.75rem",
      cursor: "pointer",
      fontSize: "0.75rem",
      transition: "all 0.15s ease",
      ":hover": {
        borderColor: state.isFocused ? "rgb(16 185 129)" : "var(--border)",
      },
    }),
    valueContainer: (base: any) => ({
      ...base,
      padding: "0 0.6rem",
      height: "2.35rem",
    }),
    placeholder: (base: any) => ({
      ...base,
      color: "var(--muted)",
      fontSize: "0.75rem",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    }),
    singleValue: (base: any) => ({
      ...base,
      color: "var(--foreground)",
      fontSize: "0.75rem",
      fontWeight: 500,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    }),
    input: (base: any) => ({
      ...base,
      color: "var(--foreground)",
      fontSize: "0.75rem",
      margin: 0,
      padding: 0,
    }),
    indicatorSeparator: () => ({
      display: "none",
    }),
    dropdownIndicator: (base: any, state: any) => ({
      ...base,
      color: state.isFocused ? "rgb(16 185 129)" : "var(--muted)",
      padding: "0 0.4rem",
      ":hover": {
        color: "rgb(16 185 129)",
      },
    }),
    clearIndicator: (base: any) => ({
      ...base,
      padding: "0 0.2rem",
      color: "var(--muted)",
      cursor: "pointer",
      ":hover": {
        color: "var(--foreground)",
      },
    }),
    menu: (base: any) => ({
      ...base,
      backgroundColor: "var(--card)",
      borderRadius: "0.75rem",
      overflow: "hidden",
      border: "1px solid var(--border)",
      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.35), 0 8px 10px -6px rgba(0,0,0,0.25)",
      zIndex: 9999,
    }),
    menuList: (base: any) => ({
      ...base,
      paddingTop: 4,
      paddingBottom: 4,
      maxHeight: "220px",
    }),
    menuPortal: (base: any) => ({
      ...base,
      zIndex: 9999,
    }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: "0.75rem",
      padding: "0.45rem 0.65rem",
      backgroundColor: state.isSelected
        ? "rgba(16,185,129,0.18)"
        : state.isFocused
          ? "rgba(148,163,184,0.12)"
          : "transparent",
      color: state.isSelected ? "rgb(16 185 129)" : "var(--foreground)",
      cursor: "pointer",
      ":active": {
        backgroundColor: "rgba(16,185,129,0.25)",
      },
    }),
  };

  // Close column dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (colDropdownRef.current && !colDropdownRef.current.contains(event.target as Node)) {
        setIsColumnDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch initial data
  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await fetchAllDetailsReportAction();
      setAllTasks(res.items);
      setFilterOptions(res.filterOptions);
      // NOTE: Table is not shown initially as requested
      setGeneratedData([]);
      setHasGenerated(false);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load report data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Date Preset Handler
  const handleDatePresetChange = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();

    const formatYMD = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    if (!preset || preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    if (preset === "today") {
      const todayStr = formatYMD(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "yesterday") {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const str = formatYMD(y);
      setStartDate(str);
      setEndDate(str);
    } else if (preset === "this_week") {
      const first = new Date(now);
      first.setDate(now.getDate() - now.getDay()); // Sunday
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(now));
    } else if (preset === "last_week") {
      const first = new Date(now);
      first.setDate(now.getDate() - now.getDay() - 7);
      const last = new Date(first);
      last.setDate(first.getDate() + 6);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(last));
    } else if (preset === "this_month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(now));
    } else if (preset === "last_month") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(last));
    } else if (preset === "this_quarter") {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const first = new Date(now.getFullYear(), qMonth, 1);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(now));
    } else if (preset === "this_year") {
      const first = new Date(now.getFullYear(), 0, 1);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(now));
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setDatePreset("");
    setDateField("startDate");
    setStartDate("");
    setEndDate("");

    setSelectedClientId("");
    setClientStatusFilter("");

    setSelectedProjectId("");
    setProjectStatusFilter("");
    setProjectBillingFilter("");

    setSelectedEmployeeId("");
    setSelectedDepartment("");

    setSelectedCoordinatorId("");
    setSelectedAdminId("");
    setSelectedManagerId("");
    setSelectedTeamLeadId("");

    setSelectedStatuses([]);
    setSelectedPriorities([]);
    setSelectedBillingType("");

    setQueueFilterMode("");
    setWorkedHoursFilter("");

    setSearchKeyword("");
    setTableSearch("");
    setGeneratedData([]);
    setHasGenerated(false);
    toast.success("Filters reset to default");
  };

  // Filter Computation Function
  const computeFilteredData = () => {
    return allTasks.filter((task) => {
      // 1. Text Keyword Search
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase();
        const matchName = task.name.toLowerCase().includes(q);
        const matchDesc = (task.description || "").toLowerCase().includes(q) || (task.workDescription || "").toLowerCase().includes(q);
        const matchProj = task.projectName.toLowerCase().includes(q) || task.projectCode.toLowerCase().includes(q);
        const matchClient = task.clientName.toLowerCase().includes(q);
        const matchAssignees = task.assignees.some((a) => a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q));
        const matchCoord = task.coordinator?.name.toLowerCase().includes(q);
        const matchMgr = task.manager?.name.toLowerCase().includes(q);
        const matchTL = task.teamLead?.name.toLowerCase().includes(q);

        if (!matchName && !matchDesc && !matchProj && !matchClient && !matchAssignees && !matchCoord && !matchMgr && !matchTL) {
          return false;
        }
      }

      // 2. Date Filtering
      if (startDate || endDate) {
        let taskDateStr = "";
        if (dateField === "startDate") taskDateStr = task.startDate;
        else if (dateField === "dueDate") taskDateStr = task.dueDate;
        else if (dateField === "createdAt") taskDateStr = task.createdAt.split("T")[0];
        else if (dateField === "updatedAt") taskDateStr = task.updatedAt.split("T")[0];

        if (!taskDateStr) return false;

        const targetDate = new Date(taskDateStr);
        if (isNaN(targetDate.getTime())) return false;

        if (startDate) {
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (targetDate < s) return false;
        }
        if (endDate) {
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (targetDate > e) return false;
        }
      }

      // 3. Client Filter
      if (selectedClientId && selectedClientId !== "all") {
        if (String(task.clientId) !== selectedClientId) return false;
      }
      if (clientStatusFilter && clientStatusFilter !== "all") {
        if (task.clientStatus !== clientStatusFilter) return false;
      }

      // 4. Project Filter
      if (selectedProjectId && selectedProjectId !== "all") {
        if (String(task.projectId) !== selectedProjectId) return false;
      }
      if (projectStatusFilter && projectStatusFilter !== "all") {
        if (task.projectStatus !== projectStatusFilter) return false;
      }
      if (projectBillingFilter && projectBillingFilter !== "all") {
        if (task.projectBillingType.toLowerCase() !== projectBillingFilter.toLowerCase()) return false;
      }

      // 5. Employee / Assignee Filter (Staff only)
      if (selectedEmployeeId && selectedEmployeeId !== "all") {
        const hasMatchingAssignee = task.assignees.some((a) => String(a.id) === selectedEmployeeId);
        if (!hasMatchingAssignee) return false;
      }
      if (selectedDepartment && selectedDepartment !== "all") {
        const hasMatchingDept = task.assignees.some((a) => (a.department || "").toLowerCase() === selectedDepartment.toLowerCase());
        if (!hasMatchingDept) return false;
      }

      // 6. Leadership & Admin Filter
      if (selectedCoordinatorId && selectedCoordinatorId !== "all") {
        if (!task.coordinator || String(task.coordinator.id) !== selectedCoordinatorId) return false;
      }
      if (selectedManagerId && selectedManagerId !== "all") {
        if (!task.manager || String(task.manager.id) !== selectedManagerId) return false;
      }
      if (selectedTeamLeadId && selectedTeamLeadId !== "all") {
        if (!task.teamLead || String(task.teamLead.id) !== selectedTeamLeadId) return false;
      }
      if (selectedAdminId && selectedAdminId !== "all") {
        const adminObj = filterOptions.admins.find((a) => String(a.id) === selectedAdminId);
        const adminName = adminObj ? adminObj.name.toLowerCase() : "";
        const matchReported = task.reportedTo && task.reportedTo.toLowerCase().includes(adminName);
        const matchManager = task.manager && String(task.manager.id) === selectedAdminId;
        const matchAssignee = task.assignees.some((a) => String(a.id) === selectedAdminId);
        if (!matchReported && !matchManager && !matchAssignee) return false;
      }

      // 7. Status Filter
      if (selectedStatuses.length > 0) {
        if (!selectedStatuses.includes(task.status)) return false;
      }

      // 8. Priority Filter
      if (selectedPriorities.length > 0) {
        if (!selectedPriorities.includes(task.priority)) return false;
      }

      // 9. Billing Type Filter
      if (selectedBillingType && selectedBillingType !== "all") {
        if (task.billingType.toLowerCase() !== selectedBillingType.toLowerCase()) return false;
      }

      // 10. Queue & Assignment Filter Mode
      if (queueFilterMode === "assigned") {
        if (task.assignees.length === 0) return false;
      } else if (queueFilterMode === "queue") {
        if (task.assignees.length > 0) return false;
      } else if (queueFilterMode === "claimed") {
        if (!task.claimedBy) return false;
      } else if (queueFilterMode === "rejected") {
        if (task.rejectedCount === 0) return false;
      }

      // 11. Worked Hours Filter
      if (workedHoursFilter === "with_hours") {
        if (task.workedHours <= 0) return false;
      } else if (workedHoursFilter === "zero_hours") {
        if (task.workedHours > 0) return false;
      }

      return true;
    });
  };

  // Generate Report Handler
  const handleGenerateReport = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const results = computeFilteredData();
      setGeneratedData(results);
      setHasGenerated(true);
      setCurrentPage(1);
      setIsGenerating(false);
      toast.success(`Generated report with ${results.length} matching task(s)`);
    }, 200);
  };

  // Filtered & Sorted Display Data
  const displayedData = useMemo(() => {
    let list = [...generatedData];

    if (tableSearch.trim()) {
      const q = tableSearch.toLowerCase();
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.projectName.toLowerCase().includes(q) ||
          item.projectCode.toLowerCase().includes(q) ||
          item.clientName.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q) ||
          item.priority.toLowerCase().includes(q) ||
          (item.coordinator?.name || "").toLowerCase().includes(q) ||
          item.assignees.some((a) => a.name.toLowerCase().includes(q))
      );
    }

    if (sortConfig.key) {
      list.sort((a, b) => {
        let valA: any = "";
        let valB: any = "";

        switch (sortConfig.key) {
          case "id":
            valA = a.id;
            valB = b.id;
            break;
          case "name":
            valA = a.name.toLowerCase();
            valB = b.name.toLowerCase();
            break;
          case "project":
            valA = a.projectName.toLowerCase();
            valB = b.projectName.toLowerCase();
            break;
          case "client":
            valA = a.clientName.toLowerCase();
            valB = b.clientName.toLowerCase();
            break;
          case "status":
            valA = a.status;
            valB = b.status;
            break;
          case "priority":
            valA = a.priority;
            valB = b.priority;
            break;
          case "workedHours":
            valA = a.workedHours;
            valB = b.workedHours;
            break;
          case "estimatedHours":
            valA = a.estimatedHours;
            valB = b.estimatedHours;
            break;
          case "startDate":
            valA = a.startDate || "";
            valB = b.startDate || "";
            break;
          case "dueDate":
            valA = a.dueDate || "";
            valB = b.dueDate || "";
            break;
          case "createdAt":
            valA = a.createdAt || "";
            valB = b.createdAt || "";
            break;
          default:
            valA = (a as any)[sortConfig.key] || "";
            valB = (b as any)[sortConfig.key] || "";
        }

        if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
        if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return list;
  }, [generatedData, tableSearch, sortConfig]);

  // Pagination
  const totalPages = pageSize === -1 ? 1 : Math.ceil(displayedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    if (pageSize === -1) return displayedData;
    const start = (currentPage - 1) * pageSize;
    return displayedData.slice(start, start + pageSize);
  }, [displayedData, currentPage, pageSize]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalTasks = generatedData.length;
    const totalWorked = generatedData.reduce((acc, t) => acc + (t.workedHours || 0), 0);
    const totalEst = generatedData.reduce((acc, t) => acc + (t.estimatedHours || 0), 0);
    const uniqueProjects = new Set(generatedData.map((t) => t.projectId)).size;
    const uniqueClients = new Set(generatedData.map((t) => t.clientId).filter(Boolean)).size;

    const allAssignedIds = new Set<number>();
    generatedData.forEach((t) => t.assignees.forEach((a) => allAssignedIds.add(a.id)));
    const uniqueEmployees = allAssignedIds.size;

    const completedCount = generatedData.filter((t) => t.status === "Completed").length;
    const inProgressCount = generatedData.filter((t) => t.status === "In Progress").length;
    const onHoldCount = generatedData.filter((t) => t.status === "On Hold").length;
    const notStartedCount = generatedData.filter((t) => t.status === "Not Started").length;
    const unassignedCount = generatedData.filter((t) => t.assignees.length === 0).length;

    const billableTasks = generatedData.filter((t) => t.billingType.toLowerCase() === "billable").length;

    return {
      totalTasks,
      totalWorked: Number(totalWorked.toFixed(2)),
      totalEst: Number(totalEst.toFixed(2)),
      uniqueProjects,
      uniqueClients,
      uniqueEmployees,
      completedCount,
      inProgressCount,
      onHoldCount,
      notStartedCount,
      unassignedCount,
      billableTasks
    };
  }, [generatedData]);

  // Export to CSV
  const handleExportCSV = () => {
    if (generatedData.length === 0) {
      toast.error("No data available to export");
      return;
    }

    const headers = [
      "Task ID",
      "Task Name",
      "Project Code",
      "Project Name",
      "Client Name",
      "Coordinator",
      "Manager",
      "Team Lead",
      "Assignees",
      "Status",
      "Priority",
      "Billing Type",
      "Worked Hours",
      "Estimated Hours",
      "Start Date",
      "Due Date",
      "Created At",
      "Queue Status",
      "Claimed By",
      "Views Count",
      "Rejections Count",
      "Rejection Reason",
      "Description"
    ];

    const rows = generatedData.map((t) => [
      t.id,
      `"${(t.name || "").replace(/"/g, '""')}"`,
      `"${(t.projectCode || "").replace(/"/g, '""')}"`,
      `"${(t.projectName || "").replace(/"/g, '""')}"`,
      `"${(t.clientName || "").replace(/"/g, '""')}"`,
      `"${(t.coordinator?.name || "-").replace(/"/g, '""')}"`,
      `"${(t.manager?.name || "-").replace(/"/g, '""')}"`,
      `"${(t.teamLead?.name || "-").replace(/"/g, '""')}"`,
      `"${t.assignees.map((a) => a.name).join("; ") || "Unassigned"}"`,
      `"${t.status}"`,
      `"${t.priority}"`,
      `"${t.billingType}"`,
      t.workedHours,
      t.estimatedHours || 0,
      t.startDate || "",
      t.dueDate || "",
      t.createdAt ? t.createdAt.split("T")[0] : "",
      t.assignees.length === 0 ? "In Queue" : "Assigned",
      `"${(t.claimedBy?.userName || "-").replace(/"/g, '""')}"`,
      t.seenCount,
      t.rejectedCount,
      `"${(t.lastRejectionReason || "-").replace(/"/g, '""')}"`,
      `"${(t.description || "").replace(/"/g, '""')}"`
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `All_Details_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("CSV file exported successfully!");
  };

  // Export to Excel (.XLSX)
  const handleExportXLSX = () => {
    if (generatedData.length === 0) {
      toast.error("No data available to export");
      return;
    }

    try {
      const excelData = generatedData.map((t) => ({
        "Task ID": t.id,
        "Task Name": t.name,
        "Project Code": t.projectCode,
        "Project Name": t.projectName,
        "Client Name": t.clientName,
        "Coordinator": t.coordinator?.name || "-",
        "Manager": t.manager?.name || "-",
        "Team Lead": t.teamLead?.name || "-",
        "Assignees": t.assignees.map((a) => a.name).join(", ") || "Unassigned",
        "Status": t.status,
        "Priority": t.priority,
        "Billing Type": t.billingType,
        "Worked Hours": t.workedHours,
        "Estimated Hours": t.estimatedHours || 0,
        "Start Date": t.startDate || "",
        "Due Date": t.dueDate || "",
        "Created Date": t.createdAt ? t.createdAt.split("T")[0] : "",
        "Queue Status": t.assignees.length === 0 ? "In Queue" : "Assigned",
        "Claimed By": t.claimedBy?.userName || "-",
        "Views Count": t.seenCount,
        "Rejections Count": t.rejectedCount,
        "Rejection Reason": t.lastRejectionReason || "-",
        "Description": t.description || ""
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);

      // Set column widths
      worksheet["!cols"] = [
        { wch: 10 },
        { wch: 30 },
        { wch: 15 },
        { wch: 25 },
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 20 },
        { wch: 30 },
        { wch: 15 },
        { wch: 12 },
        { wch: 15 },
        { wch: 14 },
        { wch: 15 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 15 },
        { wch: 20 },
        { wch: 12 },
        { wch: 15 },
        { wch: 25 },
        { wch: 40 }
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "All Details Report");

      XLSX.writeFile(workbook, `All_Details_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Excel (.xlsx) file exported successfully!");
    } catch (err: any) {
      console.error("Export XLSX error:", err);
      toast.error("Failed to generate Excel file");
    }
  };

  // Sort click helper
  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "asc" };
    });
  };

  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Active filter count for badge indicator
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (datePreset || startDate || endDate) count++;
    if (selectedClientId) count++;
    if (clientStatusFilter) count++;
    if (selectedProjectId) count++;
    if (projectStatusFilter) count++;
    if (projectBillingFilter) count++;
    if (selectedEmployeeId) count++;
    if (selectedDepartment) count++;
    if (selectedCoordinatorId) count++;
    if (selectedAdminId) count++;
    if (selectedManagerId) count++;
    if (selectedTeamLeadId) count++;
    if (selectedStatuses.length > 0) count++;
    if (selectedPriorities.length > 0) count++;
    if (selectedBillingType) count++;
    if (queueFilterMode) count++;
    if (workedHoursFilter) count++;
    if (searchKeyword.trim()) count++;
    return count;
  }, [
    datePreset,
    startDate,
    endDate,
    selectedClientId,
    clientStatusFilter,
    selectedProjectId,
    projectStatusFilter,
    projectBillingFilter,
    selectedEmployeeId,
    selectedDepartment,
    selectedCoordinatorId,
    selectedAdminId,
    selectedManagerId,
    selectedTeamLeadId,
    selectedStatuses,
    selectedPriorities,
    selectedBillingType,
    queueFilterMode,
    workedHoursFilter,
    searchKeyword
  ]);

  // Options for react-select components
  const clientOptions: SelectOption[] = useMemo(() => {
    return filterOptions.clients.map((c) => ({
      value: String(c.id),
      label: `${c.name} (${c.status})`
    }));
  }, [filterOptions.clients]);

  const projectOptions: SelectOption[] = useMemo(() => {
    return filterOptions.projects.map((p) => ({
      value: String(p.id),
      label: p.code ? `[${p.code}] ${p.name}` : p.name
    }));
  }, [filterOptions.projects]);

  const employeeOptions: SelectOption[] = useMemo(() => {
    return filterOptions.employees.map((emp) => ({
      value: String(emp.id),
      label: emp.department ? `${emp.name} (${emp.department})` : emp.name
    }));
  }, [filterOptions.employees]);

  const departmentOptions: SelectOption[] = useMemo(() => {
    return filterOptions.departments.map((d) => ({
      value: d.name,
      label: d.name
    }));
  }, [filterOptions.departments]);

  const coordinatorOptions: SelectOption[] = useMemo(() => {
    return filterOptions.coordinators.map((c) => ({
      value: String(c.id),
      label: c.name
    }));
  }, [filterOptions.coordinators]);

  const managerOptions: SelectOption[] = useMemo(() => {
    return filterOptions.managers.map((m) => ({
      value: String(m.id),
      label: m.name
    }));
  }, [filterOptions.managers]);

  const teamLeadOptions: SelectOption[] = useMemo(() => {
    return filterOptions.teamLeads.map((tl) => ({
      value: String(tl.id),
      label: tl.name
    }));
  }, [filterOptions.teamLeads]);

  const adminOptions: SelectOption[] = useMemo(() => {
    return filterOptions.admins.map((adm) => ({
      value: String(adm.id),
      label: adm.name
    }));
  }, [filterOptions.admins]);

  const datePresetOptions: SelectOption[] = [
    { value: "all", label: "All Time (No Date Limit)" },
    { value: "today", label: "Today" },
    { value: "yesterday", label: "Yesterday" },
    { value: "this_week", label: "This Week" },
    { value: "last_week", label: "Last Week" },
    { value: "this_month", label: "This Month" },
    { value: "last_month", label: "Last Month" },
    { value: "this_quarter", label: "This Quarter" },
    { value: "this_year", label: "This Year" },
    { value: "custom", label: "Custom Date Range" }
  ];

  const dateFieldOptions: SelectOption[] = [
    { value: "startDate", label: "Task Start Date" },
    { value: "dueDate", label: "Task Due Date" },
    { value: "createdAt", label: "Created Date" },
    { value: "updatedAt", label: "Last Updated Date" }
  ];

  const projectStatusOptions: SelectOption[] = [
    { value: "Active", label: "Active" },
    { value: "On Hold", label: "On Hold" },
    { value: "Completed", label: "Completed" }
  ];

  const projectBillingOptions: SelectOption[] = [
    { value: "hourly", label: "Hourly" },
    { value: "fixed", label: "Fixed Bid" },
    { value: "non-billable", label: "Non-Billable" }
  ];

  const clientStatusOptions: SelectOption[] = [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" }
  ];

  const queueOptions: SelectOption[] = [
    { value: "assigned", label: "Assigned Tasks Only" },
    { value: "queue", label: "Unassigned / Queue Tasks Only" },
    { value: "claimed", label: "Claimed Tasks Only" },
    { value: "rejected", label: "Has Queue Rejections" }
  ];

  const billingTypeOptions: SelectOption[] = [
    { value: "billable", label: "Billable" },
    { value: "non-billable", label: "Non-Billable" }
  ];

  const workedHoursOptions: SelectOption[] = [
    { value: "with_hours", label: "With Worked Hours (> 0 hrs)" },
    { value: "zero_hours", label: "Zero Worked Hours (0 hrs)" }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Reports</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                All Details Report
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  Master Report
                </span>
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Comprehensive workspace report with searchable filters across tasks, projects, employees, clients, coordinators, queues, and dates.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-background transition shadow-sm cursor-pointer"
            title="Refresh database records"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* FILTER CONTROL PANEL */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-foreground">Report Filters & Criteria</h2>
            {activeFiltersCount > 0 ? (
              <span className="inline-flex items-center justify-center h-5 px-2 text-[10px] font-bold rounded-full bg-emerald-500 text-white">
                {activeFiltersCount} active
              </span>
            ) : (
              <span className="text-xs text-muted">(No filters applied)</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground px-2 py-1 rounded-lg hover:bg-background transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>

            <button
              type="button"
              onClick={handleGenerateReport}
              disabled={isGenerating || isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-400 transition cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <div className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 fill-current" />
                  <span>Generate Report</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filter Rows with Searchable react-select */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Keyword Search */}
          <div className="space-y-1.5 lg:col-span-2">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-muted" />
              Global Search Keyword
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Search across task title, description, project, client, assignee..."
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-emerald-500 focus:outline-none"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => setSearchKeyword("")}
                  className="absolute right-2.5 top-2.5 text-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Date Filter Field Target */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-muted" />
              Date Filter Target
            </label>
            <Select
              options={dateFieldOptions}
              value={dateFieldOptions.find((opt) => opt.value === dateField)}
              onChange={(opt) => setDateField((opt?.value as DateFieldType) || "startDate")}
              styles={customSelectStyles}
              isClearable={false}
              placeholder="--- Select Date Target ---"
            />
          </div>

          {/* Date Range Preset */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted" />
              Date Presets
            </label>
            <Select
              options={datePresetOptions}
              value={datePresetOptions.find((opt) => opt.value === datePreset) || null}
              onChange={(opt) => handleDatePresetChange((opt?.value as DatePreset) || "")}
              styles={customSelectStyles}
              isClearable
              placeholder="--- Select Date Preset ---"
            />
          </div>

          {/* Custom Date Range Pickers */}
          <div className="space-y-1.5 lg:col-span-2">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-muted" />
              Custom Date Range
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDatePreset("custom");
                  }}
                  placeholder="From Date"
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDatePreset("custom");
                  }}
                  placeholder="To Date"
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Clients Selector (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-muted" />
              Client
            </label>
            <Select
              options={clientOptions}
              value={clientOptions.find((opt) => opt.value === selectedClientId) || null}
              onChange={(opt) => setSelectedClientId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Client ---"
            />
          </div>

          {/* Projects Selector (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5 text-muted" />
              Project
            </label>
            <Select
              options={projectOptions}
              value={projectOptions.find((opt) => opt.value === selectedProjectId) || null}
              onChange={(opt) => setSelectedProjectId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Project ---"
            />
          </div>

          {/* Project Status */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Project Status</label>
            <Select
              options={projectStatusOptions}
              value={projectStatusOptions.find((opt) => opt.value === projectStatusFilter) || null}
              onChange={(opt) => setProjectStatusFilter(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Project Status ---"
            />
          </div>

          {/* Project Billing Type */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Project Billing Type</label>
            <Select
              options={projectBillingOptions}
              value={projectBillingOptions.find((opt) => opt.value === projectBillingFilter) || null}
              onChange={(opt) => setProjectBillingFilter(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Project Billing ---"
            />
          </div>

          {/* Employees / Assignees (Searchable Staff only) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted" />
              Employee / Assignee
            </label>
            <Select
              options={employeeOptions}
              value={employeeOptions.find((opt) => opt.value === selectedEmployeeId) || null}
              onChange={(opt) => setSelectedEmployeeId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Employee ---"
            />
          </div>

          {/* Department Filter (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-muted" />
              Department
            </label>
            <Select
              options={departmentOptions}
              value={departmentOptions.find((opt) => opt.value === selectedDepartment) || null}
              onChange={(opt) => setSelectedDepartment(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Department ---"
            />
          </div>

          {/* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-muted" />
              Project Coordinator
            </label>
            <Select
              options={coordinatorOptions}
              value={coordinatorOptions.find((opt) => opt.value === selectedCoordinatorId) || null}
              onChange={(opt) => setSelectedCoordinatorId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Coordinator ---"
            />
          </div>
          */}

          {/* Project Manager (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted" />
              Manager
            </label>
            <Select
              options={managerOptions}
              value={managerOptions.find((opt) => opt.value === selectedManagerId) || null}
              onChange={(opt) => setSelectedManagerId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Manager ---"
            />
          </div>

          {/* Team Lead (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted" />
              Team Lead
            </label>
            <Select
              options={teamLeadOptions}
              value={teamLeadOptions.find((opt) => opt.value === selectedTeamLeadId) || null}
              onChange={(opt) => setSelectedTeamLeadId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Team Lead ---"
            />
          </div>

          {/* Admin Filter (Searchable) */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted" />
              Admin
            </label>
            <Select
              options={adminOptions}
              value={adminOptions.find((opt) => opt.value === selectedAdminId) || null}
              onChange={(opt) => setSelectedAdminId(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Admin ---"
            />
          </div>

          {/* Client Status */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Client Status</label>
            <Select
              options={clientStatusOptions}
              value={clientStatusOptions.find((opt) => opt.value === clientStatusFilter) || null}
              onChange={(opt) => setClientStatusFilter(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Client Status ---"
            />
          </div>

          {/* Task Queue & Audit Status */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground flex items-center gap-1.5">
              <Inbox className="h-3.5 w-3.5 text-muted" />
              Task Queue & Assignment
            </label>
            <Select
              options={queueOptions}
              value={queueOptions.find((opt) => opt.value === queueFilterMode) || null}
              onChange={(opt) => setQueueFilterMode(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Queue Status ---"
            />
          </div>

          {/* Task Billing Type */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Task Billing Type</label>
            <Select
              options={billingTypeOptions}
              value={billingTypeOptions.find((opt) => opt.value === selectedBillingType) || null}
              onChange={(opt) => setSelectedBillingType(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Task Billing ---"
            />
          </div>

          {/* Worked Hours Filter */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Worked Hours</label>
            <Select
              options={workedHoursOptions}
              value={workedHoursOptions.find((opt) => opt.value === workedHoursFilter) || null}
              onChange={(opt) => setWorkedHoursFilter(opt ? opt.value : "")}
              styles={customSelectStyles}
              isClearable
              isSearchable
              placeholder="--- Select Worked Hours ---"
            />
          </div>
        </div>

        {/* Multi-toggle Statuses and Priorities */}
        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-4 text-xs">
          {/* Status Checkboxes */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground mr-1">Task Status:</span>
            {["Not Started", "In Progress", "On Hold", "Completed"].map((st) => {
              const active = selectedStatuses.includes(st);
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    if (active) setSelectedStatuses(selectedStatuses.filter((s) => s !== st));
                    else setSelectedStatuses([...selectedStatuses, st]);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/40"
                      : "bg-background text-muted border-border hover:text-foreground"
                  }`}
                >
                  {active && <Check className="h-3 w-3" />}
                  <span>{st}</span>
                </button>
              );
            })}
            {selectedStatuses.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedStatuses([])}
                className="text-muted hover:text-foreground underline text-[11px] ml-1 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Priority Checkboxes */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground mr-1">Task Priority:</span>
            {["Critical", "High", "Medium", "Low"].map((pr) => {
              const active = selectedPriorities.includes(pr);
              return (
                <button
                  key={pr}
                  type="button"
                  onClick={() => {
                    if (active) setSelectedPriorities(selectedPriorities.filter((p) => p !== pr));
                    else setSelectedPriorities([...selectedPriorities, pr]);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/40"
                      : "bg-background text-muted border-border hover:text-foreground"
                  }`}
                >
                  {active && <Check className="h-3 w-3" />}
                  <span>{pr}</span>
                </button>
              );
            })}
            {selectedPriorities.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPriorities([])}
                className="text-muted hover:text-foreground underline text-[11px] ml-1 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* INITIAL EMPTY STATE (WHEN NO REPORT HAS BEEN GENERATED YET) */}
      {!hasGenerated && (
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center space-y-4 shadow-sm">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 shadow-inner">
            <SlidersHorizontal className="h-8 w-8" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-semibold text-foreground">Ready to Generate Report</h3>
            <p className="text-xs text-muted leading-relaxed">
              Select your desired filters from the panel above (or leave empty for all records) and click the{" "}
              <strong className="text-emerald-500 font-semibold">Generate Report</strong> button to compile workspace details.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={handleGenerateReport}
              disabled={isGenerating || isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-400 transition cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <div className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 fill-current" />
                  <span>Generate Report</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* SUMMARY STATS & METRICS (ONLY AFTER GENERATED) */}
      {hasGenerated && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">Total Tasks</span>
            <div className="text-xl font-bold text-foreground">{summaryMetrics.totalTasks}</div>
            <span className="text-[10px] text-emerald-500 font-medium">
              {summaryMetrics.completedCount} Completed
            </span>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">Worked Hours</span>
            <div className="text-xl font-bold text-sky-500">{summaryMetrics.totalWorked}h</div>
            <span className="text-[10px] text-muted">Est: {summaryMetrics.totalEst}h</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">Projects Involved</span>
            <div className="text-xl font-bold text-indigo-500">{summaryMetrics.uniqueProjects}</div>
            <span className="text-[10px] text-muted">{summaryMetrics.uniqueClients} Clients</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">Employees Active</span>
            <div className="text-xl font-bold text-amber-500">{summaryMetrics.uniqueEmployees}</div>
            <span className="text-[10px] text-muted">{summaryMetrics.unassignedCount} in Queue</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">In Progress</span>
            <div className="text-xl font-bold text-sky-400">{summaryMetrics.inProgressCount}</div>
            <span className="text-[10px] text-muted">{summaryMetrics.onHoldCount} On Hold</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm space-y-1">
            <span className="text-[11px] text-muted font-medium">Billable Tasks</span>
            <div className="text-xl font-bold text-emerald-400">{summaryMetrics.billableTasks}</div>
            <span className="text-[10px] text-muted">
              {summaryMetrics.totalTasks > 0
                ? `${Math.round((summaryMetrics.billableTasks / summaryMetrics.totalTasks) * 100)}% Billable`
                : "0%"}
            </span>
          </div>
        </div>
      )}

      {/* REPORT DATA TABLE (ONLY AFTER GENERATED) */}
      {hasGenerated && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm space-y-0">
          {/* Table Header Controls */}
          <div className="p-4 border-b border-border flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-card/60">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => {
                    setTableSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Filter within generated table rows..."
                  className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-emerald-500 focus:outline-none"
                />
                {tableSearch && (
                  <button
                    type="button"
                    onClick={() => setTableSearch("")}
                    className="absolute right-2.5 top-2 text-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              {/* Rows per page */}
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <span>Show</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={-1}>All ({displayedData.length})</option>
                </select>
                <span>rows</span>
              </div>

              {/* Column Visibility Dropdown */}
              <div className="relative" ref={colDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-card transition shadow-sm cursor-pointer"
                >
                  <Columns className="h-3.5 w-3.5" />
                  <span>Columns</span>
                </button>

                {isColumnDropdownOpen && (
                  <div className="absolute right-0 mt-2 z-50 w-56 rounded-xl border border-border bg-card p-3 shadow-xl space-y-2 text-xs">
                    <div className="font-semibold text-foreground border-b border-border pb-1.5">
                      Toggle Column Visibility
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {Object.entries({
                        name: "Task Name & Info",
                        project: "Project Details",
                        client: "Client Name",
                        // coordinator: "Coordinator", // COORDINATOR FEATURE COMMENTED OUT
                        managerTeamLead: "Manager / Lead",
                        assignees: "Assigned Employees",
                        status: "Task Status",
                        priority: "Priority",
                        billingType: "Billing Type",
                        hours: "Worked / Est. Hours",
                        dates: "Start / Due Dates",
                        createdAt: "Created Date",
                        queueAudit: "Queue & Audit"
                      }).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 cursor-pointer text-muted hover:text-foreground"
                        >
                          <input
                            type="checkbox"
                            checked={visibleColumns[key] ?? true}
                            onChange={() => toggleColumn(key)}
                            className="rounded border-border text-emerald-500 focus:ring-emerald-500 h-3.5 w-3.5"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Export CSV */}
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-card transition shadow-sm cursor-pointer"
                title="Export report as CSV"
              >
                <Download className="h-3.5 w-3.5 text-emerald-500" />
                <span>Export CSV</span>
              </button>

              {/* Export XLSX */}
              <button
                type="button"
                onClick={handleExportXLSX}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/20 transition shadow-sm cursor-pointer"
                title="Export report as Microsoft Excel (.xlsx)"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                <span>Export Excel (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* Main Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-foreground">
              <thead className="border-b border-border bg-muted/20 text-muted font-medium uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">#</th>

                  {visibleColumns.name && (
                    <th
                      onClick={() => handleSort("name")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Task Name</span>
                        {sortConfig.key === "name" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.project && (
                    <th
                      onClick={() => handleSort("project")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Project</span>
                        {sortConfig.key === "project" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.client && (
                    <th
                      onClick={() => handleSort("client")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Client</span>
                        {sortConfig.key === "client" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.coordinator && (
                    <th className="px-4 py-3">Coordinator</th>
                  )}

                  {visibleColumns.managerTeamLead && (
                    <th className="px-4 py-3">Manager / Lead</th>
                  )}

                  {visibleColumns.assignees && (
                    <th className="px-4 py-3">Assignees</th>
                  )}

                  {visibleColumns.status && (
                    <th
                      onClick={() => handleSort("status")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Status</span>
                        {sortConfig.key === "status" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.priority && (
                    <th
                      onClick={() => handleSort("priority")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Priority</span>
                        {sortConfig.key === "priority" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.billingType && (
                    <th className="px-4 py-3">Billing</th>
                  )}

                  {visibleColumns.hours && (
                    <th
                      onClick={() => handleSort("workedHours")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Worked / Est</span>
                        {sortConfig.key === "workedHours" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.dates && (
                    <th
                      onClick={() => handleSort("startDate")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Start / Due</span>
                        {sortConfig.key === "startDate" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.createdAt && (
                    <th
                      onClick={() => handleSort("createdAt")}
                      className="px-4 py-3 cursor-pointer hover:text-foreground transition"
                    >
                      <div className="flex items-center gap-1">
                        <span>Created</span>
                        {sortConfig.key === "createdAt" && (
                          <span>{sortConfig.direction === "asc" ? "▲" : "▼"}</span>
                        )}
                      </div>
                    </th>
                  )}

                  {visibleColumns.queueAudit && (
                    <th className="px-4 py-3 text-center">Queue / Audit</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td
                      colSpan={14}
                      className="px-6 py-12 text-center text-muted space-y-2"
                    >
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-500/10 text-muted">
                        <FilterX className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium text-foreground">No matching records found</p>
                      <p className="text-xs">Try adjusting your filters or search keywords above and click Generate Report.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((task, idx) => {
                    const rowNumber =
                      pageSize === -1 ? idx + 1 : (currentPage - 1) * pageSize + idx + 1;

                    return (
                      <tr
                        key={`${task.id}-${idx}`}
                        className="hover:bg-muted/10 transition-colors group"
                      >
                        {/* Row # */}
                        <td className="px-4 py-3 text-center text-muted font-mono text-[11px]">
                          {rowNumber}
                        </td>

                        {/* Task Name */}
                        {visibleColumns.name && (
                          <td className="px-4 py-3 max-w-xs">
                            <div className="font-semibold text-foreground truncate" title={task.name}>
                              {task.name}
                            </div>
                            {task.description && (
                              <p className="text-[11px] text-muted truncate mt-0.5" title={task.description}>
                                {task.description}
                              </p>
                            )}
                          </td>
                        )}

                        {/* Project */}
                        {visibleColumns.project && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-medium text-foreground">{task.projectName}</div>
                            <div className="text-[10px] font-mono text-muted">
                              {task.projectCode} • {task.projectStatus}
                            </div>
                          </td>
                        )}

                        {/* Client */}
                        {visibleColumns.client && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="font-medium text-foreground">{task.clientName || "-"}</span>
                          </td>
                        )}

                        {/* Coordinator */}
                        {visibleColumns.coordinator && (
                          <td className="px-4 py-3 whitespace-nowrap text-muted">
                            {task.coordinator ? (
                              <span className="text-foreground">{task.coordinator.name}</span>
                            ) : (
                              <span className="text-muted/60">-</span>
                            )}
                          </td>
                        )}

                        {/* Manager / Lead */}
                        {visibleColumns.managerTeamLead && (
                          <td className="px-4 py-3 whitespace-nowrap text-muted">
                            <div className="text-foreground">{task.manager?.name || "-"}</div>
                            {task.teamLead && (
                              <div className="text-[10px] text-muted">TL: {task.teamLead.name}</div>
                            )}
                          </td>
                        )}

                        {/* Assignees */}
                        {visibleColumns.assignees && (
                          <td className="px-4 py-3">
                            {task.assignees.length > 0 ? (
                              <div className="flex flex-wrap gap-1 items-center max-w-[180px]">
                                {task.assignees.map((a) => (
                                  <span
                                    key={a.id}
                                    className="inline-flex items-center gap-1 rounded-md bg-card border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                                    title={`${a.name} (${a.email}) - ${a.department || "No Dept"}`}
                                  >
                                    {a.name}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                In Queue
                              </span>
                            )}
                          </td>
                        )}

                        {/* Status */}
                        {visibleColumns.status && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge status={task.status} />
                          </td>
                        )}

                        {/* Priority */}
                        {visibleColumns.priority && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <PriorityBadge priority={task.priority} />
                          </td>
                        )}

                        {/* Billing Type */}
                        {visibleColumns.billingType && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <BillingBadge type={task.billingType} />
                          </td>
                        )}

                        {/* Worked / Est Hours */}
                        {visibleColumns.hours && (
                          <td className="px-4 py-3 whitespace-nowrap font-mono">
                            <span className="font-semibold text-sky-500">{task.workedHours}h</span>
                            {task.estimatedHours ? (
                              <span className="text-muted text-[11px]"> / {task.estimatedHours}h</span>
                            ) : null}
                          </td>
                        )}

                        {/* Start / Due Dates */}
                        {visibleColumns.dates && (
                          <td className="px-4 py-3 whitespace-nowrap text-muted text-[11px]">
                            <div>Start: {formatDateDisplay(task.startDate)}</div>
                            <div>Due: {formatDateDisplay(task.dueDate)}</div>
                          </td>
                        )}

                        {/* Created At */}
                        {visibleColumns.createdAt && (
                          <td className="px-4 py-3 whitespace-nowrap text-muted text-[11px]">
                            {formatDateDisplay(task.createdAt)}
                          </td>
                        )}

                        {/* Queue / Audit */}
                        {visibleColumns.queueAudit && (
                          <td className="px-4 py-3 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {task.claimedBy && (
                                <span
                                  className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] bg-emerald-500/10 text-emerald-500 border border-emerald-500/30"
                                  title={`Claimed by ${task.claimedBy.userName}`}
                                >
                                  Claimed
                                </span>
                              )}
                              {task.rejectedCount > 0 && (
                                <span
                                  className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] bg-rose-500/10 text-rose-500 border border-rose-500/30"
                                  title={`Rejected ${task.rejectedCount} times. Last reason: ${task.lastRejectionReason || "None"}`}
                                >
                                  {task.rejectedCount} Rejections
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTaskForActivity({
                                    projectId: task.projectId,
                                    projectName: task.projectName,
                                    taskName: task.name
                                  });
                                  setActivityModalOpen(true);
                                }}
                                className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-muted hover:text-emerald-500 hover:bg-background transition cursor-pointer"
                                title="View task audit log & activities"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer & Pagination */}
          <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card/60 text-xs">
            <div className="text-muted">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {displayedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-foreground">
                {pageSize === -1
                  ? displayedData.length
                  : Math.min(currentPage * pageSize, displayedData.length)}
              </span>{" "}
              of <span className="font-semibold text-foreground">{displayedData.length}</span> entries
              {generatedData.length !== displayedData.length && (
                <span className="ml-1 text-muted">
                  (filtered from {generatedData.length} total generated records)
                </span>
              )}
            </div>

            {pageSize !== -1 && totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-background text-muted hover:text-foreground hover:bg-card disabled:opacity-30 disabled:pointer-events-none transition shadow-xs cursor-pointer"
                  title="First Page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-background text-muted hover:text-foreground hover:bg-card disabled:opacity-30 disabled:pointer-events-none transition shadow-xs cursor-pointer"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="px-3 py-1 font-semibold text-foreground text-xs bg-background rounded-lg border border-border select-none shadow-xs">
                  Page {currentPage} of {totalPages}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-background text-muted hover:text-foreground hover:bg-card disabled:opacity-30 disabled:pointer-events-none transition shadow-xs cursor-pointer"
                  title="Next Page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-background text-muted hover:text-foreground hover:bg-card disabled:opacity-30 disabled:pointer-events-none transition shadow-xs cursor-pointer"
                  title="Last Page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Task Activity Log Modal */}
      {selectedTaskForActivity && (
        <TaskActivityLogModal
          isOpen={activityModalOpen}
          onClose={() => {
            setActivityModalOpen(false);
            setSelectedTaskForActivity(null);
          }}
          projectId={selectedTaskForActivity.projectId}
          projectName={selectedTaskForActivity.projectName}
          taskName={selectedTaskForActivity.taskName}
        />
      )}
    </div>
  );
}
