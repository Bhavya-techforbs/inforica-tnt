import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import bcrypt from 'bcryptjs';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

async function resetAndSeed() {
  console.log('--- RESETTING DATABASE ---');
  await prisma.taskComment.deleteMany();
  await prisma.taskActivity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.dailyTime.deleteMany();
  await prisma.timesheet.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.trash.deleteMany();
  await prisma.teamsIntegration.deleteMany();
  await prisma.project.deleteMany();
  await prisma.client.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.department.deleteMany();
  await prisma.organization.deleteMany();
  console.log('All tables cleared.');

  console.log('--- SEEDING SUPER-ADMIN ---');
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('password123', salt);

  const superAdmin = await prisma.employee.create({
    data: {
      firstName: 'Bhavya',
      lastName: 'Doshi',
      email: 'bhavya.doshi@techforbs.com',
      password: hashedPassword,
      role: 'super_admin',
      organizationId: null,
      authProvider: 'LOCAL',
      workType: 'standard',
      billingType: 'monthly',
      emailNotifications: true,
    },
  });

  console.log('Super-Admin created:', {
    id: superAdmin.id,
    name: `${superAdmin.firstName} ${superAdmin.lastName}`,
    email: superAdmin.email,
    role: superAdmin.role,
  });

  const empCount = await prisma.employee.count();
  const orgCount = await prisma.organization.count();
  const projCount = await prisma.project.count();
  const clientCount = await prisma.client.count();
  const taskCount = await prisma.task.count();

  console.log('Final Database Counts:', {
    employees: empCount,
    organizations: orgCount,
    projects: projCount,
    clients: clientCount,
    tasks: taskCount,
  });
}

resetAndSeed()
  .catch((err) => {
    console.error('Reset error:', err);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });
