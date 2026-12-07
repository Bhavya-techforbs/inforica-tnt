import pool from "./db";
import { Location } from "@/types";

export async function getLocations(organizationId?: string | null): Promise<Location[]> {
    const where: any = {};
    if (organizationId) {
        where.organizationId = organizationId;
    }

    const locations = await pool.location.findMany({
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

    return locations.map(l => ({
        id: l.id,
        name: l.name,
        timeliveId: l.timeliveId ?? undefined,
        employeeCount: l.employees.length,
        organizationId: l.organizationId,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString()
    }));
}

export async function getLocationById(id: number): Promise<Location | null> {
    const l = await pool.location.findUnique({
        where: { id },
        include: {
            employees: {
                select: { id: true }
            }
        }
    });
    if (!l) return null;
    return {
        id: l.id,
        name: l.name,
        timeliveId: l.timeliveId ?? undefined,
        employeeCount: l.employees.length,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString()
    };
}

export async function createLocation(data: { name: string; timeliveId?: number; organizationId?: string | null }): Promise<Location> {
    const l = await pool.location.create({
        data: {
            name: data.name,
            timeliveId: data.timeliveId || null,
            organizationId: data.organizationId || null,
        }
    });

    return {
        id: l.id,
        name: l.name,
        timeliveId: l.timeliveId ?? undefined,
        organizationId: l.organizationId,
        employeeCount: 0,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString()
    };
}

export async function updateLocation(id: number, data: { name: string }): Promise<Location> {
    const l = await pool.location.update({
        where: { id },
        data: {
            name: data.name,
        },
        include: {
            employees: {
                select: { id: true }
            }
        }
    });

    return {
        id: l.id,
        name: l.name,
        timeliveId: l.timeliveId ?? undefined,
        employeeCount: l.employees.length,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString()
    };
}

export async function deleteLocation(id: number): Promise<void> {
    await pool.location.delete({
        where: { id }
    });
}

export async function importLocations(
    locations: any[],
    organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
    let count = 0;
    const imported: any[] = [];

    for (const raw of locations) {
        // Find ID from possible headers
        const rawId = raw.id ?? raw.Id ?? raw["Location Id"] ?? raw["location id"] ?? raw["LocationId"] ?? raw["location_id"];
        const id = rawId && !isNaN(Number(rawId)) ? Number(rawId) : undefined;

        // Find Name
        const rawName = raw.name ?? raw.Name ?? raw["Location Name"] ?? raw["location name"] ?? raw["LocationName"] ?? raw["location_name"];
        const name = String(rawName || "").trim();

        if (!name) continue;

        if (id !== undefined) {
            const record = await pool.location.upsert({
                where: { id },
                update: {
                    name,
                    timeliveId: id,
                },
                create: {
                    id,
                    name,
                    timeliveId: id,
                    organizationId: organizationId || null,
                }
            });
            imported.push(record);
            count++;
        } else {
            const existing = await pool.location.findFirst({
                where: { name, organizationId: organizationId || null }
            });
            if (existing) {
                imported.push(existing);
            } else {
                const record = await pool.location.create({
                    data: {
                        name,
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
