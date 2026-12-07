import pool from "./db";
import { Employee, EmployeeStatus } from "@/types";
import bcrypt from "bcryptjs";

export type { EmployeeStatus, Employee };

export async function getAdminEmployees(organizationId?: string | null): Promise<Employee[]> {
  const where: any = {
    NOT: [
      { role: { contains: "super_admin" } },
      { role: { contains: "superadmin" } },
    ],
  };
  if (organizationId) {
    where.organizationId = organizationId;
  }
  const employees = await pool.employee.findMany({ where, orderBy: { id: "asc" } });
  return employees.map((emp) => ({
    id: emp.id,
    name: `${emp.firstName} ${emp.lastName}`.trim(),
    firstName: emp.firstName,
    middleName: emp.middleName || undefined,
    lastName: emp.lastName,
    email: emp.email,
    department: emp.department || "",
    departmentId: emp.departmentId || undefined,
    location: emp.location || "",
    locationId: emp.locationId || undefined,
    timeliveId: emp.timeliveId || undefined,
    code: emp.code || "",
    status: 'Active' as const,
    role: emp.role as any,
    shift: (emp.shift as any) || "day",
    address: emp.address || "",
    city: emp.city || "",
    stateRegion: emp.stateRegion || "",
    country: emp.country || "",
    zip: emp.zip || "",
    phone: emp.phone || "",
    hireDate: emp.hireDate || "",
    terminationDate: emp.terminationDate || undefined,
    dob: emp.dob || undefined,
    workType: (emp.workType as any) || "standard",
    billingType: (emp.billingType as any) || "hourly",
    employeeRate: emp.employeeRate || "",
    employeeCurrency: emp.employeeCurrency || "USD",
    billingRateType: (emp.billingRateType as any) || "fixed",
    billingCurrency: emp.billingCurrency || "USD",
    billingStart: emp.billingStart || "",
    billingEnd: emp.billingEnd || undefined,
    setupToken: emp.setupToken || undefined,
    setupTokenExpires: emp.setupTokenExpires ? new Date(emp.setupTokenExpires).toISOString() : null,
    clientId: emp.clientId || null,
    organizationId: emp.organizationId,
  }));
}

export async function importEmployees(
  employees: any[],
  organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
  let count = 0;
  const imported: any[] = [];

  // Pre-load departments and locations for linking
  const [departments, locations] = await Promise.all([
    pool.department.findMany({ where: organizationId ? { organizationId } : {} }),
    pool.location.findMany({ where: organizationId ? { organizationId } : {} }),
  ]);

  const salt = await bcrypt.genSalt(10);
  const defaultPassword = await bcrypt.hash("password123", salt);

  for (const raw of employees) {
    // ID from various header casings
    const rawId = raw.id ?? raw.Id ?? raw["Employee Id"] ?? raw["employee id"] ?? raw["EmployeeId"] ?? raw["employee_id"];
    const id = rawId && !isNaN(Number(rawId)) ? Number(rawId) : undefined;

    // Code
    const rawCode = raw.code ?? raw.Code ?? raw["Employee Code"] ?? raw["employee code"] ?? raw["EmployeeCode"] ?? raw["employee_code"];
    const code = rawCode !== undefined && rawCode !== null ? String(rawCode).trim() || null : null;

    // Email
    const rawEmail = raw.email ?? raw.Email ?? raw["Email Address"] ?? raw["email address"] ?? raw["EmailAddress"];
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!email) continue;

    // Name parsing
    let firstName = String(raw.firstName ?? raw["First Name"] ?? raw.first_name ?? "").trim();
    let lastName = String(raw.lastName ?? raw["Last Name"] ?? raw.last_name ?? "").trim();
    const fullName = String(raw.name ?? raw.Name ?? raw["Employee Name"] ?? raw["employee name"] ?? raw["EmployeeName"] ?? "").trim();

    if (!firstName && fullName) {
      const parts = fullName.split(/\s+/);
      firstName = parts[0] || "Employee";
      lastName = parts.slice(1).join(" ") || "-";
    }
    if (!firstName) firstName = "Employee";
    if (!lastName) lastName = "-";

    // Role mapping
    const rawRole = String(raw.role ?? raw.Role ?? "").trim().toLowerCase();
    let role = "employee";
    if (rawRole.includes("admin")) {
      role = "admin";
    } else if (rawRole.includes("teamlead") || rawRole.includes("team lead")) {
      role = "team lead";
    } else if (rawRole.includes("client")) {
      role = "client";
    }

    // Department linking
    const rawDept = String(raw.department ?? raw["Department Name"] ?? raw["department name"] ?? raw.Department ?? "").trim();
    let departmentName: string | null = null;
    let departmentId: number | null = null;
    if (rawDept) {
      const match = departments.find(
        (d) => d.name.toLowerCase() === rawDept.toLowerCase() || d.id === Number(rawDept)
      );
      if (match) {
        departmentName = match.name;
        departmentId = match.id;
      } else {
        departmentName = rawDept;
      }
    }

    // Location linking
    const rawLoc = String(raw.location ?? raw["Location Name"] ?? raw["location name"] ?? raw.Location ?? "").trim();
    let locationName: string | null = null;
    let locationId: number | null = null;
    if (rawLoc) {
      const match = locations.find(
        (l) => l.name.toLowerCase() === rawLoc.toLowerCase() || l.id === Number(rawLoc)
      );
      if (match) {
        locationName = match.name;
        locationId = match.id;
      } else {
        locationName = rawLoc;
      }
    }

    const employeeData = {
      firstName,
      lastName,
      email,
      code,
      role,
      department: departmentName,
      departmentId,
      location: locationName,
      locationId,
      timeliveId: id,
      organizationId: organizationId || null,
    };

    if (id !== undefined) {
      const record = await pool.employee.upsert({
        where: { id },
        update: {
          ...employeeData,
        },
        create: {
          id,
          ...employeeData,
          password: defaultPassword,
          shift: "day",
          workType: "standard",
          billingType: "hourly",
        },
      });
      imported.push(record);
      count++;
    } else {
      const record = await pool.employee.upsert({
        where: { email },
        update: {
          ...employeeData,
        },
        create: {
          ...employeeData,
          password: defaultPassword,
          shift: "day",
          workType: "standard",
          billingType: "hourly",
        },
      });
      imported.push(record);
      count++;
    }
  }

  return { count, imported };
}
