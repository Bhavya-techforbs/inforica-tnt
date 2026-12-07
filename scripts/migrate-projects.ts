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

async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'timelive', 'projects.csv');
  console.log(`Reading projects from: ${csvPath}`);

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let headerRow: string[] = [];
  const dataRows: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().startsWith('project id')) {
      headerRow = parseCSVLine(line);
      continue;
    }
    if (headerRow.length > 0 && !line.toLowerCase().includes('page 1 of')) {
      const cols = parseCSVLine(line);
      if (cols[0] && !isNaN(Number(cols[0]))) {
        dataRows.push({
          id: Number(cols[0]),
          code: cols[1]?.trim() || null,
          name: cols[2]?.trim(),
          description: cols[3]?.trim() || null,
          clientNick: cols[4]?.trim() || null,
          clientName: cols[5]?.trim() || null,
          projectType: cols[6]?.trim() || null,
          status: cols[7]?.trim() || 'Started',
          estimatedDuration: cols[8]?.trim() ? parseFloat(cols[8].trim()) : null,
          isDisabled: cols[9]?.trim().toLowerCase() === 'yes',
        });
      }
    }
  }

  console.log(`Found ${dataRows.length} project rows to migrate.`);

  // Pre-fetch all clients to link clientId
  const clients = await prisma.client.findMany();
  console.log(`Found ${clients.length} existing clients in DB.`);

  let seededCount = 0;
  for (const row of dataRows) {
    // Resolve client
    let matchedClient = clients.find(c => {
      if (row.clientName && c.name.toLowerCase() === row.clientName.toLowerCase()) return true;
      if (row.clientNick && c.nickname && c.nickname.toLowerCase() === row.clientNick.toLowerCase()) return true;
      return false;
    });

    if (!matchedClient) {
      matchedClient = clients.find(c =>
        row.clientName && (c.name.toLowerCase().includes(row.clientName.toLowerCase()) || row.clientName.toLowerCase().includes(c.name.toLowerCase()))
      ) || clients[0];
    }

    if (!matchedClient) {
      console.warn(`Could not match client for project: ${row.name}`);
      continue;
    }

    // Map status
    let status = 'Active';
    const rawStatus = row.status.toLowerCase();
    if (rawStatus.includes('complete') || rawStatus.includes('finished')) {
      status = 'Completed';
    } else if (rawStatus.includes('hold') || rawStatus.includes('suspend')) {
      status = 'On Hold';
    } else {
      status = 'Active';
    }

    const code = row.code || `PRJ-${row.id}`;
    const duration = row.estimatedDuration ? `${row.estimatedDuration} Hours` : null;

    const projectData = {
      name: row.name,
      code,
      timeliveId: row.id,
      clientId: matchedClient.id,
      clientName: matchedClient.name,
      description: row.description,
      projectType: row.projectType,
      status,
      estimatedDuration: row.estimatedDuration,
      duration,
      isDisabled: row.isDisabled,
    };

    await prisma.project.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        ...projectData,
      },
      update: projectData,
    });

    console.log(`Upserted Project [${row.id}] "${row.name}" -> Client: "${matchedClient.name}" (${matchedClient.id})`);
    seededCount++;
  }

  console.log(`Seeded ${seededCount} projects from Timelive.`);
}

main()
  .catch((e) => {
    console.error('Error running project migration:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
