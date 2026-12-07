import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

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

async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'tasks.csv');
  console.log(`Reading tasks from: ${csvPath}`);

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let headerRow: string[] = [];
  const rawRows: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().startsWith('project code,project name')) {
      headerRow = parseCSVLine(line);
      continue;
    }
    if (headerRow.length > 0 && !line.toLowerCase().includes('page 1 of')) {
      const cols = parseCSVLine(line);
      if (cols[1] || cols[2]) {
        rawRows.push({
          projectCode: cols[0]?.trim() || '',
          projectName: cols[1]?.trim() || '',
          taskName: cols[2]?.trim() || '',
          startDate: cols[3]?.trim() || '',
          taskStatus: cols[4]?.trim() || '',
          completedPercent: cols[5]?.trim() || '0',
          taskEstimatedHours: cols[6]?.trim() || '0',
          actualHours: cols[7]?.trim() || '0',
          taskDescription: cols[8]?.trim() || '',
          taskCode: cols[9]?.trim() || '',
          clientNick: cols[10]?.trim() || '',
          clientName: cols[11]?.trim() || '',
          milestoneDescription: cols[12]?.trim() || '',
          taskType: cols[13]?.trim() || '',
          duration: cols[14]?.trim() || '',
          priority: cols[15]?.trim() || 'Medium',
          deadline: cols[16]?.trim() || '',
          isCompleted: cols[17]?.trim() || 'No',
          isBillable: cols[22]?.trim() || 'Yes',
          billableTotalHours: cols[23]?.trim() || '0',
          nonBillableTotalHours: cols[24]?.trim() || '0',
          taskEstimatedCost: cols[25]?.trim() || '0',
          actualCost: cols[27]?.trim() || '0',
        });
      }
    }
  }

  console.log(`Found ${rawRows.length} task rows in CSV.`);

  const projects = await prisma.project.findMany();
  console.log(`Found ${projects.length} existing projects in DB.`);

  let seededCount = 0;
  for (const row of rawRows) {
    if (!row.taskName) continue;

    // Find project
    let matchedProject = projects.find(p => {
      if (row.projectCode && p.code.toLowerCase() === row.projectCode.toLowerCase()) return true;
      if (row.projectName && p.name.toLowerCase() === row.projectName.toLowerCase()) return true;
      return false;
    });

    if (!matchedProject && row.projectName) {
      matchedProject = projects.find(p =>
        p.name.toLowerCase().includes(row.projectName.toLowerCase()) || row.projectName.toLowerCase().includes(p.name.toLowerCase())
      );
    }

    if (!matchedProject) {
      console.warn(`Could not match project for task: "${row.taskName}" (Project: "${row.projectName}")`);
      continue;
    }

    // Map status
    let status = 'In Progress';
    const rawStatus = row.taskStatus.toLowerCase();
    if (rawStatus.includes('complete') || rawStatus.includes('closed') || rawStatus.includes('finished')) {
      status = 'Completed';
    } else if (rawStatus.includes('hold') || rawStatus.includes('suspend')) {
      status = 'On Hold';
    } else if (rawStatus.includes('not started') || rawStatus === 'pending') {
      status = 'Not Started';
    } else {
      status = 'In Progress';
    }

    // Map priority
    let priority = 'Medium';
    const rawPriority = row.priority.toLowerCase();
    if (rawPriority.includes('urgent') || rawPriority.includes('critical')) {
      priority = 'Critical';
    } else if (rawPriority.includes('high')) {
      priority = 'High';
    } else if (rawPriority.includes('low')) {
      priority = 'Low';
    } else {
      priority = 'Medium';
    }

    const billingType = row.isBillable.toLowerCase() === 'no' ? 'non-billable' : 'billable';
    const startDate = parseDate(row.startDate) || new Date();
    const dueDate = parseDate(row.deadline);
    const workedHours = parseFloat(String(row.actualHours).replace(/[^0-9.]/g, '')) || 0;
    const estimatedHours = parseFloat(String(row.taskEstimatedHours).replace(/[^0-9.]/g, '')) || 0;
    const completedPercent = parseFloat(String(row.completedPercent).replace(/[^0-9.]/g, '')) || 0;
    const isCompleted = row.isCompleted.toLowerCase() === 'yes' || status === 'Completed';
    const estimatedCost = parseFloat(String(row.taskEstimatedCost).replace(/[^0-9.]/g, '')) || null;
    const actualCost = parseFloat(String(row.actualCost).replace(/[^0-9.]/g, '')) || null;
    const billableHours = parseFloat(String(row.billableTotalHours).replace(/[^0-9.]/g, '')) || null;
    const nonBillableHours = parseFloat(String(row.nonBillableTotalHours).replace(/[^0-9.]/g, '')) || null;
    const duration = row.duration ? `${row.duration} Hours` : null;

    const cleanTaskData = {
      projectName: matchedProject.name,
      name: row.taskName,
      code: row.taskCode || null,
      startDate,
      dueDate,
      status,
      priority,
      workedHours,
      estimatedHours,
      description: row.taskDescription || null,
      taskType: row.taskType || null,
      milestone: row.milestoneDescription || null,
      completedPercent,
      isCompleted,
      estimatedCost,
      actualCost,
      billableHours,
      nonBillableHours,
      duration,
      billingType,
      organizationId: matchedProject.organizationId || null,
    };

    const existing = await prisma.task.findFirst({
      where: {
        projectId: matchedProject.id,
        name: row.taskName,
        startDate: startDate,
        taskType: row.taskType || null,
      }
    });

    if (existing) {
      await prisma.task.update({
        where: { id: existing.id },
        data: cleanTaskData,
      });
    } else {
      await prisma.task.create({
        data: {
          ...cleanTaskData,
          projectId: matchedProject.id,
        },
      });
    }

    seededCount++;
  }

  console.log(`Seeded/Updated ${seededCount} tasks from Timelive.`);
}

main()
  .catch((e) => {
    console.error('Error running task migration:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
