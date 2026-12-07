import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

async function verifyAll() {
  const tsCount = await prisma.timesheet.count();
  const logCount = await prisma.timesheetSubmissionLog.count();
  const dtCount = await prisma.dailyTime.count();
  const logs = await prisma.timesheetSubmissionLog.findMany();

  const totalHours = logs.reduce((sum, l) => sum + l.totalHours, 0);

  const emps = await prisma.employee.findMany();
  const empBreakdown: Record<string, { timesheets: number; hours: number }> = {};
  for (const e of emps) {
    const eLogs = logs.filter((l) => l.employeeId === e.id);
    if (eLogs.length > 0) {
      empBreakdown[`${e.firstName} ${e.lastName}`] = {
        timesheets: eLogs.length,
        hours: Math.round(eLogs.reduce((s, l) => s + l.totalHours, 0) * 100) / 100,
      };
    }
  }

  console.log('--- VERIFICATION SUMMARY ---');
  console.log({
    timesheetsCount: tsCount,
    submissionLogsCount: logCount,
    dailyTimeAttendanceCount: dtCount,
    totalLoggedHours: Math.round(totalHours * 100) / 100,
    empBreakdown,
  });

  await prisma.$disconnect();
}

verifyAll().catch(console.error);
