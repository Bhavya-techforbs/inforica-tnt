import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

function parseDate(s: any): Date | null {
  if (!s) return null;
  if (s instanceof Date) return isNaN(s.getTime()) ? null : s;
  const str = String(s).trim();
  if (!str || str.includes('NaN')) return null;

  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        return new Date(Date.UTC(y, m, d));
      }
    }
  }

  const parts = str.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      return new Date(Date.UTC(y, m, d));
    }
  }

  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

function formatDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayUtc(d: Date): Date {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay();
  const diff = (day + 6) % 7;
  return new Date(date.getTime() - diff * 86400000);
}

async function migrateTimesheets() {
  console.log('🚀 Starting Timesheet migration from data/timelive/timesheets.csv...');

  const filePath = path.join(process.cwd(), 'data', 'timelive', 'timesheets.csv');
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);

  // Pre-fetch all relations
  const [employees, projects, tasks] = await Promise.all([
    prisma.employee.findMany(),
    prisma.project.findMany({ include: { teamMembers: { select: { id: true } } } }),
    prisma.task.findMany({ include: { assignees: { select: { id: true } } } }),
  ]);

  const empMap = new Map<string, (typeof employees)[0]>();
  employees.forEach((e) => {
    const full = `${e.firstName} ${e.lastName}`.trim().toLowerCase();
    empMap.set(full, e);
    if (e.timeliveId) empMap.set(String(e.timeliveId), e);
    if (e.email) empMap.set(e.email.toLowerCase(), e);
  });

  const prjMap = new Map<string, (typeof projects)[0]>();
  projects.forEach((p) => {
    prjMap.set(p.name.trim().toLowerCase(), p);
  });

  interface WeekData {
    employeeId: number;
    weekStart: Date;
    status: string;
    hours: number;
    tasks: Set<number>;
    projects: Set<number>;
    organizationId: string | null;
  }
  const weeklySubmissions = new Map<string, WeekData>();

  interface DailyData {
    employeeId: number;
    date: Date;
    hours: number;
  }
  const dailyAttendance = new Map<string, DailyData>();

  let currentEmpName = '';
  let count = 0;
  let totalHours = 0;

  for (const line of lines) {
    const parts = line.split(',');
    if (!parts.length) continue;

    const col0 = parts[0]?.trim();
    const col1 = parts[1]?.trim();

    // Check if employee section header
    if (
      col0 &&
      !col1 &&
      !col0.includes('Selected Filters') &&
      !col0.includes('Employee Name') &&
      !col0.includes('Full Summary') &&
      !col0.includes('Report') &&
      !col0.includes('Date')
    ) {
      currentEmpName = col0;
      continue;
    }

    // Check if entry row with valid date in column 1
    if (col1 && col1.includes('/')) {
      const prjName = (parts[2]?.trim() || '').replace(/^\t+/, '').trim();
      const taskName = (parts[3]?.trim() || '').trim();
      const workType = parts[4]?.trim() || 'Standard';
      const hours = parseFloat(parts[5]?.trim() || '0');
      const duration = parts[6]?.trim() || '';
      const description = parts[7]?.trim() || '';
      const approvalStatus = parts[9]?.trim() || 'Submitted';
      const approved = parts[11]?.trim() || 'No';

      const matchedEmp = empMap.get(currentEmpName.toLowerCase());
      if (!matchedEmp) {
        console.error(`Missing Employee: "${currentEmpName}"`);
        continue;
      }

      const matchedPrj = prjMap.get(prjName.toLowerCase());
      if (!matchedPrj) {
        console.error(`Missing Project: "${prjName}"`);
        continue;
      }

      // Find matching master task
      let matchedTask = tasks.find(
        (t) => t.projectId === matchedPrj.id && t.name.trim().toLowerCase() === taskName.toLowerCase()
      );
      if (!matchedTask) {
        matchedTask = tasks.find((t) => t.name.trim().toLowerCase() === taskName.toLowerCase());
      }

      const entryDate = parseDate(col1)!;

      if (!matchedTask) {
        console.warn(`Creating master task for "${taskName}" in project "${matchedPrj.name}"`);
        matchedTask = await prisma.task.create({
          data: {
            name: taskName,
            projectId: matchedPrj.id,
            projectName: matchedPrj.name,
            startDate: entryDate,
            status: 'In Progress',
            priority: 'Medium',
            billingType: 'billable',
            duration: duration || null,
            organizationId: matchedPrj.organizationId,
            assignees: { connect: [{ id: matchedEmp.id }] },
          },
          include: { assignees: { select: { id: true } } },
        });
        tasks.push(matchedTask);
      } else {
        // Ensure employee is linked as assignee
        if (!matchedTask.assignees.some((a) => a.id === matchedEmp.id)) {
          await prisma.task.update({
            where: { id: matchedTask.id },
            data: { assignees: { connect: [{ id: matchedEmp.id }] } },
          });
          matchedTask.assignees.push({ id: matchedEmp.id });
        }
      }

      // Ensure employee is linked as project team member
      if (!matchedPrj.teamMembers.some((m) => m.id === matchedEmp.id)) {
        await prisma.project.update({
          where: { id: matchedPrj.id },
          data: { teamMembers: { connect: [{ id: matchedEmp.id }] } },
        });
        matchedPrj.teamMembers.push({ id: matchedEmp.id });
      }

      // Check if entry for this date and task already exists
      const existingEntry = await prisma.task.findFirst({
        where: {
          projectId: matchedPrj.id,
          name: matchedTask.name,
          startDate: entryDate,
          assignees: { some: { id: matchedEmp.id } },
        },
      });

      if (existingEntry) {
        await prisma.task.update({
          where: { id: existingEntry.id },
          data: {
            workedHours: hours,
            workDescription: description || existingEntry.workDescription,
            duration: duration || existingEntry.duration,
          },
        });
      } else {
        await prisma.task.create({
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
            duration: duration || matchedTask.duration,
            workedHours: hours,
            estimatedHours: matchedTask.estimatedHours,
            completedPercent: matchedTask.completedPercent,
            isCompleted: matchedTask.isCompleted,
            billingType: matchedTask.billingType || 'billable',
            description: matchedTask.description,
            workDescription: description || null,
            organizationId: matchedPrj.organizationId,
            assignees: { connect: [{ id: matchedEmp.id }] },
          },
        });
      }

      // Track week submission
      const monday = getMondayUtc(entryDate);
      const weekKey = `${matchedEmp.id}@@@${formatDate(monday)}`;
      const isApproved = approved.toLowerCase() === 'yes' || approvalStatus.toLowerCase() === 'approved';
      const status = isApproved ? 'Approved' : 'Submitted';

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
      if (isApproved) weekItem.status = 'Approved';

      // Track daily attendance
      const dayKey = `${matchedEmp.id}@@@${formatDate(entryDate)}`;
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
    }
  }

  console.log(`✅ Processed ${count} time log entries. Total hours: ${totalHours.toFixed(2)}.`);

  // Sync Timesheets & Submission Logs
  console.log(`📅 Upserting ${weeklySubmissions.size} weekly timesheet periods...`);
  for (const weekData of weeklySubmissions.values()) {
    const existingTs = await prisma.timesheet.findFirst({
      where: {
        employeeId: weekData.employeeId,
        weekStart: weekData.weekStart,
      },
    });

    let tsId: number;
    if (existingTs) {
      const updated = await prisma.timesheet.update({
        where: { id: existingTs.id },
        data: {
          status: weekData.status,
          organizationId: weekData.organizationId || existingTs.organizationId,
        },
      });
      tsId = updated.id;
    } else {
      const created = await prisma.timesheet.create({
        data: {
          employeeId: weekData.employeeId,
          weekStart: weekData.weekStart,
          status: weekData.status,
          organizationId: weekData.organizationId,
        },
      });
      tsId = created.id;
    }

    const roundHours = Math.round(weekData.hours * 100) / 100;
    const formattedWeek = formatDate(weekData.weekStart);

    await (prisma as any).$executeRaw`
      INSERT INTO \`TimesheetSubmissionLog\`
      (\`timesheetId\`, \`employeeId\`, \`submittedByUserId\`, \`weekStart\`, \`submittedAt\`, \`totalHours\`, \`taskCount\`, \`projectCount\`, \`status\`, \`createdAt\`)
      VALUES (${tsId}, ${weekData.employeeId}, ${weekData.employeeId}, ${weekData.weekStart}, NOW(), ${roundHours}, ${weekData.tasks.size}, ${weekData.projects.size}, ${weekData.status}, NOW())
    `;
  }

  // Sync Daily Attendance (DailyTime)
  console.log(`⏱️ Upserting ${dailyAttendance.size} daily attendance records...`);
  for (const daily of dailyAttendance.values()) {
    const totalSecs = Math.round(daily.hours * 3600);
    const existingDt = await prisma.dailyTime.findUnique({
      where: {
        employeeId_date: {
          employeeId: daily.employeeId,
          date: daily.date,
        },
      },
    });

    if (existingDt) {
      await prisma.dailyTime.update({
        where: { id: existingDt.id },
        data: {
          totalSeconds: totalSecs,
          status: 'Clocked Out',
        },
      });
    } else {
      await prisma.dailyTime.create({
        data: {
          employeeId: daily.employeeId,
          date: daily.date,
          totalSeconds: totalSecs,
          status: 'Clocked Out',
        },
      });
    }
  }

  console.log('🎉 Migration completed successfully!');

  // Detailed breakdown verification
  const emps = await prisma.employee.findMany();
  for (const e of emps) {
    const tsList = await prisma.timesheet.findMany({ where: { employeeId: e.id } });
    const logs = await prisma.timesheetSubmissionLog.findMany({ where: { employeeId: e.id } });
    if (tsList.length > 0) {
      const totalEmpHours = logs.reduce((sum, l) => sum + (l.totalHours || 0), 0);
      console.log(`  👤 ${e.firstName} ${e.lastName} (ID: ${e.id}): ${tsList.length} timesheets, ${totalEmpHours.toFixed(2)} total hours`);
    }
  }

  await prisma.$disconnect();
}

migrateTimesheets().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
