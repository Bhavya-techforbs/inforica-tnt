import prisma from "./db";
import { Employee, Role } from "../types";

// Re-export types for convenience
export type { Employee, Role };

export type User = {
  id: number;
  name: string;
  email: string;
  password: string;
  role: Role;
  clientId?: number | null;
  twoFactorEnabled?: boolean;
  organizationId?: string | null;
};

// Database‑level Employee; nullable fields allowed
export type DbEmployee = {
  id: number;
  code: string | null;
  email: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  password: string;
  role: Role;
  department: string | null;
  departmentId: number | null;
  location: string | null;
  shift: string | null;

  // Details
  address: string | null;
  city: string | null;
  stateRegion: string | null;
  country: string | null;
  zip: string | null;
  phone: string | null;
  hireDate: string | null;
  terminationDate: string | null;
  dob: string | null;

  // Billing
  workType: string | null;
  billingType: string | null;
  employeeRate: string | null;
  employeeCurrency: string | null;
  billingRateType: string | null;
  billingCurrency: string | null;
  billingStart: string | null;
  billingEnd: string | null;
  avatarUrl: string | null;
  emailNotifications: boolean | null;
  taskAssignmentNotifications: boolean | null;
  taskUpdateNotifications: boolean | null;
  taskStatusNotifications: boolean | null;
  taskMentionNotifications: boolean | null;
  weeklyReport: boolean | null;
  securityAlerts: boolean | null;
  twoFactorEnabled: boolean | null;
  setupToken: string | null;
  setupTokenExpires: Date | null;
  clientId: number | null;
  organizationId: string | null;
};

export async function getUsers(organizationId?: string | null): Promise<User[]> {
  const where: any = {
    NOT: [
      { role: { contains: "super_admin" } },
      { role: { contains: "superadmin" } },
    ],
  };
  if (organizationId) {
    where.organizationId = organizationId;
  }
  const employees = await prisma.employee.findMany({ where });
  return employees.map((emp) => ({
    id: emp.id,
    name: `${emp.firstName} ${emp.lastName}`,
    email: emp.email,
    password: emp.password,
    role: emp.role as Role,
    clientId: emp.clientId,
    twoFactorEnabled: !!emp.twoFactorEnabled,
    organizationId: emp.organizationId,
  }));
}

export async function getEmployees(organizationId?: string | null): Promise<DbEmployee[]> {
  const where: any = {
    NOT: [
      { role: { contains: "super_admin" } },
      { role: { contains: "superadmin" } },
    ],
  };
  if (organizationId) {
    where.organizationId = organizationId;
  }
  const employees = await prisma.employee.findMany({ where });
  return employees.map((emp) => ({
    // Map all fields explicitly to match DbEmployee type
    id: emp.id,
    code: emp.code,
    email: emp.email,
    firstName: emp.firstName,
    middleName: emp.middleName,
    lastName: emp.lastName,
    password: emp.password,
    role: emp.role as Role,
    department: emp.department,
    departmentId: emp.departmentId,
    location: emp.location,
    shift: emp.shift,

    address: emp.address,
    city: emp.city,
    stateRegion: emp.stateRegion,
    country: emp.country,
    zip: emp.zip,
    phone: emp.phone,
    hireDate: emp.hireDate,
    terminationDate: emp.terminationDate,
    dob: emp.dob,

    workType: emp.workType,
    billingType: emp.billingType,
    employeeRate: emp.employeeRate,
    employeeCurrency: emp.employeeCurrency,
    billingRateType: emp.billingRateType,
    billingCurrency: emp.billingCurrency,
    billingStart: emp.billingStart,
    billingEnd: emp.billingEnd,
    avatarUrl: emp.avatarUrl,
    emailNotifications: emp.emailNotifications,
    taskAssignmentNotifications: emp.taskAssignmentNotifications,
    taskUpdateNotifications: emp.taskUpdateNotifications,
    taskStatusNotifications: emp.taskStatusNotifications,
    taskMentionNotifications: emp.taskMentionNotifications,
    weeklyReport: emp.weeklyReport,
    securityAlerts: emp.securityAlerts,
    twoFactorEnabled: emp.twoFactorEnabled,
    setupToken: emp.setupToken,
    setupTokenExpires: emp.setupTokenExpires,
    clientId: emp.clientId,
    organizationId: emp.organizationId,
  } as DbEmployee));
}

