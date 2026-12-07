import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

interface TimeliveDepartmentRow {
  id: number;
  code: string;
  name: string;
}

function parseDepartmentsCSV(filePath: string): TimeliveDepartmentRow[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rows: TimeliveDepartmentRow[] = [];

  for (const line of lines) {
    if (line.toLowerCase().startsWith('department id') || line.toLowerCase().startsWith('selected filters') || line.toLowerCase().startsWith('report type') || line.toLowerCase().startsWith('all departments')) {
      continue;
    }
    const parts = line.split(',').map(p => p.trim());
    if (parts.length >= 3 && parts[0] && !isNaN(Number(parts[0]))) {
      rows.push({
        id: Number(parts[0]),
        code: parts[1],
        name: parts[2]
      });
    }
  }
  return rows;
}

async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'departments.csv');
  console.log(`Reading departments from: ${csvPath}`);
  const departments = parseDepartmentsCSV(csvPath);

  console.log(`Parsed ${departments.length} departments.`);

  for (const dept of departments) {
    const record = await prisma.department.upsert({
      where: { id: dept.id },
      update: {
        name: dept.name,
        code: dept.code,
        timeliveId: dept.id
      },
      create: {
        id: dept.id,
        name: dept.name,
        code: dept.code,
        timeliveId: dept.id
      }
    });
    console.log(`Synced Department: [ID: ${record.id}] Code: "${record.code}" Name: "${record.name}"`);
  }

  const allInDb = await prisma.department.findMany({
    orderBy: { id: 'asc' }
  });

  console.log('\n--- VERIFICATION: CURRENT DEPARTMENTS IN DATABASE ---');
  console.table(allInDb.map(d => ({
    id: d.id,
    code: d.code,
    name: d.name,
    timeliveId: d.timeliveId,
    organizationId: d.organizationId
  })));
}

main()
  .catch((e) => {
    console.error('Migration failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
