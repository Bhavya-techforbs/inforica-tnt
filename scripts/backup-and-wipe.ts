import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mariadb from 'mariadb';

const rawUrl = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const parsed = new URL(rawUrl);

const dbConfig = {
  host: parsed.hostname === 'localhost' ? '127.0.0.1' : parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: decodeURIComponent(parsed.pathname.substring(1)),
};

const tables = [
  'TaskActivity',
  'TaskComment',
  'TeamsIntegration',
  'Notification',
  'Trash',
  'DailyTime',
  'TimesheetSubmissionLog',
  'Timesheet',
  '_AssigneeTasks',
  '_TeamMembers',
  'Task',
  'Project',
  'Employee',
  'Client',
  'Department',
  'Organization'
];

async function main() {
  const conn = await mariadb.createConnection(dbConfig);
  console.log('Connected directly to MariaDB/MySQL.');

  const backupFilePath = path.join(process.cwd(), 'backups', 'data_backup_20261123.json');
  if (!fs.existsSync(backupFilePath) || fs.statSync(backupFilePath).size === 0) {
    console.log('--- EXPORTING BACKUP FIRST ---');
    const backupData: Record<string, any[]> = {};
    for (const table of tables) {
      const rows = await conn.query(`SELECT * FROM \`${table}\``);
      backupData[table] = rows;
      console.log(`Backed up ${table}: ${rows.length} rows`);
    }
    fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf-8');
    console.log(`Backup saved: ${backupFilePath}`);
  } else {
    console.log(`Existing backup verified: ${backupFilePath} (${fs.statSync(backupFilePath).size} bytes)`);
  }

  console.log('\n--- WIPING ALL TABLES ---');
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');

  for (const table of tables) {
    await conn.query(`DELETE FROM \`${table}\``);
    console.log(`Cleared table: ${table}`);
  }

  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  console.log('\n--- VERIFYING TABLE ROW COUNTS ---');
  let totalRemaining = 0;
  for (const table of tables) {
    const result = await conn.query(`SELECT COUNT(*) as cnt FROM \`${table}\``);
    const count = Number(result[0].cnt);
    totalRemaining += count;
    console.log(`${table}: ${count} rows`);
  }

  await conn.end();

  if (totalRemaining === 0) {
    console.log('\nSUCCESS: All data successfully removed from all tables!');
  } else {
    throw new Error(`Failed to clear all tables, ${totalRemaining} rows remaining.`);
  }
}

main().catch((err) => {
  console.error('Operation failed:', err);
  process.exit(1);
});
