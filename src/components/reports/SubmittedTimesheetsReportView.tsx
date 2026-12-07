"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Select from "react-select";
import {
  ArrowLeft,
  Search,
  RotateCcw,
  Calendar,
  Clock4,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Users,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  FolderKanban,
  FileCheck2,
  Clock,
  Sparkles,
  FilterX
} from "lucide-react";
import {
  fetchSubmittedTimesheetsReportAction,
  fetchUsersAction,
  unsubmitTimesheetAction,
  type SubmittedTimesheetReportItem,
  type User
} from "@/app/actions";
import { toast } from "react-hot-toast";
import * as XLSX from "xlsx";

type DatePreset = "all" | "this_week" | "last_week" | "this_month" | "last_month" | "this_year" | "custom";

interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SubmittedTimesheetsReportViewProps {
  role: "admin" | "employee";
  initialEmployeeId?: number;
}

export default function SubmittedTimesheetsReportView({
  role,
  initialEmployeeId,
}: SubmittedTimesheetsReportViewProps) {
  const [reportData, setReportData] = useState<SubmittedTimesheetReportItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters - Default employee is 'select' and default date range is 'all' (All Time)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    initialEmployeeId ? String(initialEmployeeId) : "select"
  );
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Expanded rows for inspecting tasks
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [processingUnsubmitId, setProcessingUnsubmitId] = useState<number | null>(null);

  const handleUnsubmit = async (timesheetId: number, employeeId: number, weekStart: string) => {
    setProcessingUnsubmitId(timesheetId);
    try {
      await unsubmitTimesheetAction(timesheetId, employeeId, weekStart);
      setReportData((prev) =>
        prev.map((item) =>
          item.timesheetId === timesheetId
            ? { ...item, status: "Not Submitted", rejectionComment: null }
            : item
        )
      );
      toast.success("Timesheet unsubmitted successfully.");
    } catch (err: any) {
      console.error("Failed to unsubmit timesheet:", err);
      toast.error(err?.message || "Failed to unsubmit timesheet.");
    } finally {
      setProcessingUnsubmitId(null);
    }
  };

  // Helper for date formatting YYYY-MM-DD
  const formatYMD = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  // Date Preset Calculation
  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    if (preset === "this_week") {
      const day = now.getDay();
      const diffToMonday = (day + 6) % 7;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      setStartDate(formatYMD(monday));
      setEndDate(formatYMD(sunday));
    } else if (preset === "last_week") {
      const day = now.getDay();
      const diffToMonday = (day + 6) % 7;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday - 7);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - diffToMonday - 1);
      setStartDate(formatYMD(monday));
      setEndDate(formatYMD(sunday));
    } else if (preset === "this_month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(last));
    } else if (preset === "last_month") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(last));
    } else if (preset === "this_year") {
      const first = new Date(now.getFullYear(), 0, 1);
      const last = new Date(now.getFullYear(), 11, 31);
      setStartDate(formatYMD(first));
      setEndDate(formatYMD(last));
    }
  };

  // Fetch initial data
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [reportItems, allUsers] = await Promise.all([
        fetchSubmittedTimesheetsReportAction({}),
        fetchUsersAction(),
      ]);
      setReportData(reportItems);
      setUsers(allUsers);
    } catch (err: any) {
      console.error("Failed to load submitted timesheets report:", err);
      toast.error("Failed to load submitted timesheets data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Options for employee select - with 'Select Employee' as first option
  const employeeOptions: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = [
      { value: "select", label: "Select Employee" },
      { value: "all", label: "All Employees" },
    ];
    const empUsers = users.filter((u) => {
      const r = (u.role || "").toLowerCase();
      return r.includes("employee") || r.includes("teamlead") || r.includes("coordinator");
    });

    empUsers.forEach((u) => {
      list.push({
        value: String(u.id),
        label: u.name,
        sublabel: u.email,
      });
    });
    return list;
  }, [users]);

  // Date Preset Options for Dropdown
  const datePresetOptions: { value: DatePreset; label: string }[] = [
    { value: "all", label: "All Time" },
    { value: "this_week", label: "This Week" },
    { value: "last_week", label: "Last Week" },
    { value: "this_month", label: "This Month" },
    { value: "last_month", label: "Last Month" },
    { value: "this_year", label: "This Year" },
    { value: "custom", label: "Custom Range" },
  ];

  // Status Filter Options
  const statusOptions: SelectOption[] = [
    { value: "all", label: "All Statuses" },
    { value: "submitted", label: "Submitted" },
    { value: "unsubmit_requested", label: "Unsubmit Requested" },
    { value: "not_submitted", label: "Not Submitted" },
    { value: "approved", label: "Approved" },
    { value: "rejected", label: "Rejected" },
  ];

  // Custom react-select styling matching the app's theme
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

  // Filter items
  const filteredData = useMemo(() => {
    return reportData.filter((item) => {
      // Employee Filter - 'select' and 'all' mean no employee filter
      if (selectedEmployeeId && selectedEmployeeId !== "select" && selectedEmployeeId !== "all") {
        if (String(item.employeeId) !== selectedEmployeeId) return false;
      }

      // Status Filter
      if (selectedStatus && selectedStatus !== "all") {
        const s = (item.status || "").toLowerCase();
        if (selectedStatus === "not_submitted") {
          if (s !== "not submitted") return false;
        } else if (selectedStatus === "unsubmit_requested") {
          if (s !== "unsubmit requested") return false;
        } else if (selectedStatus === "submitted") {
          if (s !== "submitted") return false;
        } else if (selectedStatus === "approved") {
          if (!s.includes("approved")) return false;
        } else if (selectedStatus === "rejected") {
          if (!s.includes("rejected")) return false;
        }
      }

      // Date Range Filter
      if (startDate || endDate) {
        const submitPart = item.submittedAt ? item.submittedAt.split("T")[0] : "";
        const weekStartPart = item.weekStart ? item.weekStart.split("T")[0] : "";
        const weekEndPart = item.weekEnd ? item.weekEnd.split("T")[0] : weekStartPart;

        const matchesSubmission =
          !!submitPart &&
          (!startDate || submitPart >= startDate) &&
          (!endDate || submitPart <= endDate);
        const matchesWeek =
          (!startDate || weekEndPart >= startDate) &&
          (!endDate || weekStartPart <= endDate);

        if (!matchesSubmission && !matchesWeek) {
          return false;
        }
      }

      // Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.employeeName.toLowerCase().includes(q);
        const matchesCode = (item.employeeCode || "").toLowerCase().includes(q);
        const matchesEmail = (item.employeeEmail || "").toLowerCase().includes(q);
        const matchesStatus =
          item.status.toLowerCase().includes(q) ||
          (item.status.toLowerCase() === "not submitted" && "unsubmitted".includes(q));
        const matchesWeek = `${item.weekStart} ${item.weekEnd}`.includes(q);
        const matchesProjects = (item.projectNames || []).some((p) => p.toLowerCase().includes(q));
        const matchesTasks = (item.tasks || []).some((t) => t.name.toLowerCase().includes(q));

        if (
          !matchesName &&
          !matchesCode &&
          !matchesEmail &&
          !matchesStatus &&
          !matchesWeek &&
          !matchesProjects &&
          !matchesTasks
        ) {
          return false;
        }
      }

      return true;
    });
  }, [reportData, selectedEmployeeId, selectedStatus, startDate, endDate, searchQuery]);

  // KPI Calculations
  const stats = useMemo(() => {
    const totalWeeks = filteredData.length;
    const uniqueEmployees = new Set(filteredData.map((d) => d.employeeId)).size;
    const totalHours = filteredData.reduce((acc, d) => acc + (d.totalHours || 0), 0);
    const pendingCount = filteredData.filter(
      (d) =>
        (d.status === "Submitted" || d.status.includes("Pending")) &&
        d.status.toLowerCase() !== "not submitted"
    ).length;
    const notSubmittedCount = filteredData.filter(
      (d) => d.status.toLowerCase() === "not submitted"
    ).length;
    const approvedCount = filteredData.filter(
      (d) => d.status === "Approved" || d.status === "Approved by Admin"
    ).length;
    const rejectedCount = filteredData.filter((d) => d.status.includes("Rejected")).length;

    return {
      totalWeeks,
      totalSubmissions: totalWeeks,
      uniqueEmployees,
      totalHours: Math.round(totalHours * 10) / 10,
      pendingCount,
      notSubmittedCount,
      approvedCount,
      rejectedCount,
    };
  }, [filteredData]);

  // Toggle row expansion
  const toggleRowExpand = (id: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Reset Filters - Sets back to default 'Select Employee', 'All Statuses', and 'All Time'
  const handleResetFilters = () => {
    setSelectedEmployeeId(initialEmployeeId ? String(initialEmployeeId) : "select");
    setSelectedStatus("all");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setSearchQuery("");
    toast.success("Filters reset to default.");
  };

  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedEmployeeId && selectedEmployeeId !== "select" && selectedEmployeeId !== "all") count++;
    if (selectedStatus && selectedStatus !== "all") count++;
    if (datePreset !== "all" || startDate || endDate) count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [selectedEmployeeId, selectedStatus, datePreset, startDate, endDate, searchQuery]);

  // Format date helper for display
  const formatDateTimeDisplay = (isoStr?: string | null) => {
    if (!isoStr) return "-";
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;

      const datePart = d.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
      const timePart = d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      return { datePart, timePart };
    } catch {
      return { datePart: isoStr, timePart: "" };
    }
  };

  // Relative badge (Today, Yesterday, N days ago)
  const getRelativeBadge = (isoStr?: string | null) => {
    if (!isoStr) return null;
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return null;

      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        return (
          <span className="inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-500 border border-emerald-500/20">
            Today
          </span>
        );
      }
      if (diffDays === 1) {
        return (
          <span className="inline-block rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-500 border border-sky-500/20">
            Yesterday
          </span>
        );
      }
      if (diffDays <= 7) {
        return (
          <span className="inline-block rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-medium text-slate-400 border border-slate-500/20">
            {diffDays}d ago
          </span>
        );
      }
      return null;
    } catch {
      return null;
    }
  };

  // Status Badge Component
  const renderStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "not submitted") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-500 border border-amber-500/30 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Not Submitted
        </span>
      );
    }
    if (s === "unsubmit requested") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-500 border border-amber-500/30 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          Unsubmit Requested
        </span>
      );
    }
    if (s === "approved" || s === "approved by admin") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-500 border border-emerald-500/30 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {status}
        </span>
      );
    }
    if (s.includes("rejected")) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-500 border border-rose-500/30 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          {status}
        </span>
      );
    }
    if (s === "submitted" || s.includes("pending")) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-500 border border-sky-500/30 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
          Submitted
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-xs font-medium text-slate-400 border border-slate-500/30 whitespace-nowrap">
        {status}
      </span>
    );
  };

  // Export to Excel
  const handleExportExcel = () => {
    if (filteredData.length === 0) {
      toast.error("No timesheet records to export.");
      return;
    }

    const rows = filteredData.map((d, index) => {
      let submittedDisplay = "Not submitted yet";
      if (d.submittedAt) {
        const dt = formatDateTimeDisplay(d.submittedAt);
        submittedDisplay = typeof dt === "object" ? `${dt.datePart} ${dt.timePart}` : dt;
      }
      return {
        "Sr. No": index + 1,
        "Employee Name": d.employeeName,
        "Employee Code": d.employeeCode || "N/A",
        "Department": d.employeeDepartment || "General",
        "Submission Date & Time": submittedDisplay,
        "Timesheet Week Start": d.weekStart,
        "Timesheet Week End": d.weekEnd,
        "Worked Hours": d.totalHours,
        "Task Count": d.taskCount,
        "Project Count": d.projectCount,
        "Projects": (d.projectNames || []).join(", ") || "N/A",
        "Status": d.status,
        "Rejection Comment": d.rejectionComment || "None",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Timesheets Report");

    const colWidths = [
      { wch: 8 },  // Sr. No
      { wch: 22 }, // Employee Name
      { wch: 14 }, // Code
      { wch: 16 }, // Dept
      { wch: 24 }, // Submitted At
      { wch: 16 }, // Week Start
      { wch: 16 }, // Week End
      { wch: 14 }, // Hours
      { wch: 12 }, // Tasks
      { wch: 12 }, // Projects
      { wch: 26 }, // Projects List
      { wch: 16 }, // Status
      { wch: 30 }, // Rejection Comment
    ];
    worksheet["!cols"] = colWidths;

    const fileName = `timesheets_report_${formatYMD(new Date())}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    toast.success(`Exported ${filteredData.length} records to Excel!`);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredData.length === 0) {
      toast.error("No timesheet records to export.");
      return;
    }

    const rows = filteredData.map((d, index) => {
      let submittedDisplay = "Not submitted yet";
      if (d.submittedAt) {
        const dt = formatDateTimeDisplay(d.submittedAt);
        submittedDisplay = typeof dt === "object" ? `${dt.datePart} ${dt.timePart}` : dt;
      }
      return {
        "Sr. No": index + 1,
        "Employee Name": d.employeeName,
        "Employee Code": d.employeeCode || "N/A",
        "Department": d.employeeDepartment || "General",
        "Submission Date & Time": submittedDisplay,
        "Timesheet Week Start": d.weekStart,
        "Timesheet Week End": d.weekEnd,
        "Worked Hours": d.totalHours,
        "Task Count": d.taskCount,
        "Project Count": d.projectCount,
        "Projects": (d.projectNames || []).join(", ") || "N/A",
        "Status": d.status,
        "Rejection Comment": d.rejectionComment || "None",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `timesheets_report_${formatYMD(new Date())}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${filteredData.length} records to CSV!`);
  };

  const backLink = role === "admin" ? "/admin/reports" : "/employee/reports";
  const timesheetBaseUrl = role === "admin" ? "/admin/timesheet" : "/employee/timesheet";

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={backLink}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted hover:text-foreground hover:bg-background transition-colors"
            title="Back to Reports"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Submitted & Unsubmitted Timesheets
              </h1>
              <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-500 border border-emerald-500/30">
                Weekly Overview
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Track weekly timesheets where tasks were added, inspect logged hours, and monitor submission and approval status.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background/80 transition-colors disabled:opacity-50"
            title="Refresh Report Data"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={isLoading || filteredData.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background/80 transition-colors disabled:opacity-50"
            title="Export as CSV"
          >
            <Download className="h-3.5 w-3.5 text-sky-500" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isLoading || filteredData.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 transition-colors disabled:opacity-50"
            title="Export as Excel"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">Total Weeks</p>
            <p className="text-2xl font-bold tracking-tight text-foreground">
              {stats.totalWeeks}
            </p>
            <p className="text-[11px] text-muted">Weeks with added tasks</p>
          </div>
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-500">
            <FileCheck2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">Total Hours Logged</p>
            <p className="text-2xl font-bold tracking-tight text-foreground">
              {stats.totalHours} <span className="text-sm font-normal text-muted">hrs</span>
            </p>
            <p className="text-[11px] text-muted">Aggregated across matching weeks</p>
          </div>
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <Clock4 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">Unique Employees</p>
            <p className="text-2xl font-bold tracking-tight text-foreground">
              {stats.uniqueEmployees}
            </p>
            <p className="text-[11px] text-muted">Employees with added tasks</p>
          </div>
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">Status Breakdown</p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-xs font-semibold text-emerald-500">
                {stats.approvedCount} Appr
              </span>
              <span className="text-xs text-muted">•</span>
              <span className="text-xs font-semibold text-sky-500">
                {stats.pendingCount} Subm
              </span>
              <span className="text-xs text-muted">•</span>
              <span className="text-xs font-semibold text-amber-500">
                {stats.notSubmittedCount} Unsubm
              </span>
              {stats.rejectedCount > 0 && (
                <>
                  <span className="text-xs text-muted">•</span>
                  <span className="text-xs font-semibold text-rose-500">
                    {stats.rejectedCount} Rej
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-muted">Submission & approval progress</p>
          </div>
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Filter Control Section */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <div className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold text-foreground">Report Filters</span>
            {activeFiltersCount > 0 && (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-500 border border-emerald-500/20">
                {activeFiltersCount} active
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Reset Button */}
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors"
              title="Reset all filters"
            >
              <FilterX className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Filter Inputs Grid - 4 Columns: Employee Name, Status, Date Range, Keyword */}
        <div className="grid gap-4 md:grid-cols-12 items-end">
          {/* 1. Employee Name Filter */}
          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-muted flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-emerald-500" />
                Employee Name
              </span>
              <span className="text-[11px] text-muted font-normal">Search by name</span>
            </label>
            <Select
              options={employeeOptions}
              value={employeeOptions.find((opt) => opt.value === selectedEmployeeId) || employeeOptions[0]}
              onChange={(opt) => setSelectedEmployeeId(opt ? opt.value : "select")}
              placeholder="Select Employee"
              isClearable={false}
              isSearchable={true}
              styles={customSelectStyles}
              isDisabled={role === "employee" && !!initialEmployeeId}
              noOptionsMessage={() => "No employees found"}
            />
          </div>

          {/* 2. Status Filter */}
          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-muted flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Status
              </span>
              <span className="text-[11px] text-muted font-normal">All or specific</span>
            </label>
            <Select
              options={statusOptions}
              value={statusOptions.find((opt) => opt.value === selectedStatus) || statusOptions[0]}
              onChange={(opt) => setSelectedStatus(opt ? opt.value : "all")}
              placeholder="All Statuses"
              styles={customSelectStyles}
              isSearchable={false}
            />
          </div>

          {/* 3. Date Range Filter */}
          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-muted flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                Date Range
              </span>
              {datePreset !== "all" && startDate && endDate && (
                <span className="text-[11px] text-muted font-normal truncate max-w-[120px]">
                  {startDate} – {endDate}
                </span>
              )}
            </label>
            <Select
              options={datePresetOptions}
              value={datePresetOptions.find((opt) => opt.value === datePreset) || datePresetOptions[0]}
              onChange={(opt) => applyDatePreset((opt ? opt.value : "all") as DatePreset)}
              placeholder="Select Date Range..."
              styles={customSelectStyles}
              isSearchable={false}
            />
          </div>

          {/* 4. Search Keyword Input */}
          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-muted flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-emerald-500" />
              Quick Search
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by project, task, status..."
                className="w-full rounded-xl border border-border bg-background pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-emerald-500 focus:outline-hidden transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-foreground"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Custom Date Range Inputs (only displayed when 'Custom Range' is selected) */}
        {datePreset === "custom" && (
          <div className="pt-2 border-t border-border flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground focus:border-emerald-500 focus:outline-hidden"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground focus:border-emerald-500 focus:outline-hidden"
              />
            </div>
            {(startDate || endDate) && (
              <span className="text-[11px] text-muted italic">
                Filtering records between {startDate || "start"} and {endDate || "end"}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Report Table */}
      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="border-b border-border bg-background/50 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-foreground">
              Weekly Timesheet Records
            </h2>
            <span className="text-xs text-muted">
              ({filteredData.length} {filteredData.length === 1 ? "record" : "records"} found)
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 animate-spin mx-auto">
              <RotateCcw className="h-4 w-4" />
            </div>
            <p className="text-xs text-muted font-medium">Loading timesheet records...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-500/10 text-muted mx-auto">
              <Clock4 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">No Timesheet Records Found</p>
              <p className="text-xs text-muted max-w-sm mx-auto">
                No timesheet records with added tasks matched your selected employee, status, or date range filters.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-card transition-colors shadow-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-background/80 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Submission Date & Time</th>
                  <th className="py-3 px-4">Timesheet Week</th>
                  <th className="py-3 px-4">Logged Hours</th>
                  <th className="py-3 px-4">Tasks & Projects</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredData.map((item) => {
                  const isExpanded = expandedRows.has(item.id);
                  const dateTime = formatDateTimeDisplay(item.submittedAt);
                  const relativeBadge = getRelativeBadge(item.submittedAt);

                  return (
                    <React.Fragment key={item.id}>
                      <tr className="hover:bg-background/60 transition-colors group">
                        {/* 1. Employee Info */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            {item.employeeAvatar ? (
                              <img
                                src={item.employeeAvatar}
                                alt={item.employeeName}
                                className="h-8 w-8 rounded-full object-cover border border-border shrink-0"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-emerald-500/10 text-emerald-500 font-bold flex items-center justify-center text-xs shrink-0 border border-emerald-500/20">
                                {item.employeeName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground truncate flex items-center gap-1.5">
                                <span>{item.employeeName}</span>
                                {item.employeeCode && (
                                  <span className="text-[10px] text-muted font-normal">
                                    ({item.employeeCode})
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-muted truncate">
                                {item.employeeDepartment || item.employeeEmail || "Employee"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* 2. Submission Timestamp */}
                        <td className="py-3 px-4">
                          {item.submittedAt ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-foreground">
                                  {typeof dateTime === "object" ? dateTime.datePart : dateTime}
                                </span>
                                {relativeBadge}
                              </div>
                              <p className="text-[11px] text-muted flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                <span>{typeof dateTime === "object" ? dateTime.timePart : ""}</span>
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <span className="inline-block rounded-md bg-amber-500/10 px-2 py-0.5 font-medium text-amber-500 border border-amber-500/20 text-[11px]">
                                Not submitted yet
                              </span>
                              <p className="text-[10px] text-muted">Pending submission</p>
                            </div>
                          )}
                        </td>

                        {/* 3. Timesheet Week */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <span className="inline-block rounded-md bg-background px-2 py-0.5 font-medium text-foreground border border-border text-[11px]">
                              {item.weekStart} → {item.weekEnd}
                            </span>
                            <p className="text-[10px] text-muted">Weekly Timesheet Period</p>
                          </div>
                        </td>

                        {/* 4. Logged Hours */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-bold text-foreground">
                              <span className="text-emerald-500">{item.totalHours}</span> hrs
                            </span>
                            <p className="text-[10px] text-muted">Total logged</p>
                          </div>
                        </td>

                        {/* 5. Tasks & Projects Count */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 font-medium text-foreground">
                              <span>{item.taskCount} {item.taskCount === 1 ? "task" : "tasks"}</span>
                              <span className="text-muted">•</span>
                              <span>{item.projectCount} {item.projectCount === 1 ? "project" : "projects"}</span>
                            </div>
                            <p className="text-[11px] text-muted truncate max-w-[180px]">
                              {(item.projectNames || []).join(", ") || "General"}
                            </p>
                          </div>
                        </td>

                        {/* 6. Status */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            {renderStatusBadge(item.status)}
                            {item.rejectionComment && (
                              <p
                                className={`text-[11px] font-medium truncate max-w-[160px] ${
                                  item.status === "Unsubmit Requested"
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-rose-500"
                                }`}
                                title={item.rejectionComment}
                              >
                                {item.status === "Unsubmit Requested" ? "Note: " : "Reason: "}
                                {item.rejectionComment}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* 7. Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Unsubmit button for Admin (can unsubmit any submitted or unsubmit-requested timesheet) */}
                            {role === "admin" && (item.status === "Unsubmit Requested" || item.status === "Submitted") && item.timesheetId > 0 && (
                              <button
                                type="button"
                                onClick={() => handleUnsubmit(item.timesheetId, item.employeeId, item.weekStart)}
                                disabled={processingUnsubmitId === item.timesheetId}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer disabled:opacity-50"
                                title="Unsubmit Timesheet back to Not Submitted"
                              >
                                <RotateCcw className={`h-3 w-3 ${processingUnsubmitId === item.timesheetId ? "animate-spin" : ""}`} />
                                <span>Unsubmit</span>
                              </button>
                            )}

                            {/* Toggle Tasks Breakdown */}
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(item.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-card transition-colors"
                              title={isExpanded ? "Hide week tasks" : "View week tasks"}
                            >
                              <span>{isExpanded ? "Hide" : "Tasks"}</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>

                            {/* Open in Timesheet */}
                            <Link
                              href={`${timesheetBaseUrl}?week=${item.weekStart}${
                                role === "admin" ? `&employee=${item.employeeId}` : ""
                              }`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-1.5 text-muted hover:text-emerald-500 hover:border-emerald-500/50 transition-colors"
                              title="Open Week in Timesheet"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Row: Task breakdown & rejection reason */}
                      {isExpanded && (
                        <tr className="bg-background/40">
                          <td colSpan={7} className="py-3 px-6 border-b border-border">
                            <div className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-xs">
                              <div className="flex items-center justify-between border-b border-border pb-2">
                                <div className="flex items-center gap-2">
                                  <Layers className="h-4 w-4 text-emerald-500" />
                                  <span className="text-xs font-semibold text-foreground">
                                    Timesheet Tasks for Week {item.weekStart} to {item.weekEnd}
                                  </span>
                                  <span className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted border border-border">
                                    {item.tasks?.length || 0} tasks
                                  </span>
                                </div>
                                <span className="text-xs text-muted">
                                  Employee: <strong className="text-foreground">{item.employeeName}</strong>
                                </span>
                              </div>

                              {/* Rejection or Unsubmit comment alert if any */}
                              {item.rejectionComment && (
                                <div
                                  className={`rounded-lg border p-2.5 flex items-start gap-2 text-xs ${
                                    item.status === "Unsubmit Requested"
                                      ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                      : "border-rose-500/30 bg-rose-500/10 text-rose-400"
                                  }`}
                                >
                                  <AlertCircle
                                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                                      item.status === "Unsubmit Requested"
                                        ? "text-amber-500"
                                        : "text-rose-500"
                                    }`}
                                  />
                                  <div>
                                    <span
                                      className={`font-semibold ${
                                        item.status === "Unsubmit Requested"
                                          ? "text-amber-600 dark:text-amber-400"
                                          : "text-rose-500"
                                      }`}
                                    >
                                      {item.status === "Unsubmit Requested"
                                        ? "Employee Note: "
                                        : "Rejection Note: "}
                                    </span>
                                    <span>{item.rejectionComment}</span>
                                  </div>
                                </div>
                              )}

                              {/* Task list table */}
                              {item.tasks && item.tasks.length > 0 ? (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs">
                                    <thead className="text-[10px] uppercase font-semibold text-muted border-b border-border/50">
                                      <tr>
                                        <th className="py-1.5 px-2">Task Name</th>
                                        <th className="py-1.5 px-2">Project</th>
                                        <th className="py-1.5 px-2">Date</th>
                                        <th className="py-1.5 px-2">Billing</th>
                                        <th className="py-1.5 px-2 text-right">Worked Hours</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/30">
                                      {item.tasks.map((t) => (
                                        <tr key={t.id} className="hover:bg-background/40">
                                          <td className="py-1.5 px-2 font-medium text-foreground">
                                            {t.name}
                                          </td>
                                          <td className="py-1.5 px-2 text-muted">
                                            <span className="inline-flex items-center gap-1">
                                              <FolderKanban className="h-3 w-3 text-emerald-500" />
                                              {t.projectName}
                                              {t.projectCode && ` (${t.projectCode})`}
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-2 text-muted">
                                            {t.date || item.weekStart}
                                          </td>
                                          <td className="py-1.5 px-2">
                                            <span className="inline-block rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-medium text-slate-400 border border-slate-500/20 capitalize">
                                              {t.billingType || "billable"}
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-2 text-right font-semibold text-emerald-500">
                                            {t.workedHours} hrs
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                    <tfoot>
                                      <tr className="border-t border-border font-semibold text-foreground text-xs">
                                        <td colSpan={4} className="py-2 px-2 text-right">
                                          Total Week Hours:
                                        </td>
                                        <td className="py-2 px-2 text-right text-emerald-500 font-bold">
                                          {item.totalHours} hrs
                                        </td>
                                      </tr>
                                    </tfoot>
                                  </table>
                                </div>
                              ) : (
                                <p className="text-xs text-muted py-2 text-center">
                                  No individual task logs recorded for this week.
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
