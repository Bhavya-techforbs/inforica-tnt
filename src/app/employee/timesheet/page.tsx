"use client";

import { useState, useEffect, useMemo, useRef, useCallback, FormEvent } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useUnsavedChanges } from "@/components/UnsavedChangesProvider";
import {
  fetchUsersAction,
  fetchProjectsAction,
  fetchTasksAction,
  updateTaskAction,
  createTaskAction,
  fetchEmployeeTimesheetsAction,
  upsertTimesheetAction,
  requestUnsubmitTimesheetAction,
  getCurrentUserAction,
  importTimesheetsAction,
} from "@/app/actions";
import type { User, Project, Task, Timesheet } from "@/types";
import {
  CalendarRange,
  Clock4,
  FileText,
  Timer,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Plus,
  Edit3,
  Trash2,
  Save,
  ClipboardClock,
  FileInput,
  FileDown,
  AlertCircle,
  Loader2,
  Search,
  FileCheck2,
  RotateCcw,
} from "lucide-react";
import Select, { type StylesConfig } from "react-select";
import { toast } from "react-hot-toast";
import ImportModal from "@/components/ImportModal";


// Helpers to get by ID from state
const getEmployeesById = (users: User[]) => Object.fromEntries(users.map((u) => [u.id, u]));
const getProjectsById = (projects: Project[]) => Object.fromEntries(projects.map((p) => [p.id, p]));

function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekRangeFromAnchor(anchor: Date): {
  days: string[];
  startISO: string;
  endISO: string;
} {
  const day = anchor.getDay();
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToMonday);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    days.push(toLocalISODate(d));
  }
  return { days, startISO: days[0], endISO: days[6] };
}

function formatDateShortWithYear(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatDateLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.toLocaleDateString(undefined, { day: "2-digit" });
  const mon = date.toLocaleDateString(undefined, { month: "short" });
  return `${day} ${mon}`;
}

function formatDayName(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date
    .toLocaleDateString(undefined, {
      weekday: "short",
    })
    .toUpperCase();
}

type EditTarget = {
  taskId: number;
  date: string;
} | null;

type RowDraft = {
  projectId: number | null;
  taskId: number | null;
  rowId: number | null;
};

interface AddedRow {
  groupKey: string;
  projectId: number;
  taskId: number;
  taskName: string;
  projectName: string;
  assigneeIds: number[];
  status: string;
  priority: string;
  billingType: string;
  startDate?: string;
  dueDate?: string;
  description?: string;
}

type PlaceholderState = Record<string, number[]>;