export async function getEmployeesForApp(organizationId?: string | null): Promise<Employee[]> {
  const dbEmployees = await getEmployees(organizationId);
  return dbEmployees.map((emp) => ({
    id: emp.id,
    name: `${emp.firstName} ${emp.lastName}`,
    code: emp.code ?? "",
    email: emp.email,
    firstName: emp.firstName,
    middleName: emp.middleName,
    lastName: emp.lastName,
    password: emp.password,
    role: emp.role,
    department: emp.department,
    departmentId: emp.departmentId,
    location: emp.location,
    status: "Active", // or derive from DB if you have `status` field
    shift: normalizeShift(emp.shift),

    // Non‑nullable defaults for UI; or `null` for some fields if you want that
    address: emp.address ?? "",
    city: emp.city ?? "",
    stateRegion: emp.stateRegion ?? "",
    country: emp.country ?? "",
    zip: emp.zip ?? "",
    phone: emp.phone ?? "",
    hireDate: emp.hireDate ?? "",
    terminationDate: emp.terminationDate ?? undefined,
    dob: emp.dob ?? "",

    workType: "standard",
    billingType: "hourly",
    employeeRate: emp.employeeRate ?? "0",
    employeeCurrency: emp.employeeCurrency ?? "USD",
    billingRateType: "fixed",
    billingCurrency: emp.billingCurrency ?? "USD",
    billingStart: emp.billingStart ?? "",
    billingEnd: emp.billingEnd ?? "",
    avatarUrl: emp.avatarUrl,
    emailNotifications: emp.emailNotifications ?? true,
    taskAssignmentNotifications: emp.taskAssignmentNotifications ?? true,
    taskUpdateNotifications: emp.taskUpdateNotifications ?? true,
    taskStatusNotifications: emp.taskStatusNotifications ?? true,
    taskMentionNotifications: emp.taskMentionNotifications ?? true,
    weeklyReport: !!emp.weeklyReport,
    securityAlerts: emp.securityAlerts ?? true,
    twoFactorEnabled: !!emp.twoFactorEnabled,
    setupToken: emp.setupToken,
    setupTokenExpires: emp.setupTokenExpires ? emp.setupTokenExpires.toISOString() : null,
    clientId: emp.clientId,
    organizationId: emp.organizationId,
  }));
}

const validShifts = ["day", "evening", "night"] as const;
type ValidShift = (typeof validShifts)[number];

function normalizeShift(shift: string | null): ValidShift {
  if (shift === "day" || shift === "evening" || shift === "night") {
    return shift;
  }
  return "day"; // or handle via validation; never `null` in UI
}

export async function createEmployee(
  data: Omit<DbEmployee, "id">
): Promise<DbEmployee> {
  const employee = await prisma.employee.create({
    data: {
      ...data,
      shift: data.shift ?? "day", // ensure DB has a valid string, not `null`
      // Convert null boolean fields to undefined for Prisma
      emailNotifications: data.emailNotifications ?? undefined,
      taskAssignmentNotifications: data.taskAssignmentNotifications ?? undefined,
      taskUpdateNotifications: data.taskUpdateNotifications ?? undefined,
      taskStatusNotifications: data.taskStatusNotifications ?? undefined,
      taskMentionNotifications: data.taskMentionNotifications ?? undefined,
      weeklyReport: data.weeklyReport ?? undefined,
      securityAlerts: data.securityAlerts ?? undefined,
      twoFactorEnabled: data.twoFactorEnabled ?? undefined,
    },
  });
  return employee as DbEmployee;
}

export async function updateEmployeeProfile(
  id: number,
  data: Partial<DbEmployee>
): Promise<DbEmployee> {
  const employee = await prisma.employee.update({
    where: { id },
    data: data as any,
  });
  return employee as DbEmployee;
}

export async function deleteEmployee(id: number): Promise<void> {
  await prisma.employee.delete({
    where: { id },
  });
}
