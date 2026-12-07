import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

interface TimeliveLocationRow {
  id: number;
  name: string;
}

function parseLocationsCSV(filePath: string): TimeliveLocationRow[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rows: TimeliveLocationRow[] = [];

  for (const line of lines) {
    if (line.toLowerCase().startsWith('location id') || line.toLowerCase().startsWith('selected filters') || line.toLowerCase().startsWith('report type') || line.toLowerCase().startsWith('all locations')) {
      continue;
    }
    const parts = line.split(',').map(p => p.trim());
    if (parts.length >= 2 && parts[0] && !isNaN(Number(parts[0]))) {
      rows.push({
        id: Number(parts[0]),
        name: parts[1]
      });
    }
  }
  return rows;
}

async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'locations.csv');
  console.log(`Reading locations from: ${csvPath}`);
  const locations = parseLocationsCSV(csvPath);

  console.log(`Parsed ${locations.length} locations.`);

  for (const loc of locations) {
    const record = await prisma.location.upsert({
      where: { id: loc.id },
      update: {
        name: loc.name,
        timeliveId: loc.id
      },
      create: {
        id: loc.id,
        name: loc.name,
        timeliveId: loc.id
      }
    });
    console.log(`Synced Location: [ID: ${record.id}] Name: "${record.name}"`);
  }

  const allInDb = await prisma.location.findMany({
    orderBy: { id: 'asc' }
  });

  console.log('\n--- VERIFICATION: CURRENT LOCATIONS IN DATABASE ---');
  console.table(allInDb.map(l => ({
    id: l.id,
    name: l.name,
    timeliveId: l.timeliveId,
    organizationId: l.organizationId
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
