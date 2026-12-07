import db from "@/lib/db";
import bcrypt from "bcryptjs";

const prisma = (db as any).default || db;

async function seed() {
  console.log("Starting Super Admin dummy data seeding...");

  // 1. Verify Super Admin exists
  const superAdmin = await prisma.employee.findUnique({
    where: { email: "bhavya.doshi@techforbs.com" }
  });

  if (!superAdmin) {
    throw new Error("Super admin account bhavya.doshi@techforbs.com not found!");
  }

  console.log("Found Super Admin:", superAdmin.id, superAdmin.email);

  // Update Super Admin profile with department/code if missing
  await prisma.employee.update({
    where: { id: superAdmin.id },
    data: {
      code: "ADM-001",
      department: "Executive Management",
      location: "San Francisco HQ",
      phone: "+1 (555) 100-2000",
      workType: "standard",
      billingType: "monthly",
      employeeRate: "150",
      shift: "day"
    }
  });

  // 2. Departments (with organizationId: null so they belong to root/superadmin context)
  const departmentsData = [
    { name: "Engineering", description: "Software Architecture, Web/Mobile Engineering & DevOps" },
    { name: "Product & Design", description: "UI/UX Experience, Product Strategy & Research" },
    { name: "Quality Assurance", description: "Manual, Automated & Performance Testing" },
    { name: "Operations", description: "Human Resources, Finance & Client Delivery" },
  ];

  const departmentMap = new Map<string, number>();

  for (const dept of departmentsData) {
    const existing = await prisma.department.findFirst({
      where: { name: dept.name, organizationId: null }
    });
    if (existing) {
      departmentMap.set(dept.name, existing.id);
    } else {
      const created = await prisma.department.create({
        data: {
          name: dept.name,
          description: dept.description,
          organizationId: null
        }
      });
      departmentMap.set(dept.name, created.id);
      console.log(`Created Department: ${created.name} (id: ${created.id})`);
    }
  }

  // 3. Team Members / Employees
  const hashedPassword = await bcrypt.hash("password123", 10);
  const employeesData = [
    {
      firstName: "Aarav",
      lastName: "Sharma",
      email: "aarav.sharma@example.com",
      role: "teamlead,employee",
      code: "EMP-001",
      department: "Engineering",
      departmentId: departmentMap.get("Engineering"),
      phone: "+1 (555) 234-5678",
      city: "San Francisco",
      country: "United States",
      hireDate: "2024-01-15",
      workType: "standard",
      billingType: "hourly",
      employeeRate: "75",
      shift: "day"
    },
    {
      firstName: "Elena",
      lastName: "Rostova",
      email: "elena.rostova@example.com",
      role: "employee",
      code: "EMP-002",
      department: "Engineering",
      departmentId: departmentMap.get("Engineering"),
      phone: "+1 (555) 345-6789",
      city: "Boston",
      country: "United States",
      hireDate: "2024-03-01",
      workType: "standard",
      billingType: "hourly",
      employeeRate: "65",
      shift: "day"
    },
    {
      firstName: "Marcus",
      lastName: "Vance",
      email: "marcus.vance@example.com",
      role: "employee",
      code: "EMP-003",
      department: "Product & Design",
      departmentId: departmentMap.get("Product & Design"),
      phone: "+1 (555) 456-7890",
      city: "Seattle",
      country: "United States",
      hireDate: "2024-05-10",
      workType: "standard",
      billingType: "hourly",
      employeeRate: "60",
      shift: "day"
    },
    {
      firstName: "Priya",
      lastName: "Patel",
      email: "priya.patel@example.com",
      role: "employee",
      code: "EMP-004",
      department: "Quality Assurance",
      departmentId: departmentMap.get("Quality Assurance"),
      phone: "+1 (555) 567-8901",
      city: "Austin",
      country: "United States",
      hireDate: "2024-06-20",
      workType: "standard",
      billingType: "hourly",
      employeeRate: "55",
      shift: "day"
    }
  ];

  const employeeMap = new Map<string, number>();
  employeeMap.set("superadmin", superAdmin.id);

  for (const emp of employeesData) {
    const existing = await prisma.employee.findUnique({
      where: { email: emp.email }
    });
    if (existing) {
      employeeMap.set(emp.email, existing.id);
    } else {
      const created = await prisma.employee.create({
        data: {
          ...emp,
          password: hashedPassword,
          organizationId: null
        }
      });
      employeeMap.set(emp.email, created.id);
      console.log(`Created Employee: ${created.firstName} ${created.lastName} (id: ${created.id})`);
    }
  }

  // 4. Clients
  const clientsData = [
    {
      name: "Apex Financial Group",
      nickname: "Apex Fin",
      email: "billing@apexfin.com",
      country: "United States",
      city: "New York",
      contactNumber: "+1 (212) 555-0199",
      defaultRate: "150",
      status: "Active",
      organizationId: null
    },
    {
      name: "Nordic HealthTech",
      nickname: "Nordic Health",
      email: "contact@nordichealth.io",
      country: "Sweden",
      city: "Stockholm",
      contactNumber: "+46 8 123 4567",
      defaultRate: "120",
      status: "Active",
      organizationId: null
    },
    {
      name: "Horizon Logistics",
      nickname: "Horizon",
      email: "accounts@horizonlog.com",
      country: "Canada",
      city: "Toronto",
      contactNumber: "+1 (416) 555-8822",
      defaultRate: "110",
      status: "Active",
      organizationId: null
    }
  ];

  const clientMap = new Map<string, number>();
  // Include existing Adeeva Nutritions
  const adeeva = await prisma.client.findFirst({ where: { name: "Adeeva Nutritions" } });
  if (adeeva) {
    clientMap.set("Adeeva Nutritions", adeeva.id);
  }

  for (const c of clientsData) {
    const existing = await prisma.client.findFirst({
      where: { name: c.name, organizationId: null }
    });
    if (existing) {
      clientMap.set(c.name, existing.id);
    } else {
      const created = await prisma.client.create({
        data: c
      });
      clientMap.set(c.name, created.id);
      console.log(`Created Client: ${created.name} (id: ${created.id})`);
    }
  }

  // 5. Projects
  const aaravId = employeeMap.get("aarav.sharma@example.com")!;
  const elenaId = employeeMap.get("elena.rostova@example.com")!;
  const marcusId = employeeMap.get("marcus.vance@example.com")!;
  const priyaId = employeeMap.get("priya.patel@example.com")!;

  const projectsData = [
    {
      name: "Core Platform Modernization",
      code: "PRJ-CPM-01",
      clientName: "Adeeva Nutritions",
      clientId: clientMap.get("Adeeva Nutritions") || (Array.from(clientMap.values())[0]),
      teamLeadId: aaravId,
      managerId: superAdmin.id,
      defaultBillingRate: "125",
      billingType: "Hourly",
      estimatedCost: "75000",
      startDate: new Date("2026-09-01"),
      endDate: new Date("2026-12-31"),
      status: "Active",
      description: "Modernizing legacy portal into Next.js App Router architecture with multi-tenant workspace isolation.",
      teamMemberIds: [aaravId, elenaId, marcusId, priyaId, superAdmin.id]
    },
    {
      name: "Patient Mobile App iOS/Android",
      code: "PRJ-NHT-02",
      clientName: "Nordic HealthTech",
      clientId: clientMap.get("Nordic HealthTech")!,
      teamLeadId: aaravId,
      managerId: superAdmin.id,
      defaultBillingRate: "115",
      billingType: "Hourly",
      estimatedCost: "90000",
      startDate: new Date("2026-10-01"),
      endDate: new Date("2027-02-28"),
      status: "Active",
      description: "Cross-platform mobile application for real-time vitals monitoring, BLE hardware sync, and telehealth consultations.",
      teamMemberIds: [elenaId, marcusId, priyaId, superAdmin.id]
    },
    {
      name: "Real-Time Fleet Telematics",
      code: "PRJ-HL-03",
      clientName: "Horizon Logistics",
      clientId: clientMap.get("Horizon Logistics")!,
      teamLeadId: aaravId,
      managerId: superAdmin.id,
      defaultBillingRate: "135",
      billingType: "Hourly",
      estimatedCost: "60000",
      startDate: new Date("2026-08-15"),
      endDate: new Date("2026-12-15"),
      status: "Active",
      description: "High-throughput IoT event ingestion and live map tracking for delivery vehicles across North America.",
      teamMemberIds: [aaravId, elenaId, priyaId]
    },
    {
      name: "Risk Analytics Dashboard",
      code: "PRJ-AFG-04",
      clientName: "Apex Financial Group",
      clientId: clientMap.get("Apex Financial Group")!,
      teamLeadId: aaravId,
      managerId: superAdmin.id,
      defaultBillingRate: "150",
      billingType: "Hourly",
      estimatedCost: "110000",
      startDate: new Date("2026-10-15"),
      endDate: new Date("2027-01-31"),
      status: "Active",
      description: "Interactive multi-currency asset risk calculation, stress-testing engine, and compliance reporting.",
      teamMemberIds: [aaravId, marcusId, superAdmin.id]
    }
  ];

  const projectMap = new Map<string, number>();

  for (const proj of projectsData) {
    const existing = await prisma.project.findFirst({
      where: { code: proj.code, organizationId: null }
    });
    if (existing) {
      projectMap.set(proj.code, existing.id);
    } else {
      const { teamMemberIds, ...data } = proj;
      const created = await prisma.project.create({
        data: {
          ...data,
          organizationId: null,
          teamMembers: {
            connect: teamMemberIds.map((id) => ({ id }))
          }
        }
      });
      projectMap.set(proj.code, created.id);
      console.log(`Created Project: ${created.name} (id: ${created.id})`);
    }
  }

  // 6. Tasks
  const tasksData = [
    {
      projectCode: "PRJ-CPM-01",
      name: "Design High-Fidelity UI System & Tokens",
      description: "Create accessible color palettes, typography scale, and components in Figma matching enterprise standards.",
      status: "Completed",
      priority: "High",
      workedHours: 22,
      billingType: "billable",
      startDate: new Date("2026-11-02"),
      dueDate: new Date("2026-11-13"),
      assigneeIds: [marcusId]
    },
    {
      projectCode: "PRJ-CPM-01",
      name: "Multi-Tenant Session & RBAC Auth Middleware",
      description: "Implement JWT verification, subdomain routing middleware, and role access guards for super admin.",
      status: "Completed",
      priority: "High",
      workedHours: 28,
      billingType: "billable",
      startDate: new Date("2026-11-02"),
      dueDate: new Date("2026-11-10"),
      assigneeIds: [aaravId, superAdmin.id]
    },
    {
      projectCode: "PRJ-CPM-01",
      name: "Weekly Timesheet Submission & Approval Workflow",
      description: "Build robust weekly timesheet review engine, rejection comment threads, and email notifications.",
      status: "In Progress",
      priority: "High",
      workedHours: 18,
      billingType: "billable",
      startDate: new Date("2026-11-09"),
      dueDate: new Date("2026-11-23"),
      assigneeIds: [elenaId]
    },
    {
      projectCode: "PRJ-NHT-02",
      name: "Patient Telehealth Video Calling SDK Integration",
      description: "Integrate WebRTC media bridge for encrypted doctor-patient video conferences with bandwidth adaptation.",
      status: "In Progress",
      priority: "High",
      workedHours: 16,
      billingType: "billable",
      startDate: new Date("2026-11-11"),
      dueDate: new Date("2026-11-25"),
      assigneeIds: [elenaId]
    },
    {
      projectCode: "PRJ-NHT-02",
      name: "Health Vitals Bluetooth Device Sync Engine",
      description: "Develop BLE background sync service for blood pressure monitors and pulse oximeters.",
      status: "To Do",
      priority: "Medium",
      workedHours: 0,
      billingType: "billable",
      startDate: new Date("2026-11-18"),
      dueDate: new Date("2026-12-05"),
      assigneeIds: [priyaId]
    },
    {
      projectCode: "PRJ-HL-03",
      name: "GPS WebSocket Stream Ingestion & Geofencing",
      description: "Kafka/WebSocket event ingestion pipeline processing 5,000 telemetry pings per second with geofence triggers.",
      status: "In Progress",
      priority: "High",
      workedHours: 20,
      billingType: "billable",
      startDate: new Date("2026-11-09"),
      dueDate: new Date("2026-11-22"),
      assigneeIds: [aaravId]
    },
    {
      projectCode: "PRJ-HL-03",
      name: "Interactive Map Component with Live Fleet Pins",
      description: "Vector map visualization using Mapbox GL with clustered delivery pins and route speed heatmaps.",
      status: "In Progress",
      priority: "Medium",
      workedHours: 14,
      billingType: "billable",
      startDate: new Date("2026-11-12"),
      dueDate: new Date("2026-11-26"),
      assigneeIds: [marcusId]
    },
    {
      projectCode: "PRJ-HL-03",
      name: "End-to-End Automated Regression Test Suite",
      description: "Write Cypress and Playwright integration tests covering delivery scheduling and driver dispatch.",
      status: "In Progress",
      priority: "High",
      workedHours: 15,
      billingType: "billable",
      startDate: new Date("2026-11-10"),
      dueDate: new Date("2026-11-24"),
      assigneeIds: [priyaId]
    },
    {
      projectCode: "PRJ-AFG-04",
      name: "Portfolio VaR Calculation & Monte Carlo Engine",
      description: "Parallelized Value-at-Risk computation with historical covariance matrices and risk factor shocks.",
      status: "In Progress",
      priority: "High",
      workedHours: 19,
      billingType: "billable",
      startDate: new Date("2026-11-09"),
      dueDate: new Date("2026-11-27"),
      assigneeIds: [aaravId]
    },
    {
      projectCode: "PRJ-AFG-04",
      name: "Custom Financial Metric Charting Widgets",
      description: "Interactive financial charting widgets for Sharpe ratio, drawdowns, and portfolio allocation.",
      status: "To Do",
      priority: "Medium",
      workedHours: 0,
      billingType: "billable",
      startDate: new Date("2026-11-17"),
      dueDate: new Date("2026-12-01"),
      assigneeIds: [marcusId, superAdmin.id]
    }
  ];

  for (const t of tasksData) {
    const projId = projectMap.get(t.projectCode)!;
    const existing = await prisma.task.findFirst({
      where: { name: t.name, projectId: projId }
    });
    if (!existing) {
      const proj = projectsData.find((p) => p.code === t.projectCode)!;
      const { assigneeIds, projectCode, ...data } = t;
      const created = await prisma.task.create({
        data: {
          ...data,
          projectId: projId,
          projectName: proj.name,
          organizationId: null,
          assignees: {
            connect: assigneeIds.map((id) => ({ id }))
          }
        }
      });
      console.log(`Created Task: ${created.name} (id: ${created.id})`);
    }
  }

  // 7. DailyTime & Timesheet records
  // Past Week: Monday Nov 9, 2026
  // Current Week: Monday Nov 16, 2026
  const weekStartPast = new Date("2026-11-09");
  const weekStartCurrent = new Date("2026-11-16");

  const allActiveEmployeeIds = [aaravId, elenaId, marcusId, priyaId, superAdmin.id];

  // Past week timesheets (Approved)
  for (const empId of allActiveEmployeeIds) {
    const existing = await prisma.timesheet.findFirst({
      where: { employeeId: empId, weekStart: weekStartPast }
    });
    if (!existing) {
      await prisma.timesheet.create({
        data: {
          employeeId: empId,
          weekStart: weekStartPast,
          status: "Approved",
          organizationId: null
        }
      });
    }

    // Daily times for past week (Mon - Fri: 8 hrs each = 28800s)
    for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
      const d = new Date(weekStartPast);
      d.setDate(d.getDate() + dayOffset);
      const existingDt = await prisma.dailyTime.findUnique({
        where: {
          employeeId_date: {
            employeeId: empId,
            date: d
          }
        }
      });
      if (!existingDt) {
        await prisma.dailyTime.create({
          data: {
            employeeId: empId,
            date: d,
            status: "Completed",
            totalSeconds: 28800 // 8 hours
          }
        });
      }
    }
  }

  // Current week timesheets (Submitted, pending Super Admin approval!)
  for (const empId of allActiveEmployeeIds) {
    const existing = await prisma.timesheet.findFirst({
      where: { employeeId: empId, weekStart: weekStartCurrent }
    });
    if (!existing) {
      await prisma.timesheet.create({
        data: {
          employeeId: empId,
          weekStart: weekStartCurrent,
          status: empId === superAdmin.id ? "Approved" : "Submitted",
          organizationId: null
        }
      });
    }

    // Daily times for current week (Mon Nov 16 to Thu Nov 19: 8 hrs each = 28800s)
    for (let dayOffset = 0; dayOffset < 4; dayOffset++) {
      const d = new Date(weekStartCurrent);
      d.setDate(d.getDate() + dayOffset);
      const existingDt = await prisma.dailyTime.findUnique({
        where: {
          employeeId_date: {
            employeeId: empId,
            date: d
          }
        }
      });
      if (!existingDt) {
        await prisma.dailyTime.create({
          data: {
            employeeId: empId,
            date: d,
            status: "Completed",
            totalSeconds: 28800 // 8 hours
          }
        });
      }
    }
  }

  // 8. Notifications for Super Admin
  const notificationsData = [
    "Aarav Sharma submitted timesheet for week of Nov 16, 2026 (32.0 hrs) pending approval.",
    "Elena Rostova submitted timesheet for week of Nov 16, 2026 (32.0 hrs) pending approval.",
    "Marcus Vance submitted timesheet for week of Nov 16, 2026 (32.0 hrs) pending approval.",
    "Priya Patel submitted timesheet for week of Nov 16, 2026 (32.0 hrs) pending approval.",
    "Milestone achieved on Core Platform Modernization: Multi-Tenant Session & RBAC Auth Middleware completed.",
    "Nordic HealthTech approved project scope for Patient Mobile App iOS/Android."
  ];

  for (const msg of notificationsData) {
    const existing = await prisma.notification.findFirst({
      where: { userId: superAdmin.id, message: msg }
    });
    if (!existing) {
      await prisma.notification.create({
        data: {
          userId: superAdmin.id,
          message: msg,
          isRead: false
        }
      });
    }
  }

  console.log("Seeding completed successfully!");
}

seed()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });
