import pool from "./db";
import { Department } from "@/types";

export async function getDepartments(organizationId?: string | null): Promise<Department[]> {
    const where: any = {};
    if (organizationId) {
        where.organizationId = organizationId;
    }

    const departments = await pool.department.findMany({
        where,
        include: {
            employees: {
                select: { id: true }
            }
        },
        orderBy: {
            name: 'asc'
        }
    });

    return departments.map(d => ({
        id: d.id,
        name: d.name,
        code: d.code ?? undefined,
        timeliveId: d.timeliveId ?? undefined,
        description: d.description ?? undefined,
        employeeCount: d.employees.length,
        organizationId: d.organizationId,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
    }));
}

export async function getDepartmentById(id: number): Promise<Department | null> {
    const d = await pool.department.findUnique({
        where: { id },
        include: {
            employees: {
                select: { id: true }
            }
        }
    });
    if (!d) return null;
    return {
        id: d.id,
        name: d.name,
        code: d.code ?? undefined,
        timeliveId: d.timeliveId ?? undefined,
        description: d.description ?? undefined,
        employeeCount: d.employees.length,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
    };
}

export async function createDepartment(data: { name: string; code?: string; timeliveId?: number; description?: string; organizationId?: string | null }): Promise<Department> {
    const d = await pool.department.create({
        data: {
            name: data.name,
            code: data.code || null,
            timeliveId: data.timeliveId || null,
            description: data.description || null,
            organizationId: data.organizationId || null,
        }
    });
    return {
        id: d.id,
        name: d.name,
        code: d.code ?? undefined,
        timeliveId: d.timeliveId ?? undefined,
        description: d.description ?? undefined,
        organizationId: d.organizationId,
        employeeCount: 0,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
    };
}

export async function updateDepartment(id: number, data: { name: string; code?: string; description?: string }): Promise<Department> {
    const updateData: any = {
        name: data.name,
        description: data.description || null
    };
    if (data.code !== undefined) {
        updateData.code = data.code || null;
    }
    const d = await pool.department.update({
        where: { id },
        data: updateData,
        include: {
            employees: {
                select: { id: true }
            }
        }
    });
    return {
        id: d.id,
        name: d.name,
        code: d.code ?? undefined,
        timeliveId: d.timeliveId ?? undefined,
        description: d.description ?? undefined,
        employeeCount: d.employees.length,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
    };
}

export async function deleteDepartment(id: number): Promise<void> {
    await pool.department.delete({
        where: { id }
    });
}

export async function getDepartmentEmployees(departmentId: number) {
    const employees = await pool.employee.findMany({
        where: { departmentId },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            code: true
        }
    });
    return employees;
}

export async function importDepartments(
    departments: any[],
    organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
    let count = 0;
    const imported: any[] = [];

    for (const raw of departments) {
        // Find ID from various possible header casings
        const rawId = raw.id ?? raw.Id ?? raw["Department Id"] ?? raw["department id"] ?? raw["DepartmentId"] ?? raw["department_id"];
        const id = rawId && !isNaN(Number(rawId)) ? Number(rawId) : undefined;

        // Find Code
        const rawCode = raw.code ?? raw.Code ?? raw["Department Code"] ?? raw["department code"] ?? raw["DepartmentCode"] ?? raw["department_code"];
        const code = rawCode !== undefined && rawCode !== null ? String(rawCode).trim() || null : null;

        // Find Name
        const rawName = raw.name ?? raw.Name ?? raw["Department Name"] ?? raw["department name"] ?? raw["DepartmentName"] ?? raw["department_name"];
        const name = String(rawName || "").trim();

        // Find Description
        const rawDesc = raw.description ?? raw.Description;
        const description = rawDesc !== undefined && rawDesc !== null ? String(rawDesc).trim() || null : null;

        if (!name) continue;

        if (id !== undefined) {
            const record = await pool.department.upsert({
                where: { id },
                update: {
                    name,
                    code: code ?? undefined,
                    timeliveId: id,
                    description: description ?? undefined,
                },
                create: {
                    id,
                    name,
                    code,
                    timeliveId: id,
                    description,
                    organizationId: organizationId || null,
                }
            });
            imported.push(record);
            count++;
        } else {
            const existing = await pool.department.findFirst({
                where: { name, organizationId: organizationId || null }
            });
            if (existing) {
                const record = await pool.department.update({
                    where: { id: existing.id },
                    data: {
                        code: code ?? existing.code,
                        description: description ?? existing.description,
                    }
                });
                imported.push(record);
            } else {
                const record = await pool.department.create({
                    data: {
                        name,
                        code,
                        description,
                        organizationId: organizationId || null,
                    }
                });
                imported.push(record);
            }
            count++;
        }
    }

    return { count, imported };
}