export default function EmployeeTimesheetPage() {
  const {
    setHasUnsavedChanges,
    registerSaveHandler,
    registerDiscardHandler,
    confirmNavigation,
  } = useUnsavedChanges();

  const [currentEmployeeId, setCurrentEmployeeId] = useState<number | null>(null);
  const [loadingEmployee, setLoadingEmployee] = useState(true);

  const [users, setUsers] = useState<User[]>([]);
  const [dbProjects, setDbProjects] = useState<Project[]>([]);
  const [dbTasks, setDbTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchUsersAction(),
      fetchProjectsAction(),
      fetchTasksAction(),
    ]).then(([u, p, t]) => {
      setUsers(u);
      setDbProjects(p);
      setDbTasks(t);
      setIsLoading(false);
    });
  }, []);

  const [dbTimesheets, setDbTimesheets] = useState<Timesheet[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  useEffect(() => {
    if (currentEmployeeId == null) return;
    fetchEmployeeTimesheetsAction(currentEmployeeId).then(setDbTimesheets);
  }, [currentEmployeeId]);

  const employeesById = useMemo(() => getEmployeesById(users), [users]);
  const projectsById = useMemo(() => getProjectsById(dbProjects), [dbProjects]);

  useEffect(() => {
    async function loadSession() {
      try {
        const session = await getCurrentUserAction();
        if (session && session.role.split(",").includes("employee")) {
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

  const [currentAnchor, setCurrentAnchor] = useState<Date>(new Date());

  const { days, startISO, endISO } = useMemo(
    () => getWeekRangeFromAnchor(currentAnchor),
    [currentAnchor]
  );
  const weekKey = startISO;
  const todayISO = useMemo(() => toLocalISODate(new Date()), []);


  const currentTimesheet = useMemo(() => {
    return dbTimesheets.find(ts => ts.weekStart === weekKey);
  }, [dbTimesheets, weekKey]);

  const isSubmitted = currentTimesheet?.status === "Submitted" || currentTimesheet?.status === "Approved by Admin" || currentTimesheet?.status === "Rejected by Coordinator";
  const isApproved = currentTimesheet?.status === "Approved";
  const isRejected = currentTimesheet?.status === "Rejected";
  const isUnsubmitRequested = currentTimesheet?.status === "Unsubmit Requested";

  const isLocked = isSubmitted || isApproved || isUnsubmitRequested;
  const canRequestUnsubmit = isSubmitted && !isApproved && !isUnsubmitRequested;

  const [showUnsubmitModal, setShowUnsubmitModal] = useState(false);
  const [unsubmitReason, setUnsubmitReason] = useState("");
  const [isSubmittingUnsubmit, setIsSubmittingUnsubmit] = useState(false);

  const handleRequestUnsubmit = async () => {
    if (!currentEmployeeId) return;
    setIsSubmittingUnsubmit(true);
    try {
      const updated = await requestUnsubmitTimesheetAction(
        currentEmployeeId,
        weekKey,
        unsubmitReason.trim() || undefined
      );
      setDbTimesheets((prev) => {
        const filtered = prev.filter((ts) => ts.weekStart !== weekKey);
        return [...filtered, updated];
      });
      setShowUnsubmitModal(false);
      setUnsubmitReason("");
      toast.success("Unsubmit request sent to Admin. You will be notified once reviewed.");
    } catch (err: any) {
      console.error("Failed to request unsubmit:", err);
      toast.error(err?.message || "Failed to request unsubmit.");
    } finally {
      setIsSubmittingUnsubmit(false);
    }
  };

  const [addedRowsByWeek, setAddedRowsByWeek] = useState<Record<string, AddedRow[]>>({});

  useEffect(() => {
    if (!currentEmployeeId) return;
    try {
      const saved = localStorage.getItem(`employee_timesheet_added_rows_${currentEmployeeId}`);
      if (saved) {
        setAddedRowsByWeek(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load employee timesheet added rows from localStorage:", e);
    }
  }, [currentEmployeeId]);

  const saveAddedRows = (newMap: Record<string, AddedRow[]>) => {
    setAddedRowsByWeek(newMap);
    if (!currentEmployeeId) return;
    try {
      localStorage.setItem(`employee_timesheet_added_rows_${currentEmployeeId}`, JSON.stringify(newMap));
    } catch (e) {
      console.error("Failed to save employee timesheet added rows to localStorage:", e);
    }
  };

  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    if (currentEmployeeId == null || isLoading) return;
    setTasks(
      dbTasks.filter((t) => t.assigneeIds.includes(currentEmployeeId))
    );
  }, [currentEmployeeId, dbTasks, isLoading]);

  const rangeStart = startISO;
  const rangeEnd = endISO;

  // Revised grouping function for rows
  const getTaskGroupKey = (t: Task) => `${t.projectId}::${t.name}::${[...(t.assigneeIds || [])].sort().join(",")}`;
  const makeCellKey = (gKey: string, date: string) => `${gKey}@@@${date}`;
  const parseCellKey = (cellKey: string) => {
    const idx = cellKey.lastIndexOf("@@@");
    if (idx === -1) return { gKey: "", date: "" };
    return {
      gKey: cellKey.substring(0, idx),
      date: cellKey.substring(idx + 3),
    };
  };

  const rangeTasks: Task[] = useMemo(
    () => tasks.filter((t) => {
      return t.date >= rangeStart && t.date <= rangeEnd && (t.workedHours > 0 || (t.workDescription && t.workDescription.trim() !== ""));
    }),
    [tasks, rangeStart, rangeEnd]
  );

  const weekTasksFromDb = useMemo(
    () => tasks.filter((t) => {
      return t.date >= startISO && t.date <= endISO && (t.workedHours > 0 || (t.workDescription && t.workDescription.trim() !== ""));
    }),
    [tasks, startISO, endISO]
  );

  const weekTasks = useMemo(() => {
    const list = [...weekTasksFromDb];
    const existingKeys = new Set(list.map((t) => getTaskGroupKey(t)));

    const addedRows = addedRowsByWeek[weekKey] || [];
    for (const row of addedRows) {
      if (!existingKeys.has(row.groupKey)) {
        const existingTask = dbTasks.find((t) => t.id === row.taskId || (t.projectId === row.projectId && t.name === row.taskName));
        list.push({
          id: existingTask?.id ?? row.taskId,
          projectId: row.projectId,
          projectName: row.projectName,
          name: row.taskName,
          assigneeIds: row.assigneeIds,
          status: (existingTask?.status || row.status || "In Progress") as any,
          priority: (existingTask?.priority || row.priority || "Medium") as any,
          billingType: (existingTask?.billingType || row.billingType || "billable") as any,
          startDate: existingTask?.startDate || row.startDate || startISO,
          dueDate: existingTask?.dueDate || row.dueDate,
          date: startISO,
          workedHours: 0,
          description: existingTask?.description || row.description || "",
        });
        existingKeys.add(row.groupKey);
      }
    }
    return list;
  }, [weekTasksFromDb, addedRowsByWeek, weekKey, dbTasks, startISO]);

  const groupStartDateByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tasks) {
      const gKey = getTaskGroupKey(t);
      const d = t.startDate || (t.createdAt ? t.createdAt.split("T")[0] : "");
      if (d) {
        if (!map[gKey] || d < map[gKey]) {
          map[gKey] = d;
        }
      }
    }
    const addedRows = addedRowsByWeek[weekKey] || [];
    for (const row of addedRows) {
      if (!map[row.groupKey] && row.startDate) {
        map[row.groupKey] = row.startDate;
      }
    }
    return map;
  }, [tasks, addedRowsByWeek, weekKey]);

  const displayTasks = useMemo(() => {
    const groups: Record<string, Task> = {};
    weekTasks.forEach((t) => {
      const gKey = getTaskGroupKey(t);
      if (!groups[gKey]) {
        groups[gKey] = t;
      }
    });
    return groups;
  }, [weekTasks]);

  const hoursByTaskDay: Record<string, Record<string, number>> = {};
  for (const t of weekTasks) {
    const gKey = getTaskGroupKey(t);
    if (!hoursByTaskDay[gKey]) hoursByTaskDay[gKey] = {};
    if (t.date >= startISO && t.date <= endISO) {
      hoursByTaskDay[gKey][t.date] =
        (hoursByTaskDay[gKey][t.date] ?? 0) + t.workedHours;
    }
  }

  const totalWorkedRange = rangeTasks
    .filter((t) => t.date >= rangeStart && t.date <= rangeEnd)
    .reduce(
      (sum, t) => sum + t.workedHours,
      0
    );

  const tasksByGroup = useMemo(() => {
    return Object.entries(displayTasks).sort((a, b) => b[1].id - a[1].id);
  }, [displayTasks]);

  const [taskSearchQuery, setTaskSearchQuery] = useState("");

  const filteredTasksByGroup = useMemo(() => {
    if (!taskSearchQuery.trim()) return tasksByGroup;
    const q = taskSearchQuery.toLowerCase().trim();
    return tasksByGroup.filter(([_, task]) =>
      task.name.toLowerCase().includes(q)
    );
  }, [tasksByGroup, taskSearchQuery]);

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Draft state for in-cell editing and batch saving
  const [draftHours, setDraftHours] = useState<Record<string, Record<string, string>>>({});
  const [draftDesc, setDraftDesc] = useState<Record<string, Record<string, string>>>({});
  const [modifiedCells, setModifiedCells] = useState<Set<string>>(new Set());
  const [activePopover, setActivePopover] = useState<{
    gKey: string;
    date: string;
    rect: DOMRect;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function parseHoursInput(val: string): number {
    if (!val) return 0;
    const trimmed = val.trim();
    if (!trimmed) return 0;
    if (trimmed.includes(":")) {
      const parts = trimmed.split(":");
      const h = parseFloat(parts[0]) || 0;
      const m = parseFloat(parts[1]) || 0;
      return Math.max(0, h + m / 60);
    }
    const num = parseFloat(trimmed);
    return isNaN(num) || num < 0 ? 0 : num;
  }

  const getCellValue = (gKey: string, date: string): string => {
    if (draftHours[gKey]?.[date] !== undefined) {
      return draftHours[gKey][date];
    }
    const h = hoursByTaskDay[gKey]?.[date] ?? 0;
    return h > 0 ? (h % 1 === 0 ? h.toString() : h.toFixed(2)) : "";
  };

  const getCellDesc = (gKey: string, date: string): string => {
    if (draftDesc[gKey]?.[date] !== undefined) {
      return draftDesc[gKey][date];
    }
    const existing = weekTasks.find(
      (t) => getTaskGroupKey(t) === gKey && t.date === date
    );
    return existing?.workDescription ?? "";
  };

  const handleHoursChange = (gKey: string, date: string, val: string) => {
    setDraftHours((prev) => ({
      ...prev,
      [gKey]: {
        ...(prev[gKey] || {}),
        [date]: val,
      },
    }));
    setModifiedCells((prev) => new Set(prev).add(makeCellKey(gKey, date)));
  };

  const handleDescChange = (gKey: string, date: string, val: string) => {
    setDraftDesc((prev) => ({
      ...prev,
      [gKey]: {
        ...(prev[gKey] || {}),
        [date]: val,
      },
    }));
    setModifiedCells((prev) => new Set(prev).add(makeCellKey(gKey, date)));
  };

  const hasUnsavedChanges = modifiedCells.size > 0;

  useEffect(() => {
    setHasUnsavedChanges(hasUnsavedChanges);
    return () => {
      setHasUnsavedChanges(false);
    };
  }, [hasUnsavedChanges, setHasUnsavedChanges]);

  const handleDiscardChanges = useCallback(() => {
    setDraftHours({});
    setDraftDesc({});
    setModifiedCells(new Set());
    setActivePopover(null);
  }, []);

  const handleBatchSaveTimesheet = async (): Promise<boolean> => {
    if (isLocked || isSaving) return false;
    if (!hasUnsavedChanges) {
      toast.success("All changes are already saved.");
      return true;
    }

    setIsSaving(true);
    try {
      const modifiedArray = Array.from(modifiedCells);
      const updatedTasksMap = new Map<number, Task>();
      const createdTasksList: Task[] = [];
      const deletedTaskIds = new Set<number>();

      for (const cellKey of modifiedArray) {
        const { gKey, date } = parseCellKey(cellKey);
        if (!gKey || !date) continue;

        const representative = tasks.find((t) => getTaskGroupKey(t) === gKey) || weekTasks.find((t) => getTaskGroupKey(t) === gKey);
        if (!representative) continue;
        if (representative.status === "Completed") continue;

        const taskStartDate = groupStartDateByKey[gKey] || representative.startDate;
        if (taskStartDate && date < taskStartDate) continue;

        const matching = tasks.filter(
          (t) => getTaskGroupKey(t) === gKey && t.date === date
        );

        const hasHoursEdit = draftHours[gKey]?.[date] !== undefined;
        const hasDescEdit = draftDesc[gKey]?.[date] !== undefined;

        const newHours = hasHoursEdit
          ? parseHoursInput(draftHours[gKey][date])
          : (matching.length > 0 ? (matching[0].workedHours ?? 0) : 0);

        const newDesc = hasDescEdit
          ? (draftDesc[gKey][date].trim() || undefined)
          : (matching.length > 0 ? matching[0].workDescription : undefined);

        if (matching.length === 0) {
          if (newHours > 0 || newDesc) {
            const { id, createdAt, ...data } = representative;
            const created: Task = await createTaskAction({
              ...data,
              date,
              workedHours: newHours,
              workDescription: newDesc,
            });
            createdTasksList.push(created);
          }
        } else {
          const updated = await updateTaskAction(matching[0].id, {
            workedHours: newHours,
            workDescription: newDesc,
          });
          updatedTasksMap.set(matching[0].id, updated as Task);

          if (matching.length > 1) {
            const { deleteTaskAction } = await import("@/app/actions");
            for (let i = 1; i < matching.length; i++) {
              try {
                await deleteTaskAction(matching[i].id);
                deletedTaskIds.add(matching[i].id);
              } catch (err) {
                console.warn("Could not delete duplicate task:", matching[i].id, err);
              }
            }
          }
        }
      }

      setTasks((prev) => {
        const filtered = prev.filter((t) => !deletedTaskIds.has(t.id));
        const updated = filtered.map((t) => updatedTasksMap.get(t.id) || t);
        return [...createdTasksList, ...updated];
      });

      setDbTasks((prev) => {
        const filtered = prev.filter((t) => !deletedTaskIds.has(t.id));
        const updated = filtered.map((t) => updatedTasksMap.get(t.id) || t);
        return [...createdTasksList, ...updated];
      });

      setDraftHours({});
      setDraftDesc({});
      setModifiedCells(new Set());
      setActivePopover(null);
      toast.success("Timesheet saved successfully!");

      fetchTasksAction().then((fresh) => {
        if (fresh) {
          setDbTasks(fresh);
          if (currentEmployeeId != null) {
            setTasks(fresh.filter((t) => t.assigneeIds.includes(currentEmployeeId)));
          }
        }
      }).catch(console.error);
      return true;
    } catch (err: any) {
      console.error("Failed to batch save timesheet:", err);
      toast.error(err?.message || "Failed to save timesheet changes. Please try again.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleBatchSaveRef = useRef(handleBatchSaveTimesheet);
  handleBatchSaveRef.current = handleBatchSaveTimesheet;

  useEffect(() => {
    registerSaveHandler(() => handleBatchSaveRef.current());
    registerDiscardHandler(handleDiscardChanges);
    return () => {
      registerSaveHandler(null);
      registerDiscardHandler(null);
    };
  }, [registerSaveHandler, registerDiscardHandler, handleDiscardChanges]);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setActivePopover(null);
      }
    }
    function handleScroll(e: Event) {
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) {
        return;
      }
      setActivePopover(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const totalCalculatedWeekHours = useMemo(() => {
    return tasksByGroup.reduce((sum, [gKey]) => {
      const rowSum = days.reduce((s, iso) => s + parseHoursInput(getCellValue(gKey, iso)), 0);
      return sum + rowSum;
    }, 0);
  }, [tasksByGroup, days, draftHours, hoursByTaskDay]);

  const [placeholderRowsByWeek, setPlaceholderRowsByWeek] =
    useState<PlaceholderState>({});

  const currentPlaceholderRowIds: number[] = placeholderRowsByWeek[weekKey] ?? [];

  const [rowDraft, setRowDraft] = useState<RowDraft>({
    projectId: null,
    taskId: null,
    rowId: null,
  });
  const [showRowEditor, setShowRowEditor] = useState(false);
  const [isSavingRow, setIsSavingRow] = useState(false);

  // Options for Project dropdown (A-Z, only name, no ID/code)
  const projectSelectOptions = useMemo(() => {
    return [...dbProjects]
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
      .map((p) => ({
        value: p.id,
        label: p.name,
      }));
  }, [dbProjects]);

  // Options for Task dropdown: Only in progress, on hold or not started (NO completed tasks), A-Z
  const taskSelectOptions = useMemo(() => {
    if (rowDraft.projectId === null) return [];

    const projectTasks = dbTasks.filter((t) => t.projectId === rowDraft.projectId);

    // Identify all task names that have any completed entries
    const completedTaskNames = new Set(
      projectTasks
        .filter((t) => (t.status || "").toLowerCase().trim() === "completed")
        .map((t) => (t.name || "").toLowerCase().trim())
    );

    const allowedStatuses = new Set(["in progress", "on hold", "not started"]);

    const eligibleTasks = projectTasks.filter((t) => {
      const taskNameLower = (t.name || "").toLowerCase().trim();
      if (completedTaskNames.has(taskNameLower)) return false;
      const statusLower = (t.status || "").toLowerCase().trim();
      return allowedStatuses.has(statusLower);
    });

    const uniqueTasksByName = new Map<string, Task>();
    for (const t of eligibleTasks) {
      const nameKey = (t.name || "").trim().toLowerCase();
      if (!uniqueTasksByName.has(nameKey)) {
        uniqueTasksByName.set(nameKey, t);
      }
    }

    // Filter out tasks that are ALREADY in the current week's timesheet to prevent duplication!
    const existingNamesInWeek = new Set(
      weekTasks
        .filter((t) => t.projectId === rowDraft.projectId)
        .map((t) => (t.name || "").toLowerCase().trim())
    );

    return Array.from(uniqueTasksByName.values())
      .filter((t) => !existingNamesInWeek.has((t.name || "").toLowerCase().trim()))
      .sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }))
      .map((t) => ({
        value: t.id,
        label: t.name,
      }));
  }, [dbTasks, rowDraft.projectId, weekTasks]);

  // Custom react-select styling matching theme
  const customRowSelectStyles: StylesConfig<{ value: number; label: string }, false> = useMemo(() => ({
    control: (base, state) => ({
      ...base,
      backgroundColor: "var(--background)",
      borderColor: state.isFocused ? "var(--accent-500, #0078d4)" : "var(--border)",
      boxShadow: state.isFocused ? "0 0 0 1px var(--accent-500, rgba(0, 120, 212, 0.4))" : "none",
      minHeight: "2.375rem",
      borderRadius: "0.5rem",
      cursor: "pointer",
      fontSize: "0.875rem",
      "&:hover": {
        borderColor: state.isFocused ? "var(--accent-500, #0078d4)" : "var(--border)",
      },
    }),
    valueContainer: (base) => ({
      ...base,
      padding: "0 0.75rem",
    }),
    placeholder: (base) => ({
      ...base,
      color: "var(--muted)",
      fontSize: "0.875rem",
    }),
    singleValue: (base) => ({
      ...base,
      color: "var(--foreground)",
      fontSize: "0.875rem",
    }),
    input: (base) => ({
      ...base,
      color: "var(--foreground)",
      fontSize: "0.875rem",
      margin: 0,
      padding: 0,
    }),
    indicatorSeparator: () => ({
      display: "none",
    }),
    dropdownIndicator: (base, state) => ({
      ...base,
      color: state.isFocused ? "var(--accent-500, #0078d4)" : "var(--muted)",
      padding: "0 0.5rem",
      "&:hover": {
        color: "var(--accent-500, #0078d4)",
      },
    }),
    clearIndicator: (base) => ({
      ...base,
      padding: "0 0.25rem",
      color: "var(--muted)",
      cursor: "pointer",
      "&:hover": {
        color: "var(--foreground)",
      },
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: "var(--card)",
      borderRadius: "0.5rem",
      border: "1px solid var(--border)",
      boxShadow: "0 10px 15px -3px rgba(0,0,0,0.3), 0 4px 6px -4px rgba(0,0,0,0.2)",
      zIndex: 9999,
      overflow: "hidden",
    }),
    menuList: (base) => ({
      ...base,
      paddingTop: "0.25rem",
      paddingBottom: "0.25rem",
      backgroundColor: "var(--card)",
      maxHeight: "220px",
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 9999,
    }),
    option: (base, state) => ({
      ...base,
      fontSize: "0.875rem",
      padding: "0.45rem 0.75rem",
      backgroundColor: state.isSelected
        ? "var(--accent-100, rgba(0, 120, 212, 0.15))"
        : state.isFocused
          ? "var(--accent-50, rgba(0, 120, 212, 0.08))"
          : "transparent",
      color: state.isSelected ? "var(--accent-700, #005699)" : "var(--foreground)",
      cursor: "pointer",
      "&:active": {
        backgroundColor: "var(--accent-200, rgba(0, 120, 212, 0.25))",
      },
    }),
    noOptionsMessage: (base) => ({
      ...base,
      color: "var(--muted)",
      fontSize: "0.875rem",
    }),
  }), []);

  const setWeekPlaceholders = (
    week: string,
    updater: (prev: number[]) => number[]
  ) => {
    setPlaceholderRowsByWeek((prev) => {
      const prevRows = prev[week] ?? [];
      return {
        ...prev,
        [week]: updater(prevRows),
      };
    });
  };

  const removePlaceholderRow = (id: number) => {
    setWeekPlaceholders(weekKey, (prev) => prev.filter((r) => r !== id));
  };

  const openRowEditor = (_rowId: number | null = null) => {
    if (isLocked) return;
    setRowDraft({ projectId: null, taskId: null, rowId: null });
    setShowRowEditor(true);
  };

  const handleSaveRowDraft = async () => {
    if (!rowDraft.projectId) {
      toast.error("Please select a project.");
      return;
    }
    if (!rowDraft.taskId) {
      toast.error("Please select a task.");
      return;
    }
    if (currentEmployeeId == null) return;

    setIsSavingRow(true);
    try {
      const project = projectsById[rowDraft.projectId];
      if (!project) return;
      const sourceTask = dbTasks.find((t) => t.id === rowDraft.taskId);
      if (!sourceTask) return;

      const key = `${project.id}::${sourceTask.name}::${currentEmployeeId}`;
      if (weekTasks.some((t) => getTaskGroupKey(t) === key || (t.projectId === project.id && (t.name || "").toLowerCase().trim() === (sourceTask.name || "").toLowerCase().trim()))) {
        toast.error("This task is already in your timesheet for this week.");
        setShowRowEditor(false);
        return;
      }

      const rawStartDate = sourceTask.startDate || sourceTask.date || (sourceTask.createdAt ? sourceTask.createdAt.split("T")[0] : null);
      const taskStartDate = rawStartDate ? rawStartDate.split("T")[0] : days[0];

      const newRow: AddedRow = {
        groupKey: key,
        projectId: project.id,
        taskId: sourceTask.id,
        taskName: sourceTask.name,
        projectName: project.name,
        assigneeIds: [currentEmployeeId],
        status: sourceTask.status || "In Progress",
        priority: sourceTask.priority || "Medium",
        billingType: sourceTask.billingType || "billable",
        startDate: taskStartDate,
        dueDate: sourceTask.dueDate,
        description: sourceTask.description || "",
      };

      saveAddedRows({
        ...addedRowsByWeek,
        [weekKey]: [...(addedRowsByWeek[weekKey] || []).filter((r) => r.groupKey !== key), newRow],
      });

      setShowRowEditor(false);
      toast.success("Row added to timesheet");
    } catch (err: any) {
      console.error("Failed to add row:", err);
      toast.error(err?.message || "Failed to add row. Please try again.");
    } finally {
      setIsSavingRow(false);
    }
  };

  const handleRemoveRow = async (gKey: string) => {
    if (isLocked) return;

    const matchingInDb = tasks.filter(
      (t) =>
        getTaskGroupKey(t) === gKey &&
        t.date >= startISO &&
        t.date <= endISO &&
        (t.workedHours > 0 || (t.workDescription && t.workDescription.trim() !== ""))
    );

    if (matchingInDb.length > 0) {
      const confirmed = window.confirm(
        "This task has logged hours in this week. Removing it will delete these logged hours. Are you sure?"
      );
      if (!confirmed) return;

      try {
        const { deleteTaskAction } = await import("@/app/actions");
        for (const item of matchingInDb) {
          await deleteTaskAction(item.id);
        }
        setTasks((prev) => prev.filter((t) => !matchingInDb.some((m) => m.id === t.id)));
        setDbTasks((prev) => prev.filter((t) => !matchingInDb.some((m) => m.id === t.id)));
      } catch (err: any) {
        console.error("Failed to delete timesheet entries:", err);
        toast.error("Failed to delete logged hours from database.");
        return;
      }
    }

    const currentList = addedRowsByWeek[weekKey] || [];
    saveAddedRows({
      ...addedRowsByWeek,
      [weekKey]: currentList.filter((r) => r.groupKey !== gKey),
    });

    setDraftHours((prev) => {
      const next = { ...prev };
      delete next[gKey];
      return next;
    });
    setDraftDesc((prev) => {
      const next = { ...prev };
      delete next[gKey];
      return next;
    });
    setModifiedCells((prev) => {
      const next = new Set<string>();
      prev.forEach((cellKey) => {
        if (!cellKey.startsWith(`${gKey}@@@`)) {
          next.add(cellKey);
        }
      });
      return next;
    });

    toast.success("Row removed from timesheet");
  };

  const hasAnyTasksThisWeek = tasksByGroup.length > 0;
  const hasAnyTasksInRange = rangeTasks.length > 0;
  const hasPlaceholdersThisWeek = currentPlaceholderRowIds.length > 0;

  const goPrevWeek = () => {
    confirmNavigation(() => {
      const d = new Date(currentAnchor);
      d.setDate(d.getDate() - 7);
      setCurrentAnchor(d);
    }, {
      title: "Unsaved Timesheet Changes",
      message: "You have unsaved changes in your timesheet. If you switch weeks without saving, your updated hours and descriptions will be lost. Would you like to save before switching?",
      saveButtonText: "Save & Switch",
      discardButtonText: "Discard & Switch",
    });
  };

  const goNextWeek = () => {
    confirmNavigation(() => {
      const d = new Date(currentAnchor);
      d.setDate(d.getDate() + 7);
      setCurrentAnchor(d);
    }, {
      title: "Unsaved Timesheet Changes",
      message: "You have unsaved changes in your timesheet. If you switch weeks without saving, your updated hours and descriptions will be lost. Would you like to save before switching?",
      saveButtonText: "Save & Switch",
      discardButtonText: "Discard & Switch",
    });
  };

  const handleSubmitWeek = async () => {
    if (isLocked || currentEmployeeId == null) return;

    if (tasksByGroup.length === 0) {
      toast.error("Please add tasks first.");
      return;
    }

    try {
      // Auto-save any modified hours/descriptions before submitting
      if (modifiedCells.size > 0) {
        const saved = await handleBatchSaveTimesheet();
        if (!saved) return;
      }

      const updated = await upsertTimesheetAction({
        employeeId: currentEmployeeId,
        weekStart: weekKey,
        status: "Submitted"
      });
      setDbTimesheets(prev => {
        const other = prev.filter(ts => ts.id !== updated.id);
        return [...other, updated];
      });
      toast.success("Timesheet submitted for approval!");
    } catch (err: any) {
      console.error("Failed to submit week:", err);
      toast.error(err?.message || "Failed to submit week. Please try again.");
    }
  };

  const employee =
    currentEmployeeId != null ? employeesById[currentEmployeeId] : undefined;

  if (loadingEmployee || isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading timesheet...
      </main>
    );
  }

  if (currentEmployeeId === null) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-muted">
        No employee selected. Please go back and log in as an employee.
      </main>
    );
  }

  return (
    <main className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary-500/10 text-primary-500">
            <ClipboardClock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              My Timesheet
            </h1>
            <p className="text-sm text-muted">
              Weekly hours for {employee?.name ?? "this employee"}.
            </p>
          </div>
        </div>

        {/* Week nav */}
        <div className="flex items-center gap-2">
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
              <div
                className="relative h-7 w-7 cursor-pointer"
                onClick={() => {
                  const input = document.getElementById('timesheet-date-picker') as HTMLInputElement;
                  if (input) {
                    if (typeof input.showPicker === 'function') {
                      input.showPicker();
                    } else {
                      input.click();
                    }
                  }
                }}
              >
                <input
                  id="timesheet-date-picker"
                  type="date"
                  value={startISO}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const selectedDate = new Date(e.target.value);
                    confirmNavigation(() => {
                      setCurrentAnchor(selectedDate);
                    }, {
                      title: "Unsaved Timesheet Changes",
                      message: "You have unsaved changes in your timesheet. If you switch weeks without saving, your updated hours and descriptions will be lost. Would you like to save before switching?",
                      saveButtonText: "Save & Switch",
                      discardButtonText: "Discard & Switch",
                    });
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  aria-label="Select week date"
                />
                <div className="absolute inset-0 flex items-center justify-center rounded-md border border-border bg-background text-muted hover:bg-card pointer-events-none z-10">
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

          <Link
            href="/employee/reports/submitted-timesheets"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-background/80 hover:border-emerald-500/50 transition-colors shadow-xs"
            title="View My Submission History"
          >
            <FileCheck2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>Submission History</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-all shadow-xs cursor-pointer"
            title="Import timesheet entries from CSV or Excel (Timelive format supported)"
          >
            <FileDown className="h-4 w-4 text-emerald-500" />
            <span>Import CSV / Excel</span>
          </button>
        </div>
      </div>

      {isRejected && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-foreground">
          <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />
          <div>
            <p className="font-semibold text-red-500 mb-1">Timesheet Rejected</p>
            <p className="text-muted-foreground">{currentTimesheet?.rejectionComment}</p>
            <p className="mt-2 text-xs text-muted-foreground">Please make the requested changes and submit again.</p>
          </div>
        </div>
      )}

      {isUnsubmitRequested && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
          <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-600 dark:text-amber-400 mb-0.5">Unsubmit Request Pending</p>
            <p className="text-xs text-muted-foreground">
              You have requested to unsubmit this timesheet. An Admin has been notified to review your request. Once unsubmitted, you will be able to edit and resubmit your hours.
            </p>
            {currentTimesheet?.rejectionComment && (
              <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300 italic">
                Your note: &quot;{currentTimesheet.rejectionComment}&quot;
              </p>
            )}
          </div>
        </div>
      )}

      {/* Summary cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <Timer className="h-4 w-4" />
          </span>
          <div>
            <p className="text-muted mb-1">Total Week Hours</p>
            <p className="text-xl font-semibold">
              {totalCalculatedWeekHours.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/10 text-sky-500">
            <CalendarRange className="h-4 w-4" />
          </span>
          <div>
            <p className="text-muted mb-1">Week Range</p>
            <p className="text-sm">
              {formatDateShortWithYear(startISO)} –{" "}
              {formatDateShortWithYear(endISO)}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
              isApproved ? "bg-emerald-500/10 text-emerald-500" :
              isRejected ? "bg-red-500/10 text-red-500" :
              isUnsubmitRequested ? "bg-amber-500/10 text-amber-500" :
              isSubmitted ? "bg-blue-500/10 text-blue-500" :
              "bg-muted/40 text-muted-foreground"
            }`}>
              <ClipboardClock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-muted mb-1">Status</p>
              <p className={`text-xl font-semibold ${isApproved ? "text-emerald-500" :
                isRejected ? "text-red-500" :
                isUnsubmitRequested ? "text-amber-500" :
                  isSubmitted ? "text-blue-500" : ""
                }`}>
                {currentTimesheet?.status || "Not Submitted"}
              </p>
            </div>
          </div>

          {canRequestUnsubmit && (
            <button
              type="button"
              onClick={() => {
                setUnsubmitReason("");
                setShowUnsubmitModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-all shadow-xs shrink-0 cursor-pointer"
              title="Request Admin to unsubmit this timesheet so you can modify hours"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Request for unsubmit</span>
            </button>
          )}

          {isUnsubmitRequested && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              Unsubmit Pending
            </span>
          )}
        </div>
      </section>

      {/* Weekly grid with header toolbar (Add task + Save timesheet + Submit week) */}
      <section className="rounded-2xl border border-border bg-card overflow-visible">
        <div className="border-b border-border px-4 py-2.5 bg-background/60 flex flex-wrap gap-2 justify-between items-center">
          <span className="text-xs text-muted">
            Enter hours directly. Click to add a description, then click <strong>Save Timesheet</strong>.
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openRowEditor(null)}
              disabled={isLocked}
              className={`inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background/80 transition-colors shadow-xs ${isLocked
                ? "opacity-60 cursor-not-allowed"
                : ""
                }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add row</span>
            </button>

            {/* Import CSV button */}
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              disabled={isLocked}
              className={`inline-flex items-center gap-1 rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/5 px-3 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors shadow-xs ${
                isLocked ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
              }`}
              title="Import timesheet entries from Timelive CSV or Excel"
            >
              <FileDown className="h-3.5 w-3.5 text-emerald-500" />
              <span>Import CSV</span>
            </button>

            {/* Search timesheet by task name */}
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted pointer-events-none" />
              <input
                type="text"
                value={taskSearchQuery}
                onChange={(e) => setTaskSearchQuery(e.target.value)}
                placeholder="Search task by name..."
                className="h-8 w-44 sm:w-60 rounded-lg border border-border bg-background pl-8 pr-7 py-1 text-xs text-foreground placeholder:text-muted outline-none transition-colors focus:border-primary-500 focus:ring-1 focus:ring-primary-500/40"
              />
              {taskSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTaskSearchQuery("")}
                  className="absolute right-2 text-muted hover:text-foreground text-xs font-semibold"
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleBatchSaveTimesheet}
              disabled={isLocked || isSaving}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-all ${
                hasUnsavedChanges
                  ? "bg-emerald-500 text-white hover:bg-emerald-400 ring-2 ring-emerald-500/30"
                  : "border border-border bg-background text-foreground hover:bg-card"
              } ${isLocked || isSaving ? "opacity-60 cursor-not-allowed" : ""}`}
            >
              <Save className={`h-3.5 w-3.5 ${isSaving ? "animate-spin" : ""}`} />
              <span>{isSaving ? "Saving..." : "Save Timesheet"}</span>
              {hasUnsavedChanges && (
                <span className="h-2 w-2 rounded-full bg-slate-950 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSubmitWeek}
              disabled={isLocked}
              title={
                isLocked
                  ? "Timesheet is locked"
                  : tasksByGroup.length === 0
                  ? "Please add tasks first"
                  : "Submit weekly timesheet for approval"
              }
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold shadow-sm ${isLocked
                ? "bg-emerald-500/10 text-emerald-500 cursor-default"
                : "bg-emerald-500 text-white hover:bg-emerald-400 cursor-pointer"
                }`}
            >
              <FileInput className="h-3.5 w-3.5" />
              {isApproved ? "Approved" : isUnsubmitRequested ? "Unsubmit Pending" : isSubmitted ? "Submitted" : isRejected ? "Resubmit Week" : "Submit week"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto overflow-y-visible">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium w-64">Project – Task</th>
                {days.map((iso) => {
                  const isToday = iso === todayISO;
                  return (
                    <th
                      key={iso}
                      className={`px-3 py-3 text-center transition-colors ${
                        isToday
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border-b-2 border-emerald-500"
                          : "font-medium text-muted"
                      }`}
                    >
                      <div>{formatDayName(iso)}</div>
                      <div className={`text-[11px] mt-0.5 ${
                        isToday
                          ? "text-emerald-600/90 dark:text-emerald-400/90 font-semibold"
                          : "text-muted"
                      }`}>
                        {formatDateLabel(iso)}
                      </div>
                    </th>
                  );
                })}
                <th className="px-4 py-3 font-medium text-right w-20">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filteredTasksByGroup.map(([gKey, task]) => {
                const rowTotal = days.reduce(
                  (sum, iso) => sum + parseHoursInput(getCellValue(gKey, iso)),
                  0
                );

                return (
                  <tr key={gKey}>
                    <td className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-foreground font-medium truncate" title={task.name}>{task.name}</p>
                          <p className="text-[11px] text-muted inline-flex items-center gap-1 flex-wrap">
                            <span>
                              {projectsById[task.projectId]?.name ??
                                task.projectName}
                            </span>
                            <span className="h-1 w-1 rounded-full bg-border" />
                            <span>{task.status}</span>
                          </p>
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(gKey)}
                            className="opacity-40 hover:opacity-100 p-1 rounded-md text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all shrink-0"
                            title="Remove row from timesheet"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    {days.map((iso, dayIndex) => {
                      const isToday = iso === todayISO;
                      const isCompleted = task.status === "Completed";
                      const taskStartDate = groupStartDateByKey[gKey] || task.startDate;
                      const isPriorToStart = !!taskStartDate && iso < taskStartDate;
                      const isCellDisabled = isLocked || isCompleted || isPriorToStart;
                      const isPopoverOpen = activePopover?.gKey === gKey && activePopover?.date === iso;
                      const cellVal = getCellValue(gKey, iso);
                      const cellDesc = getCellDesc(gKey, iso);

                      let cellTitle = "";
                      if (isCompleted) cellTitle = "Cannot add or update hours for a completed task";
                      else if (isPriorToStart) cellTitle = `Cannot add or update hours for days prior to task start date (${taskStartDate})`;

                      return (
                        <td
                          key={iso}
                          title={cellTitle}
                          className={`px-2 py-2 text-center text-foreground transition-colors relative ${
                            isToday ? "bg-emerald-500/[0.04] dark:bg-emerald-500/[0.07]" : ""
                          }`}
                        >
                          <div className="relative flex items-center justify-center">
                            <input
                              type="text"
                              value={cellVal}
                              placeholder="0.00"
                              disabled={isCellDisabled}
                              onFocus={(e) => {
                                if (!isCellDisabled) {
                                  setActivePopover({ gKey, date: iso, rect: e.currentTarget.getBoundingClientRect() });
                                }
                              }}
                              onClick={(e) => {
                                if (!isCellDisabled) {
                                  setActivePopover({ gKey, date: iso, rect: e.currentTarget.getBoundingClientRect() });
                                }
                              }}
                              onChange={(e) => handleHoursChange(gKey, iso, e.target.value)}
                              className={`w-16 h-8 text-center text-xs font-mono rounded-lg border transition-all outline-none ${
                                isToday
                                  ? "border-emerald-500/50 bg-emerald-500/5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                  : "border-border bg-background focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                              } ${isCellDisabled ? "opacity-45 cursor-not-allowed bg-muted/5" : "hover:border-foreground/30"} ${
                                cellDesc ? "border-b-2 border-b-emerald-500" : ""
                              }`}
                            />
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-right text-foreground font-semibold">
                      {rowTotal.toFixed(2)}
                    </td>
                  </tr>
                );
              })}

              {filteredTasksByGroup.length === 0 && (
                <tr>
                  <td
                    className="px-4 py-12 text-center text-xs text-muted"
                    colSpan={days.length + 2}
                  >
                    {taskSearchQuery ? (
                      <span>No tasks found matching &quot;{taskSearchQuery}&quot;</span>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <p className="text-sm text-muted">No tasks added to this week&apos;s timesheet yet.</p>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => openRowEditor(null)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary-500/30 bg-primary-500/10 px-3 py-1.5 text-xs font-medium text-primary-500 hover:bg-primary-500/20 transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add row</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>

            {filteredTasksByGroup.length > 0 && (
              <tfoot className="bg-background/80 border-t border-border text-xs text-muted">
                <tr>
                  <td className="px-4 py-3 font-medium">TOTAL HOURS</td>
                  {days.map((iso) => {
                    const isToday = iso === todayISO;
                    const dayTotal = filteredTasksByGroup.reduce((sum, [gKey]) => {
                      return sum + parseHoursInput(getCellValue(gKey, iso));
                    }, 0);
                    return (
                      <td
                        key={iso}
                        className={`px-3 py-3 text-center transition-colors ${
                          isToday
                            ? "bg-emerald-500/10 font-bold text-emerald-600 dark:text-emerald-400"
                            : ""
                        }`}
                      >
                        {dayTotal.toFixed(2)}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right font-semibold text-foreground">
                    {filteredTasksByGroup
                      .reduce((sum, [gKey]) => {
                        const rowSum = days.reduce(
                          (s, iso) => s + parseHoursInput(getCellValue(gKey, iso)),
                          0
                        );
                        return sum + rowSum;
                      }, 0)
                      .toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Update Timesheet (row editor) */}
      {showRowEditor && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-lg rounded-2xl bg-card text-foreground shadow-2xl border border-border overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h2 className="text-sm font-semibold">Add Task to Timesheet</h2>
              <button
                type="button"
                onClick={() => setShowRowEditor(false)}
                className="h-7 w-7 rounded-full border border-border text-muted hover:bg-background"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveRowDraft();
              }}
            >
              <div className="px-5 py-4 space-y-4 text-sm">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Project Name
                  </label>
                  <Select
                    instanceId="employee-project-select"
                    options={projectSelectOptions}
                    value={
                      rowDraft.projectId
                        ? projectSelectOptions.find((opt) => opt.value === rowDraft.projectId) || null
                        : null
                    }
                    onChange={(opt) => {
                      setRowDraft((prev) => ({
                        ...prev,
                        projectId: opt ? opt.value : null,
                        taskId: null,
                      }));
                    }}
                    placeholder="Select Project"
                    isSearchable
                    isClearable
                    classNamePrefix="react-select"
                    styles={customRowSelectStyles}
                    menuPlacement="auto"
                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                    menuPosition="fixed"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    Task Name
                  </label>
                  <Select
                    instanceId="employee-task-select"
                    options={taskSelectOptions}
                    value={
                      rowDraft.taskId
                        ? taskSelectOptions.find((opt) => opt.value === rowDraft.taskId) || null
                        : null
                    }
                    onChange={(opt) => {
                      setRowDraft((prev) => ({
                        ...prev,
                        taskId: opt ? opt.value : null,
                      }));
                    }}
                    isDisabled={rowDraft.projectId === null}
                    placeholder={rowDraft.projectId === null ? "Select Project first" : "Select Task"}
                    noOptionsMessage={() =>
                      rowDraft.projectId === null
                        ? "Select Project first"
                        : "No eligible tasks found (all eligible tasks already added or completed)"
                    }
                    isSearchable
                    isClearable
                    classNamePrefix="react-select"
                    styles={customRowSelectStyles}
                    menuPlacement="auto"
                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                    menuPosition="fixed"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border bg-background/60 px-5 py-3">
                <button
                  type="submit"
                  disabled={!rowDraft.projectId || !rowDraft.taskId || isSavingRow || isSubmitted}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-1.5 text-xs text-foreground hover:bg-card disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {isSavingRow ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Row</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRowEditor(false)}
                  className="rounded-lg border border-border bg-background px-4 py-1.5 text-xs text-foreground hover:bg-card"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Portal Floating Description Popover */}
      {isMounted && activePopover && activePopover.rect && typeof document !== "undefined" && createPortal(
        (() => {
          const popoverWidth = 280;
          const spaceBelow = window.innerHeight - activePopover.rect.bottom;
          const openAbove = spaceBelow < 200 && activePopover.rect.top > 200;

          const cellCenter = activePopover.rect.left + activePopover.rect.width / 2;
          let popoverLeft = cellCenter - popoverWidth / 2;
          popoverLeft = Math.max(12, Math.min(window.innerWidth - popoverWidth - 12, popoverLeft));

          const popoverStyle: React.CSSProperties = {
            position: "fixed",
            left: `${popoverLeft}px`,
            width: `${popoverWidth}px`,
            zIndex: 9999,
            ...(openAbove
              ? { bottom: `${window.innerHeight - activePopover.rect.top + 6}px` }
              : { top: `${activePopover.rect.bottom + 6}px` }),
          };

          const currentCellDesc = getCellDesc(activePopover.gKey, activePopover.date);

          return (
            <div
              ref={popoverRef}
              style={popoverStyle}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="rounded-xl border border-border bg-card p-3 shadow-2xl text-left animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-foreground">
                  Description:
                </span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="text-[11px] text-muted hover:text-foreground px-1.5 py-0.5 rounded hover:bg-background"
                >
                  ✕
                </button>
              </div>
              <textarea
                value={currentCellDesc}
                onChange={(e) => {
                  let val = e.target.value;
                  if (val.length > 250) {
                    toast.error("Max characters limit reached");
                    val = val.substring(0, 250);
                  }
                  handleDescChange(activePopover.gKey, activePopover.date, val);
                }}
                rows={3}
                placeholder="Enter task work description..."
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 resize-y"
              />
              <div className="flex items-center justify-between mt-1.5 text-[10px] text-muted">
                <span>{currentCellDesc.length} / 250</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="px-2.5 py-0.5 rounded-md bg-emerald-500 text-white font-semibold hover:bg-emerald-400 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          );
        })(),
        document.body
      )}

      {/* Request Unsubmit Modal */}
      {showUnsubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 shrink-0">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">Request to Unsubmit Timesheet</h3>
                <p className="text-xs text-muted">Week of {formatDateShortWithYear(startISO)} – {formatDateShortWithYear(endISO)}</p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Once requested, an Admin will be notified to unsubmit your timesheet so you can make changes and resubmit.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Reason for changes (Optional)</label>
              <textarea
                value={unsubmitReason}
                onChange={(e) => setUnsubmitReason(e.target.value)}
                placeholder="e.g., Forgot to log Friday hours, need to adjust task descriptions..."
                rows={3}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowUnsubmitModal(false);
                  setUnsubmitReason("");
                }}
                disabled={isSubmittingUnsubmit}
                className="px-3.5 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestUnsubmit}
                disabled={isSubmittingUnsubmit}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 text-xs font-semibold text-white hover:bg-amber-600 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingUnsubmit ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Send Request</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reusable Import Modal */}
      <ImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Timesheets"
        entityName="Timesheets"
        description="Upload CSV or Excel (.xlsx/.xls) files with timesheet logs. Supports detailed daily time entries with employee, date, project, task, and hours."
        expectedColumns={["Employee Name", "Date", "Project Name", "Task Name", "Hours"]}
        sampleTemplateData={[
          {
            "Employee Name": "Karan Desai",
            "Date": "2026-06-01",
            "Project Name": "NovaMart Online Store",
            "Task Name": "Develop Product Search and Category Filters",
            "Work Type": "Standard",
            "Hours": "0.03",
            "Duration": "00:02",
            "Description": "Implemented product search filters",
            "Approval Status": "Submitted"
          },
          {
            "Employee Name": "Rahul Mehta",
            "Date": "2026-07-20",
            "Project Name": "UrbanNest Property Portal",
            "Task Name": "Develop Property Listing and Search Module",
            "Work Type": "Standard",
            "Hours": "2.00",
            "Duration": "02:00",
            "Description": "Search optimization",
            "Approval Status": "Submitted"
          }
        ]}
        onImport={async (rows) => {
          return await importTimesheetsAction(rows);
        }}
        onSuccess={async () => {
          if (currentEmployeeId != null) {
            const [u, p, t, ts] = await Promise.all([
              fetchUsersAction(),
              fetchProjectsAction(),
              fetchTasksAction(),
              fetchEmployeeTimesheetsAction(currentEmployeeId),
            ]);
            setUsers(u);
            setDbProjects(p);
            setDbTasks(t);
            setDbTimesheets(ts);
          }
          toast.success("Timesheets refreshed successfully!");
        }}
      />
    </main>
  );
}
