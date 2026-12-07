import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

// Standard CSV line parser that handles quoted cells with commas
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
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'clients.csv');
  console.log(`Reading clients from: ${csvPath}`);

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let headerRow: string[] = [];
  let dataRows: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().startsWith('client id')) {
      headerRow = parseCSVLine(line);
      continue;
    }
    if (headerRow.length > 0 && !line.toLowerCase().includes('page 1 of')) {
      const cols = parseCSVLine(line);
      if (cols[0] && !isNaN(Number(cols[0]))) {
        dataRows.push({
          id: Number(cols[0]),
          nickname: cols[1] || null,
          name: cols[2],
          email: cols[3] || null,
          country: cols[4] || null,
          stateRegion: cols[5] || null,
          city: cols[6] || null,
          zip: cols[7] || null,
          address: cols[8] || null,
          address2: cols[9] || null,
          contactNumber: cols[10] || null,
          telephone2: cols[11] || null,
          fax: cols[12] || null,
          website: cols[13] || null,
          notes: cols[14] || null,
        });
      }
    }
  }

  console.log(`Parsed ${dataRows.length} clients.`);

  for (const client of dataRows) {
    const record = await prisma.client.upsert({
      where: { id: client.id },
      update: {
        name: client.name,
        nickname: client.nickname,
        timeliveId: client.id,
        email: client.email,
        country: client.country,
        stateRegion: client.stateRegion,
        city: client.city,
        zip: client.zip,
        address: client.address,
        address2: client.address2,
        contactNumber: client.contactNumber,
        telephone2: client.telephone2,
        fax: client.fax,
        website: client.website,
        notes: client.notes,
        status: 'Active',
      },
      create: {
        id: client.id,
        name: client.name,
        nickname: client.nickname,
        timeliveId: client.id,
        email: client.email,
        country: client.country,
        stateRegion: client.stateRegion,
        city: client.city,
        zip: client.zip,
        address: client.address,
        address2: client.address2,
        contactNumber: client.contactNumber,
        telephone2: client.telephone2,
        fax: client.fax,
        website: client.website,
        notes: client.notes,
        status: 'Active',
      },
    });
    console.log(`Synced Client [ID: ${record.id}] "${record.name}" (${record.nickname || 'N/A'})`);
  }

  const allInDb = await prisma.client.findMany({
    orderBy: { id: 'asc' },
  });

  console.log('\n--- VERIFICATION: CURRENT CLIENTS IN DATABASE ---');
  console.table(allInDb.map(c => ({
    id: c.id,
    name: c.name,
    nickname: c.nickname,
    email: c.email,
    city: c.city,
    country: c.country,
    contactNumber: c.contactNumber,
    timeliveId: c.timeliveId,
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
