import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import bcrypt from 'bcryptjs';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Starting seeding...');

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('password123', salt);

  // 1. Create Departments
  console.log('Seeding departments...');
  const getOrCreateDepartment = async (name: string, description: string) => {
    const existing = await prisma.department.findFirst({ where: { name, organizationId: null } });
    if (existing) return existing;
    return await prisma.department.create({
      data: { name, description, organizationId: null },
    });
  };

  const engineering = await getOrCreateDepartment(
    'Engineering',
    'Software Engineering and Product Development'
  );

  const management = await getOrCreateDepartment(
    'Management',
    'Administration, Operations and Leadership'
  );

  const design = await getOrCreateDepartment(
    'Design',
    'Product Design and UI/UX'
  );

  const qa = await getOrCreateDepartment(
    'Quality Assurance',
    'QA, Automation and Security Testing'
  );

  // 2. Create Employees
  console.log('Seeding employees...');
  const admin = await prisma.employee.upsert({
    where: { email: 'admin@timey.com' },
    update: {},
    create: {
      firstName: 'John',
      lastName: 'Manager',
      email: 'admin@timey.com',
      password: hashedPassword,
      role: 'admin',
      code: 'ADM-001',
      department: 'Management',
      departmentId: management.id,
      location: 'Office',
      shift: 'day',
      hireDate: '2023-01-01',
      workType: 'standard',
      billingType: 'monthly',
      employeeRate: '5000',
    },
  });

  const lead = await prisma.employee.upsert({
    where: { email: 'sarah@timey.com' },
    update: {},
    create: {
      firstName: 'Sarah',
      lastName: 'Lead',
      email: 'sarah@timey.com',
      password: hashedPassword,
      role: 'teamLead',
      code: 'TL-001',
      department: 'Engineering',
      departmentId: engineering.id,
      location: 'Remote',
      shift: 'day',
      hireDate: '2023-02-15',
      workType: 'standard',
      billingType: 'hourly',
      employeeRate: '60',
    },
  });

  const coordinator = await prisma.employee.upsert({
    where: { email: 'alex.coord@timey.com' },
    update: {},
    create: {
      firstName: 'Alex',
      lastName: 'Rivera',
      email: 'alex.coord@timey.com',
      password: hashedPassword,
      role: 'coordinator',
      code: 'CRD-001',
      department: 'Management',
      departmentId: management.id,
      location: 'Office',
      shift: 'day',
      hireDate: '2023-03-01',
      workType: 'standard',
      billingType: 'monthly',
      employeeRate: '4000',
    },
  });

  const devMike = await prisma.employee.upsert({
    where: { email: 'mike@timey.com' },
    update: {},
    create: {
      firstName: 'Mike',
      lastName: 'Dev',
      email: 'mike@timey.com',
      password: hashedPassword,
      role: 'employee',
      code: 'EMP-001',
      department: 'Engineering',
      departmentId: engineering.id,
      location: 'Remote',
      shift: 'day',
      hireDate: '2023-03-20',
      workType: 'standard',
      billingType: 'hourly',
      employeeRate: '45',
    },
  });

  const designerEmma = await prisma.employee.upsert({
    where: { email: 'emma@timey.com' },
    update: {},
    create: {
      firstName: 'Emma',
      lastName: 'Watson',
      email: 'emma@timey.com',
      password: hashedPassword,
      role: 'employee',
      code: 'EMP-002',
      department: 'Design',
      departmentId: design.id,
      location: 'Remote',
      shift: 'day',
      hireDate: '2023-04-10',
      workType: 'standard',
      billingType: 'hourly',
      employeeRate: '50',
    },
  });

  const devLiam = await prisma.employee.upsert({
    where: { email: 'liam@timey.com' },
    update: {},
    create: {
      firstName: 'Liam',
      lastName: 'Smith',
      email: 'liam@timey.com',
      password: hashedPassword,
      role: 'employee',
      code: 'EMP-003',
      department: 'Engineering',
      departmentId: engineering.id,
      location: 'Office',
      shift: 'day',
      hireDate: '2023-05-15',
      workType: 'standard',
      billingType: 'hourly',
      employeeRate: '40',
    },
  });

  const qaSophia = await prisma.employee.upsert({
    where: { email: 'sophia@timey.com' },
    update: {},
    create: {
      firstName: 'Sophia',
      lastName: 'Chen',
      email: 'sophia@timey.com',
      password: hashedPassword,
      role: 'employee',
      code: 'EMP-004',
      department: 'Quality Assurance',
      departmentId: qa.id,
      location: 'Office',
      shift: 'day',
      hireDate: '2023-06-01',
      workType: 'standard',
      billingType: 'hourly',
      employeeRate: '42',
    },
  });

  // 3. Create Clients
  console.log('Seeding clients...');
  const client1 = await prisma.client.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Global Tech',
      nickname: 'GTech',
      email: 'contact@gtech.com',
      country: 'USA',
      status: 'Active',
    },
  });

  const client2 = await prisma.client.upsert({
    where: { id: 2 },
    update: {},
    create: {
      name: 'Innovative Solutions',
      nickname: 'ISol',
      email: 'info@innovativesol.com',
      country: 'Canada',
      status: 'Active',
    },
  });

  const client3 = await prisma.client.upsert({
    where: { id: 3 },
    update: {},
    create: {
      name: 'Acme Corporation',
      nickname: 'Acme',
      email: 'support@acmecorp.com',
      country: 'UK',
      status: 'Active',
    },
  });

  // 4. Create Projects
  console.log('Seeding projects...');
  let projectCloud = await prisma.project.findFirst({ where: { code: 'PRJ-CLOUD', organizationId: null } });
  if (!projectCloud) {
    projectCloud = await prisma.project.create({
      data: {
        name: 'Cloud Migration',
        code: 'PRJ-CLOUD',
        organizationId: null,
        clientId: client1.id,
        clientName: client1.name,
        teamLeadId: lead.id,
        managerId: admin.id,
        coordinatorId: coordinator.id,
        status: 'Active',
        startDate: new Date('2024-01-01'),
        billingType: 'hourly',
        defaultBillingRate: '120',
        teamMembers: {
          connect: [{ id: lead.id }, { id: devMike.id }, { id: devLiam.id }],
        },
      },
    });
  }

  let projectMobile = await prisma.project.findFirst({ where: { code: 'PRJ-MOB', organizationId: null } });
  if (!projectMobile) {
    projectMobile = await prisma.project.create({
      data: {
        name: 'Mobile App Redesign',
        code: 'PRJ-MOB',
        organizationId: null,
        clientId: client2.id,
        clientName: client2.name,
        teamLeadId: lead.id,
        managerId: admin.id,
        coordinatorId: coordinator.id,
        status: 'Active',
        startDate: new Date('2024-02-15'),
        billingType: 'hourly',
        defaultBillingRate: '110',
        teamMembers: {
          connect: [{ id: lead.id }, { id: designerEmma.id }, { id: devMike.id }, { id: qaSophia.id }],
        },
      },
    });
  }

  // 5. Create Tasks
  console.log('Seeding tasks...');
  const tasksToSeed = [
    {
      projectId: projectCloud.id,
      projectName: projectCloud.name,
      name: 'Architecture Design',
      workedHours: 40,
      estimatedHours: 40,
      startDate: new Date('2024-01-15'),
      status: 'Completed',
      priority: 'High',
      billingType: 'billable',
      assignees: [lead.id, devMike.id],
    },
    {
      projectId: projectCloud.id,
      projectName: projectCloud.name,
      name: 'Database Migration Scripts',
      workedHours: 18,
      estimatedHours: 25,
      startDate: new Date('2024-02-01'),
      status: 'In Progress',
      priority: 'High',
      billingType: 'billable',
      assignees: [devMike.id, devLiam.id],
    },
    {
      projectId: projectCloud.id,
      projectName: projectCloud.name,
      name: 'Legacy Server Deprecation',
      workedHours: 5,
      estimatedHours: 15,
      startDate: new Date('2024-02-10'),
      status: 'On Hold',
      priority: 'Medium',
      billingType: 'billable',
      assignees: [devLiam.id],
    },
    {
      projectId: projectMobile.id,
      projectName: projectMobile.name,
      name: 'Figma Wireframing & UI Kit',
      workedHours: 35,
      estimatedHours: 35,
      startDate: new Date('2024-02-16'),
      status: 'Completed',
      priority: 'Urgent',
      billingType: 'billable',
      assignees: [designerEmma.id],
    },
    {
      projectId: projectMobile.id,
      projectName: projectMobile.name,
      name: 'Dashboard UI Development',
      workedHours: 12,
      estimatedHours: 30,
      startDate: new Date('2024-03-01'),
      status: 'In Progress',
      priority: 'High',
      billingType: 'billable',
      assignees: [designerEmma.id, devMike.id],
    },
    {
      projectId: projectMobile.id,
      projectName: projectMobile.name,
      name: 'API Contract Integration Tests',
      workedHours: 8,
      estimatedHours: 20,
      startDate: new Date('2024-03-05'),
      status: 'In Progress',
      priority: 'Medium',
      billingType: 'billable',
      assignees: [qaSophia.id],
    },
    {
      projectId: projectMobile.id,
      projectName: projectMobile.name,
      name: 'Accessibility Audit',
      workedHours: 0,
      estimatedHours: 16,
      startDate: new Date('2024-03-10'),
      status: 'Not Started',
      priority: 'Low',
      billingType: 'billable',
      assignees: [qaSophia.id, designerEmma.id],
    },
  ];

  for (const t of tasksToSeed) {
    const existing = await prisma.task.findFirst({
      where: { projectId: t.projectId, name: t.name },
    });
    if (!existing) {
      await prisma.task.create({
        data: {
          projectId: t.projectId,
          projectName: t.projectName,
          name: t.name,
          workedHours: t.workedHours,
          estimatedHours: t.estimatedHours,
          startDate: t.startDate,
          status: t.status,
          priority: t.priority,
          billingType: t.billingType,
          assignees: {
            connect: t.assignees.map((id) => ({ id })),
          },
        },
      });
    }
  }

  // 6. Create Daily Attendance / Time Records (DailyTime)
  console.log('Seeding attendance & daily time...');
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const employeesForAttendance = [devMike, designerEmma, devLiam, qaSophia];
  for (const emp of employeesForAttendance) {
    await prisma.dailyTime.upsert({
      where: {
        employeeId_date: {
          employeeId: emp.id,
          date: today,
        },
      },
      update: {},
      create: {
        employeeId: emp.id,
        date: today,
        status: 'Working',
        totalSeconds: 28800, // 8 hours
        lastClockInTime: new Date(),
      },
    });
  }

  // 7. Create Timesheets
  console.log('Seeding timesheets...');
  const mondayThisWeek = new Date(today);
  const day = mondayThisWeek.getUTCDay();
  const diff = mondayThisWeek.getUTCDate() - day + (day === 0 ? -6 : 1);
  mondayThisWeek.setUTCDate(diff);

  for (const emp of [devMike, designerEmma]) {
    const existingTs = await prisma.timesheet.findFirst({
      where: { employeeId: emp.id, weekStart: mondayThisWeek },
    });
    if (!existingTs) {
      await prisma.timesheet.create({
        data: {
          employeeId: emp.id,
          weekStart: mondayThisWeek,
          status: 'Submitted',
        },
      });
    }
  }

  console.log('Seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
