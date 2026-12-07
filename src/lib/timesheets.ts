import pool from "./db";
import type { Timesheet } from "@/types";

export interface SubmittedTimesheetReportItem {
  id: string;
  timesheetId: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  employeeEmail: string;
  employeeDepartment: string;
  employeeAvatar: string | null;
  weekStart: string; // "YYYY-MM-DD"
  weekEnd: string;   // "YYYY-MM-DD"
  submittedAt: string; // ISO string
  submittedByUserId?: number | null;
  submittedByName?: string | null;
  status: string;
  rejectionComment?: string | null;
  totalHours: number;
  taskCount: number;
  projectCount: number;
  projectNames: string[];
  tasks: {
    id: number;
    name: string;
    projectName: string;
    projectCode?: string;
    date: string;
    workedHours: number;
    billingType?: string;
  }[];
}

export interface SubmittedTimesheetsReportFilter {
  employeeId?: number | null;
  datePreset?: "this_week" | "this_month" | "this_year" | "custom" | "all" | string;
  startDate?: string;
  endDate?: string;
  filterBy?: "submittedAt" | "weekStart";
  organizationId?: string | null;
}

function parseDate(s: any): Date | null {
  if (!s) return null;
  if (s instanceof Date) {
    if (isNaN(s.getTime())) return null;
    return s;
  }
  // Handle Excel serial date numbers (e.g. 46183 for 2026-06-10)
  if (typeof s === "number" || (typeof s === "string" && /^\d+(\.\d+)?$/.test(String(s).trim()))) {
    const num = Number(s);
    if (num > 20000 && num < 80000) {
      const ms = Math.round((num - 25569) * 86400 * 1000);
      return new Date(ms);
    }
  }
  if (typeof s !== "string") {
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    return d;
  }
  const str = s.trim();
  if (str.includes("NaN")) return null;
  if (str.includes("/")) {
    const parts = str.split("/");
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        return new Date(Date.UTC(y, m, d));
      }
    }
  }
  const parts = str.split("-");
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return new Date(Date.UTC(y, m, d));
  }
  const date = new Date(str);
  if (isNaN(date.getTime())) return null;
  return date;
}

function formatDate(d: any): string | null {
  if (!d) return null;
  if (d instanceof Date) {
    if (isNaN(d.getTime())) return null;
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    const formatted = `${year}-${month}-${day}`;
    if (formatted.includes("NaN")) return null;
    return formatted;
  }
  if (typeof d === "string") {
    const s = d.split("T")[0];
    if (s.includes("NaN")) return null;
    return s;
  }
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return null;
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const formatted = `${year}-${month}-${day}`;
    if (formatted.includes("NaN")) return null;
    return formatted;
  } catch {
    return null;
  }
}

let hasTableBeenChecked = false;
export async function ensureTimesheetSubmissionLogTable(): Promise<void> {
  if (hasTableBeenChecked) return;
  try {
    await (pool as any).query(`
      CREATE TABLE IF NOT EXISTS "TimesheetSubmissionLog" (
        "id" INT AUTO_INCREMENT PRIMARY KEY,
        "timesheetId" INT NULL,
        "employeeId" INT NOT NULL,
        "submittedByUserId" INT NULL,
        "weekStart" DATE NOT NULL,
        "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "totalHours" FLOAT NOT NULL DEFAULT 0,
        "taskCount" INT NOT NULL DEFAULT 0,
        "projectCount" INT NOT NULL DEFAULT 0,
        "status" VARCHAR(50) NOT NULL DEFAULT 'Submitted',
        "note" VARCHAR(500) NULL,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX "idx_ts_sub_emp" ("employeeId"),
        INDEX "idx_ts_sub_date" ("submittedAt"),
        INDEX "idx_ts_sub_week" ("weekStart")
      )
    `);
    hasTableBeenChecked = true;
  } catch (err) {
    console.warn("Could not ensure TimesheetSubmissionLog table (falling back gracefully):", err);
  }
}

export async function recordTimesheetSubmission(params: {
  timesheetId: number;
  employeeId: number;
  weekStart: string;
  submittedByUserId?: number | null;
  status?: string;
}): Promise<void> {
  await ensureTimesheetSubmissionLogTable();

  const { timesheetId, employeeId, weekStart, submittedByUserId, status = "Submitted" } = params;
  const startDate = parseDate(weekStart);
  if (!startDate) return;

  const endDate = new Date(startDate.getTime());
  endDate.setDate(endDate.getDate() + 6);
  endDate.setHours(23, 59, 59, 999);

  let totalHours = 0;
  let taskCount = 0;
  let projectCount = 0;

  try {
    const tasks = await pool.task.findMany({
      where: {
        assignees: {
          some: { id: employeeId }
        },
        startDate: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        id: true,
        workedHours: true,
        projectId: true
      }
    });

    taskCount = tasks.length;
    totalHours = tasks.reduce((sum, t) => sum + (Number(t.workedHours) || 0), 0);
    projectCount = new Set(tasks.map(t => t.projectId)).size;

    const dailyTimes = await pool.dailyTime.findMany({
      where: {
        employeeId,
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        totalSeconds: true
      }
    });
    const dailyHours = dailyTimes.reduce((sum, dt) => sum + (Number(dt.totalSeconds) || 0) / 3600, 0);
    if (dailyHours > totalHours) {
      totalHours = Math.round(dailyHours * 100) / 100;
    }
  } catch (e) {
    console.warn("Could not calculate week task metrics for submission log:", e);
  }

  try {
    const formattedWeekStart = formatDate(startDate) || weekStart;
    const now = new Date();
    await (pool as any).query(
      `INSERT INTO "TimesheetSubmissionLog" 
       ("timesheetId", "employeeId", "submittedByUserId", "weekStart", "submittedAt", "totalHours", "taskCount", "projectCount", "status") 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        timesheetId,
        employeeId,
        submittedByUserId || employeeId,
        formattedWeekStart,
        now,
        totalHours,
        taskCount,
        projectCount,
        status
      ]
    );
  } catch (err) {
    console.warn("Could not insert TimesheetSubmissionLog row:", err);
  }
}

export async function getTimesheets(organizationId?: string | null): Promise<Timesheet[]> {
  const where: any = {};
  if (organizationId) {
    where.organizationId = organizationId;
  }
  const timesheets = await pool.timesheet.findMany({ where });
  return timesheets.map(ts => ({
    id: ts.id,
    employeeId: ts.employeeId,
    weekStart: formatDate(ts.weekStart) || "",
    status: ts.status || "Not Submitted",
    rejectionComment: ts.rejectionComment ?? undefined,
    organizationId: ts.organizationId,
  }));
}

export async function getEmployeeTimesheets(employeeId: number): Promise<Timesheet[]> {
  const timesheets = await pool.timesheet.findMany({
    where: { employeeId },
  });
  return timesheets.map(ts => ({
    id: ts.id,
    employeeId: ts.employeeId,
    weekStart: formatDate(ts.weekStart) || "",
    status: ts.status || "Not Submitted",
    rejectionComment: ts.rejectionComment ?? undefined,
    organizationId: ts.organizationId,
  }));
}

export async function upsertTimesheet(data: Omit<Timesheet, "id">, submittedByUserId?: number): Promise<Timesheet> {
  const { employeeId, weekStart, status } = data;

  let orgId = (data as any).organizationId;
  if (!orgId) {
    const emp = await pool.employee.findUnique({
      where: { id: employeeId },
      select: { organizationId: true }
    });
    orgId = emp?.organizationId || null;
  }

  const existing = await pool.timesheet.findFirst({
    where: { employeeId, weekStart: parseDate(weekStart)! },
  });

  let resultTimesheet: any;

  if (existing) {
    resultTimesheet = await pool.timesheet.update({
      where: { id: existing.id },
      data: { status, rejectionComment: null, organizationId: orgId || existing.organizationId },
    });
  } else {
    resultTimesheet = await pool.timesheet.create({
      data: { employeeId, weekStart: parseDate(weekStart)!, status, organizationId: orgId },
    });
  }

  if (status === "Submitted") {
    await recordTimesheetSubmission({
      timesheetId: resultTimesheet.id,
      employeeId,
      weekStart,
      submittedByUserId: submittedByUserId || employeeId,
      status: "Submitted"
    }).catch(err => console.error("Failed to record timesheet submission log:", err));
  }

  return {
    id: resultTimesheet.id,
    employeeId: resultTimesheet.employeeId,
    weekStart: formatDate(resultTimesheet.weekStart) || "",
    status: resultTimesheet.status,
    rejectionComment: resultTimesheet.rejectionComment ?? undefined,
  };
}

export async function approveTimesheet(timesheetId: number): Promise<Timesheet> {
  const updated = await pool.timesheet.update({
    where: { id: timesheetId },
    data: { status: "Approved" },
  });

  try {
    await (pool as any).query(
      `UPDATE "TimesheetSubmissionLog" SET "status" = 'Approved' WHERE "timesheetId" = $1`,
      [timesheetId]
    );
  } catch {}

  return {
    id: updated.id,
    employeeId: updated.employeeId,
    weekStart: formatDate(updated.weekStart) || "",
    status: updated.status,
    rejectionComment: updated.rejectionComment ?? undefined,
  };
}

export async function rejectTimesheet(timesheetId: number, comment: string): Promise<Timesheet> {
  const updated = await pool.timesheet.update({
    where: { id: timesheetId },
    data: { status: "Rejected", rejectionComment: comment },
  });

  try {
    await (pool as any).query(
      `UPDATE "TimesheetSubmissionLog" SET "status" = 'Rejected', "note" = $2 WHERE "timesheetId" = $1`,
      [timesheetId, comment]
    );
  } catch {}

  return {
    id: updated.id,
    employeeId: updated.employeeId,
    weekStart: formatDate(updated.weekStart) || "",
    status: updated.status,
    rejectionComment: updated.rejectionComment ?? undefined,
  };
}

export async function requestUnsubmitTimesheet(
  employeeId: number,
  weekStart: string,
  reason?: string
): Promise<Timesheet> {
  const parsed = parseDate(weekStart)!;
  let ts = await pool.timesheet.findFirst({
    where: { employeeId, weekStart: parsed },
  });

  if (ts) {
    ts = await pool.timesheet.update({
      where: { id: ts.id },
      data: {
        status: "Unsubmit Requested",
        rejectionComment: reason || null,
      },
    });
  } else {
    ts = await pool.timesheet.create({
      data: {
        employeeId,
        weekStart: parsed,
        status: "Unsubmit Requested",
        rejectionComment: reason || null,
      },
    });
  }

  try {
    await (pool as any).query(
      `UPDATE "TimesheetSubmissionLog" SET "status" = 'Unsubmit Requested', "note" = $2 WHERE "timesheetId" = $1 OR ("employeeId" = $3 AND "weekStart" = $4)`,
      [ts.id, reason || null, employeeId, formatDate(parsed) || weekStart]
    );
  } catch {}

  return {
    id: ts.id,
    employeeId: ts.employeeId,
    weekStart: formatDate(ts.weekStart) || "",
    status: ts.status,
    rejectionComment: ts.rejectionComment ?? undefined,
  };
}

export async function unsubmitTimesheet(timesheetId: number): Promise<Timesheet> {
  const updated = await pool.timesheet.update({
    where: { id: timesheetId },
    data: {
      status: "Not Submitted",
      rejectionComment: null,
    },
  });

  try {
    await (pool as any).query(
      `UPDATE "TimesheetSubmissionLog" SET "status" = 'Not Submitted', "note" = NULL WHERE "timesheetId" = $1`,
      [timesheetId]
    );
  } catch {}

  return {
    id: updated.id,
    employeeId: updated.employeeId,
    weekStart: formatDate(updated.weekStart) || "",
    status: updated.status,
    rejectionComment: updated.rejectionComment ?? undefined,
  };
}

function getWeekRangeFromDateStr(dateStr: string): { weekStart: string; weekEnd: string } {
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      const date = new Date(Date.UTC(y, m, d));
      const day = date.getUTCDay(); // 0 is Sunday, 1 is Monday...
      const diffToMonday = (day + 6) % 7;
      const monday = new Date(date.getTime() - diffToMonday * 86400000);
      const sunday = new Date(monday.getTime() + 6 * 86400000);
      return {
        weekStart: formatDate(monday) || dateStr,
        weekEnd: formatDate(sunday) || dateStr,
      };
    }
  }
  const date = parseDate(dateStr) || new Date();
  const day = date.getDay();
  const diffToMonday = (day + 6) % 7;
  const monday = new Date(date.getTime() - diffToMonday * 86400000);
  const sunday = new Date(monday.getTime() + 6 * 86400000);
  return {
    weekStart: formatDate(monday) || dateStr,
    weekEnd: formatDate(sunday) || dateStr,
  };
}

export async function fetchSubmittedTimesheetsReport(
  filters?: SubmittedTimesheetsReportFilter
): Promise<SubmittedTimesheetReportItem[]> {
  await ensureTimesheetSubmissionLogTable();

  // 1. Fetch all employees for fast lookup
  const empWhere: any = {};
  if (filters?.organizationId) {
    empWhere.organizationId = filters.organizationId;
  }
  const employees = await pool.employee.findMany({
    where: empWhere,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      code: true,
      department: true,
      avatarUrl: true,
    },
  });
  const employeeMap = new Map<number, (typeof employees)[0]>();
  employees.forEach((e) => employeeMap.set(e.id, e));

  // 2. Fetch logged submissions from TimesheetSubmissionLog
  let logRows: any[] = [];
  try {
    const res = await (pool as any).query(
      `SELECT * FROM "TimesheetSubmissionLog" ORDER BY "submittedAt" DESC`
    );
    logRows = res?.rows || [];
  } catch {
    logRows = [];
  }

  // 3. Fetch all timesheets from Timesheet table
  const tsWhere: any = {};
  if (filters?.organizationId) {
    tsWhere.organizationId = filters.organizationId;
  }
  const allTimesheets = await pool.timesheet.findMany({
    where: tsWhere,
    orderBy: {
      updatedAt: "desc",
    },
  });

  const tsMap = new Map<string, (typeof allTimesheets)[0]>();
  allTimesheets.forEach((ts) => {
    const w = formatDate(ts.weekStart);
    if (w) {
      tsMap.set(`${ts.employeeId}@@@${w}`, ts);
    }
  });

  const logMap = new Map<string, any>();
  const logByTsId = new Map<number, any>();
  logRows.forEach((row) => {
    const w = formatDate(row.weekStart);
    if (w && row.employeeId) {
      logMap.set(`${row.employeeId}@@@${w}`, row);
    }
    if (row.timesheetId) {
      logByTsId.set(Number(row.timesheetId), row);
    }
  });

  // 4. Fetch tasks assigned to employees
  const taskWhere: any = {};
  if (
    filters?.employeeId != null &&
    String(filters.employeeId) !== "all" &&
    Number(filters.employeeId) > 0
  ) {
    taskWhere.assignees = {
      some: { id: Number(filters.employeeId) },
    };
  }

  const allTasks = await pool.task.findMany({
    where: taskWhere,
    select: {
      id: true,
      name: true,
      projectName: true,
      startDate: true,
      workedHours: true,
      billingType: true,
      status: true,
      project: {
        select: { id: true, name: true, code: true },
      },
      assignees: {
        select: { id: true },
      },
    },
  });

  // 5. Group tasks strictly by (employeeId, weekStart) - ONLY weeks where tasks are added
  interface WeekTaskGroup {
    employeeId: number;
    weekStart: string;
    weekEnd: string;
    tasks: {
      id: number;
      name: string;
      projectName: string;
      projectCode?: string;
      date: string;
      workedHours: number;
      billingType: string;
    }[];
  }

  const groupsMap = new Map<string, WeekTaskGroup>();

  for (const t of allTasks) {
    const dateStr = formatDate(t.startDate);
    if (!dateStr) continue;

    const { weekStart, weekEnd } = getWeekRangeFromDateStr(dateStr);

    for (const a of t.assignees) {
      const empId = a.id;
      if (
        filters?.employeeId != null &&
        String(filters.employeeId) !== "all" &&
        Number(filters.employeeId) > 0
      ) {
        if (empId !== Number(filters.employeeId)) continue;
      }

      const key = `${empId}@@@${weekStart}`;
      let group = groupsMap.get(key);
      if (!group) {
        group = {
          employeeId: empId,
          weekStart,
          weekEnd,
          tasks: [],
        };
        groupsMap.set(key, group);
      }

      group.tasks.push({
        id: t.id,
        name: t.name,
        projectName: t.project?.name || t.projectName || "General",
        projectCode: t.project?.code,
        date: dateStr,
        workedHours: Number(t.workedHours) || 0,
        billingType: t.billingType || "billable",
      });
    }
  }

  // 6. Build report items ONLY for weeks in which tasks were added
  const reportItems: SubmittedTimesheetReportItem[] = [];

  for (const [key, group] of groupsMap.entries()) {
    if (group.tasks.length === 0) continue;

    const emp = employeeMap.get(group.employeeId);
    const ts = tsMap.get(key);
    const logRow = logMap.get(key) || (ts ? logByTsId.get(ts.id) : null);

    let status = "Not Submitted";
    let rejectionComment: string | null = null;
    let submittedAt: string = "";
    let timesheetId = 0;
    let submittedByUserId: number | null = null;

    if (ts) {
      timesheetId = ts.id;
      status = ts.status || "Not Submitted";
      rejectionComment = ts.rejectionComment || null;
      if (status !== "Not Submitted") {
        submittedAt =
          logRow?.submittedAt instanceof Date
            ? logRow.submittedAt.toISOString()
            : logRow?.submittedAt
            ? String(logRow.submittedAt)
            : (ts.updatedAt || ts.createdAt).toISOString();
        submittedByUserId = logRow?.submittedByUserId || ts.employeeId;
      }
    } else if (logRow) {
      timesheetId = logRow.timesheetId || 0;
      status = logRow.status || "Submitted";
      submittedAt =
        logRow.submittedAt instanceof Date
          ? logRow.submittedAt.toISOString()
          : String(logRow.submittedAt);
      submittedByUserId = logRow.submittedByUserId;
      rejectionComment = logRow.note || null;
    }

    const totalHours =
      Math.round(group.tasks.reduce((sum, t) => sum + t.workedHours, 0) * 100) / 100;
    const uniqueTaskNames = new Set(
      group.tasks.map((t) => (t.name || "").trim().toLowerCase())
    );
    const taskCount = uniqueTaskNames.size;
    const projectNames = Array.from(new Set(group.tasks.map((t) => t.projectName)));
    const projectCount = projectNames.length;

    reportItems.push({
      id: `week-${group.employeeId}-${group.weekStart}`,
      timesheetId,
      employeeId: group.employeeId,
      employeeName: emp
        ? `${emp.firstName} ${emp.lastName}`.trim()
        : `Employee #${group.employeeId}`,
      employeeCode: emp?.code || "",
      employeeEmail: emp?.email || "",
      employeeDepartment: emp?.department || "",
      employeeAvatar: emp?.avatarUrl || null,
      weekStart: group.weekStart,
      weekEnd: group.weekEnd,
      submittedAt,
      submittedByUserId,
      status,
      rejectionComment,
      totalHours,
      taskCount,
      projectCount,
      projectNames,
      tasks: group.tasks,
    });
  }

  // 7. Apply date filters
  let filtered = reportItems;

  if (filters?.startDate || filters?.endDate) {
    filtered = filtered.filter((item) => {
      if (filters.startDate && item.weekStart < filters.startDate) return false;
      if (filters.endDate && item.weekStart > filters.endDate) return false;
      return true;
    });
  }

  // 8. Sort newest week first (descending), then by employee name
  filtered.sort((a, b) => {
    if (b.weekStart !== a.weekStart) {
      return b.weekStart.localeCompare(a.weekStart);
    }
    return a.employeeName.localeCompare(b.employeeName);
  });

  return filtered;
}

