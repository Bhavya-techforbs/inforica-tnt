import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import bcrypt from 'bcryptjs';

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

async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'employees.csv');
  console.log(`Reading employees from: ${csvPath}`);

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let headerRow: string[] = [];
  const dataRows: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().startsWith('employee id')) {
      headerRow = parseCSVLine(line);
      continue;
    }
    if (headerRow.length > 0 && !line.toLowerCase().includes('page 1 of')) {
      const cols = parseCSVLine(line);
      if (cols[0] && !isNaN(Number(cols[0]))) {
        dataRows.push({
          id: Number(cols[0]),
          code: cols[1] || null,
          name: cols[2],
          email: cols[3],
          role: cols[4],
          department: cols[5],
          location: cols[6],
        });
      }
    }
  }

  console.log(`Parsed ${dataRows.length} employees.`);

  const [departments, locations] = await Promise.all([
    prisma.department.findMany(),
    prisma.location.findMany(),
  ]);

  const salt = await bcrypt.genSalt(10);
  const defaultPassword = await bcrypt.hash('password123', salt);

  for (const emp of dataRows) {
    const nameParts = emp.name.trim().split(/\s+/);
    const firstName = nameParts[0] || 'Employee';
    const lastName = nameParts.slice(1).join(' ') || '-';

    const rawRole = (emp.role || '').toLowerCase();
    let role = 'employee';
    if (rawRole.includes('admin')) {
      role = 'admin';
    } else if (rawRole.includes('teamlead') || rawRole.includes('team lead')) {
      role = 'team lead';
    }

    const deptMatch = departments.find(
      d => d.name.toLowerCase() === (emp.department || '').toLowerCase()
    );
    const locMatch = locations.find(
      l => l.name.toLowerCase() === (emp.location || '').toLowerCase()
    );

    const record = await prisma.employee.upsert({
      where: { id: emp.id },
      update: {
        firstName,
        lastName,
        email: emp.email.toLowerCase(),
        role,
        code: emp.code,
        department: deptMatch?.name || emp.department || null,
        departmentId: deptMatch?.id || null,
        location: locMatch?.name || emp.location || null,
        locationId: locMatch?.id || null,
        timeliveId: emp.id,
      },
      create: {
        id: emp.id,
        firstName,
        lastName,
        email: emp.email.toLowerCase(),
        password: defaultPassword,
        role,
        code: emp.code,
        department: deptMatch?.name || emp.department || null,
        departmentId: deptMatch?.id || null,
        location: locMatch?.name || emp.location || null,
        locationId: locMatch?.id || null,
        timeliveId: emp.id,
        shift: 'day',
        workType: 'standard',
        billingType: 'hourly',
      },
    });

    console.log(
      `Synced Employee [ID: ${record.id}] "${record.firstName} ${record.lastName}" <${record.email}> Role: ${record.role} (Dept ID: ${record.departmentId}, Loc ID: ${record.locationId})`
    );
  }

  const allInDb = await prisma.employee.findMany({
    orderBy: { id: 'asc' },
  });

  console.log('\n--- VERIFICATION: CURRENT EMPLOYEES IN DATABASE ---');
  console.table(
    allInDb.map(e => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      email: e.email,
      role: e.role,
      department: e.department,
      deptId: e.departmentId,
      location: e.location,
      locId: e.locationId,
      timeliveId: e.timeliveId,
    }))
  );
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