function getMondayUtc(d: Date): Date {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay();
  const diff = (day + 6) % 7;
  return new Date(date.getTime() - diff * 86400000);
}

export async function importTimesheets(
  records: any[],
  organizationId?: string | null
): Promise<{ count: number; totalHours: number; timesheetsCount: number; imported: any[] }> {
  let count = 0;
  let totalHours = 0;
  const imported: any[] = [];

  const empWhere: any = {};
  const prjWhere: any = {};
  if (organizationId) {
    empWhere.organizationId = organizationId;
    prjWhere.organizationId = organizationId;
  }

  const [employees, projects, tasks] = await Promise.all([
    pool.employee.findMany({ where: empWhere }),
    pool.project.findMany({ where: prjWhere, include: { teamMembers: { select: { id: true } } } }),
    pool.task.findMany({
      where: organizationId ? { organizationId } : {},
      include: { assignees: { select: { id: true } } },
    }),
  ]);

  const empMap = new Map<string, (typeof employees)[0]>();
  employees.forEach((e) => {
    const fullName = `${e.firstName} ${e.lastName}`.trim().toLowerCase();
    empMap.set(fullName, e);
    if (e.timeliveId) empMap.set(String(e.timeliveId), e);
    if (e.email) empMap.set(e.email.trim().toLowerCase(), e);
    if (e.code) empMap.set(e.code.trim().toLowerCase(), e);
  });

  const prjMap = new Map<string, (typeof projects)[0]>();
  projects.forEach((p) => {
    prjMap.set(p.name.trim().toLowerCase(), p);
    if (p.code) prjMap.set(p.code.trim().toLowerCase(), p);
    if (p.timeliveId) prjMap.set(String(p.timeliveId), p);
  });

  interface WeekSubData {
    employeeId: number;
    weekStart: Date;
    status: string;
    hours: number;
    tasks: Set<number>;
    projects: Set<number>;
    organizationId: string | null;
  }
  const weeklySubmissions = new Map<string, WeekSubData>();

  interface DailyData {
    employeeId: number;
    date: Date;
    hours: number;
  }
  const dailyAttendance = new Map<string, DailyData>();

  let currentEmpName = "";

  for (const raw of records) {
    const values = Object.values(raw).map((v) => String(v ?? "").trim());

    // Skip filter / header / metadata lines
    const allText = values.join(" ");
    if (
      allText.includes("Selected Filters") ||
      allText.includes("Start Date :") ||
      allText.includes("End Date :") ||
      allText.includes("Report Type :") ||
      allText.includes("Detail Timesheet Report") ||
      allText.includes("Page 1 of")
    ) {
      continue;
    }

    const rawEmp = raw.employeeName ?? raw.EmployeeName ?? raw["Employee Name"] ?? raw["employee name"] ?? raw["Employee"] ?? raw.employee ?? "";
    const rawDate = raw.date ?? raw.Date ?? raw["Date"] ?? raw["date"] ?? raw["Work Date"] ?? raw["work date"];
    const rawProject = raw.projectName ?? raw.ProjectName ?? raw["Project Name"] ?? raw["project name"] ?? raw.project ?? raw.Project ?? "";
    const rawTask = raw.taskName ?? raw.TaskName ?? raw["Task Name"] ?? raw["task name"] ?? raw.task ?? raw.Task ?? raw.name ?? "";
    const rawHours = raw.hours ?? raw.Hours ?? raw["Hours"] ?? raw["hours"] ?? raw.workedHours ?? raw["Worked Hours"];
    const rawDuration = String(raw.duration ?? raw.Duration ?? raw["Duration"] ?? raw["duration"] ?? "").trim();
    const rawDesc = String(raw.description ?? raw.Description ?? raw["Description"] ?? raw["description"] ?? raw.workDescription ?? raw["Work Description"] ?? "").trim();
    const rawApprovalStatus = String(raw.approvalStatus ?? raw.ApprovalStatus ?? raw["Approval Status"] ?? raw["approval status"] ?? raw.status ?? raw.Status ?? "").trim();
    const rawSubmitted = String(raw.submitted ?? raw.Submitted ?? raw["Submitted"] ?? "").trim();
    const rawApproved = String(raw.approved ?? raw.Approved ?? raw["Approved"] ?? "").trim();

    // Check if employee section header
    const empStr = String(rawEmp || "").trim();
    const prjStr = String(rawProject || "").trim().replace(/^\t+/, "").trim();
    const taskStr = String(rawTask || "").trim();

    if (empStr && (!rawDate || String(rawDate).trim() === "") && !prjStr && !taskStr) {
      if (!empStr.toLowerCase().includes("summary")) {
        currentEmpName = empStr;
      }
      continue;
    }

    // Skip subtotal / full summary rows
    if ((!prjStr && !taskStr) || empStr.toLowerCase().includes("summary") || allText.toLowerCase().includes("full summary")) {
      continue;
    }

    const effectiveEmpName = empStr || currentEmpName;
    if (!effectiveEmpName) continue;

    // Match Employee
    let matchedEmp = empMap.get(effectiveEmpName.toLowerCase());
    if (!matchedEmp) {
      matchedEmp = employees.find((e) => {
        const full = `${e.firstName} ${e.lastName}`.trim().toLowerCase();
        return full.includes(effectiveEmpName.toLowerCase()) || effectiveEmpName.toLowerCase().includes(full);
      });
    }
    if (!matchedEmp) {
      console.warn(`[importTimesheets] Employee "${effectiveEmpName}" not found. Skipping entry.`);
      continue;
    }

    // Parse Date
    const entryDate = parseDate(rawDate);
    if (!entryDate) {
      console.warn(`[importTimesheets] Invalid date "${rawDate}" for employee "${effectiveEmpName}". Skipping entry.`);
      continue;
    }

    // Parse Hours
    const hours = typeof rawHours === "number" ? rawHours : parseFloat(String(rawHours || "0").replace(/[^0-9.]/g, "") || "0");
    if (isNaN(hours)) continue;

    // Match Project
    let matchedPrj = prjMap.get(prjStr.toLowerCase());
    if (!matchedPrj) {
      matchedPrj = projects.find((p) =>
        p.name.toLowerCase().includes(prjStr.toLowerCase()) || prjStr.toLowerCase().includes(p.name.toLowerCase())
      );
    }
    if (!matchedPrj) {
      console.warn(`[importTimesheets] Project "${prjStr}" not found. Skipping entry.`);
      continue;
    }

    // Match Task
    let matchedTask = tasks.find(
      (t) => t.projectId === matchedPrj.id && t.name.trim().toLowerCase() === taskStr.toLowerCase()
    );
    if (!matchedTask) {
      matchedTask = tasks.find((t) => t.name.trim().toLowerCase() === taskStr.toLowerCase());
    }

    // If task doesn't exist, create it as master task
    if (!matchedTask) {
      matchedTask = await pool.task.create({
        data: {
          name: taskStr,
          projectId: matchedPrj.id,
          projectName: matchedPrj.name,
          startDate: entryDate,
          status: "In Progress",
          priority: "Medium",
          billingType: "billable",
          duration: rawDuration || null,
          organizationId: matchedPrj.organizationId,
          assignees: { connect: [{ id: matchedEmp.id }] },
        },
        include: { assignees: { select: { id: true } } },
      });
      tasks.push(matchedTask);
    } else {
      // Ensure employee is an assignee of the master task
      if (!matchedTask.assignees.some((a) => a.id === matchedEmp.id)) {
        await pool.task.update({
          where: { id: matchedTask.id },
          data: { assignees: { connect: [{ id: matchedEmp.id }] } },
        });
        matchedTask.assignees.push({ id: matchedEmp.id });
      }
    }

    // Ensure employee is a team member of the project
    if (!matchedPrj.teamMembers.some((m) => m.id === matchedEmp.id)) {
      await pool.project.update({
        where: { id: matchedPrj.id },
        data: { teamMembers: { connect: [{ id: matchedEmp.id }] } },
      });
      matchedPrj.teamMembers.push({ id: matchedEmp.id });
    }

    // Check if an entry for this exact task on this date already exists for this employee
    const existingEntry = await pool.task.findFirst({
      where: {
        projectId: matchedPrj.id,
        name: matchedTask.name,
        startDate: entryDate,
        assignees: { some: { id: matchedEmp.id } },
      },
    });

    let savedEntry: any;
    if (existingEntry) {
      savedEntry = await pool.task.update({
        where: { id: existingEntry.id },
        data: {
          workedHours: hours,
          workDescription: rawDesc || existingEntry.workDescription,
          duration: rawDuration || existingEntry.duration,
        },
      });
    } else {
      savedEntry = await pool.task.create({
        data: {
          projectId: matchedPrj.id,
          projectName: matchedPrj.name,
          name: matchedTask.name,
          code: matchedTask.code,
          startDate: entryDate,
          dueDate: matchedTask.dueDate,
          status: matchedTask.status,
          priority: matchedTask.priority,
          taskType: matchedTask.taskType,
          milestone: matchedTask.milestone,
          duration: rawDuration || matchedTask.duration,
          workedHours: hours,
          estimatedHours: matchedTask.estimatedHours,
          completedPercent: matchedTask.completedPercent,
          isCompleted: matchedTask.isCompleted,
          billingType: matchedTask.billingType || "billable",
          description: matchedTask.description,
          workDescription: rawDesc || null,
          organizationId: matchedPrj.organizationId,
          assignees: { connect: [{ id: matchedEmp.id }] },
        },
      });
    }

    // Accumulate weekly submission stats
    const monday = getMondayUtc(entryDate);
    const mondayStr = formatDate(monday) || monday.toISOString().split("T")[0];
    const weekKey = `${matchedEmp.id}@@@${mondayStr}`;

    const isApproved = rawApproved.toLowerCase() === "yes" || rawApprovalStatus.toLowerCase() === "approved";
    const status = isApproved ? "Approved" : "Submitted";

    if (!weeklySubmissions.has(weekKey)) {
      weeklySubmissions.set(weekKey, {
        employeeId: matchedEmp.id,
        weekStart: monday,
        status,
        hours: 0,
        tasks: new Set<number>(),
        projects: new Set<number>(),
        organizationId: matchedPrj.organizationId || matchedEmp.organizationId,
      });
    }

    const weekItem = weeklySubmissions.get(weekKey)!;
    weekItem.hours += hours;
    weekItem.tasks.add(matchedTask.id);
    weekItem.projects.add(matchedPrj.id);
    if (isApproved) weekItem.status = "Approved";

    // Accumulate daily attendance stats
    const dayStr = formatDate(entryDate) || entryDate.toISOString().split("T")[0];
    const dayKey = `${matchedEmp.id}@@@${dayStr}`;
    if (!dailyAttendance.has(dayKey)) {
      dailyAttendance.set(dayKey, {
        employeeId: matchedEmp.id,
        date: entryDate,
        hours: 0,
      });
    }
    dailyAttendance.get(dayKey)!.hours += hours;

    count++;
    totalHours += hours;
    imported.push(savedEntry);
  }

  // 1. Sync Timesheets & TimesheetSubmissionLog
  await ensureTimesheetSubmissionLogTable();
  for (const weekData of weeklySubmissions.values()) {
    const existingTs = await pool.timesheet.findFirst({
      where: {
        employeeId: weekData.employeeId,
        weekStart: weekData.weekStart,
      },
    });

    let tsId: number;
    if (existingTs) {
      const updated = await pool.timesheet.update({
        where: { id: existingTs.id },
        data: {
          status: weekData.status,
          organizationId: weekData.organizationId || existingTs.organizationId,
        },
      });
      tsId = updated.id;
    } else {
      const created = await pool.timesheet.create({
        data: {
          employeeId: weekData.employeeId,
          weekStart: weekData.weekStart,
          status: weekData.status,
          organizationId: weekData.organizationId,
        },
      });
      tsId = created.id;
    }

    const formattedWeek = formatDate(weekData.weekStart) || weekData.weekStart.toISOString().split("T")[0];
    const roundHours = Math.round(weekData.hours * 100) / 100;

    try {
      await (pool as any).query(
        `INSERT INTO "TimesheetSubmissionLog" 
         ("timesheetId", "employeeId", "submittedByUserId", "weekStart", "submittedAt", "totalHours", "taskCount", "projectCount", "status") 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          tsId,
          weekData.employeeId,
          weekData.employeeId,
          formattedWeek,
          new Date(),
          roundHours,
          weekData.tasks.size,
          weekData.projects.size,
          weekData.status,
        ]
      );
    } catch (e) {
      console.warn("[importTimesheets] Could not log submission row:", e);
    }
  }

  // 2. Sync Daily Attendance (DailyTime)
  for (const daily of dailyAttendance.values()) {
    const totalSecs = Math.round(daily.hours * 3600);
    try {
      const existingDt = await pool.dailyTime.findUnique({
        where: {
          employeeId_date: {
            employeeId: daily.employeeId,
            date: daily.date,
          },
        },
      });

      if (existingDt) {
        await pool.dailyTime.update({
          where: { id: existingDt.id },
          data: {
            totalSeconds: totalSecs,
            status: "Clocked Out",
          },
        });
      } else {
        await pool.dailyTime.create({
          data: {
            employeeId: daily.employeeId,
            date: daily.date,
            totalSeconds: totalSecs,
            status: "Clocked Out",
          },
        });
      }
    } catch (e) {
      console.warn("[importTimesheets] Could not sync DailyTime:", e);
    }
  }

  return {
    count,
    totalHours: Math.round(totalHours * 100) / 100,
    timesheetsCount: weeklySubmissions.size,
    imported,
  };
}
