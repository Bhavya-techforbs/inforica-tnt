import prisma from "./db";

export type ProjectStatus = "Active" | "On Hold" | "Completed";

export type Project = {
  id: number;
  name: string;
  code: string;
  timeliveId?: number | null;
  clientId: number;
  clientName: string;
  teamLeadId: number | null;
  managerId: number | null;
  coordinatorId?: number | null;
  teamMemberIds?: number[]; // employee ids
  defaultBillingRate?: string | null;
  billingType?: string | null;
  projectType?: string | null;
  estimatedDuration?: number | null;
  isDisabled?: boolean;
  fixedCost?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  invoiceFileName?: string | null;
  description?: string | null;
  duration?: string | null;
  estimatedCost?: string | null;
  budget?: string | null;
  totalHours?: number;
  status: ProjectStatus;
  organizationId?: string | null;
};

function parseDate(s: any): Date | null {
  if (!s) return null;
  if (s instanceof Date) {
    if (isNaN(s.getTime())) return null;
    return s;
  }
  // Handle Excel serial date numbers (e.g. 46183 for 2026-06-10)
  if (typeof s === "number" || (typeof s === "string" && /^\d+(\.\d+)?$/.test(String(s).trim()))) {
    const num = Number(s);
    if (num > 20000 && num < 80000) {
      const ms = Math.round((num - 25569) * 86400 * 1000);
      return new Date(ms);
    }
  }

  if (typeof s !== "string") {
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    return d;
  }
  if (s.includes("NaN")) return null;
  if (s.includes("/")) {
    const parts = s.split("/");
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        return new Date(Date.UTC(y, m, d));
      }
    }
  }
  const parts = s.split("-");
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return new Date(Date.UTC(y, m, d));
  }
  const date = new Date(s);
  if (isNaN(date.getTime())) return null;
  return date;
}

function formatDate(d: any): string | null {
  if (!d) return null;
  if (d instanceof Date) {
    if (isNaN(d.getTime())) return null;
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    const formatted = `${year}-${month}-${day}`;
    if (formatted.includes("NaN")) return null;
    return formatted;
  }
  if (typeof d === "string") {
    const s = d.split("T")[0];
    if (s.includes("NaN")) return null;
    return s;
  }
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return null;
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const formatted = `${year}-${month}-${day}`;
    if (formatted.includes("NaN")) return null;
    return formatted;
  } catch {
    return null;
  }
}

export async function getProjects(organizationId?: string | null): Promise<Project[]> {
  const whereClause: any = {};
  if (organizationId) {
    whereClause.organizationId = organizationId;
  }

  const projects = await prisma.project.findMany({
    where: whereClause,
    include: {
      teamMembers: {
        select: { id: true }
      }
    }
  });

  return projects.map(p => ({
    ...p,
    status: p.status as ProjectStatus,
    teamMemberIds: p.teamMembers.map(m => m.id),
    coordinatorId: p.coordinatorId,
    defaultBillingRate: p.defaultBillingRate,
    fixedCost: p.fixedCost,
    startDate: formatDate(p.startDate),
    endDate: formatDate(p.endDate),
    invoiceFileName: p.invoiceFileName,
    description: p.description,
    duration: p.duration,
    estimatedCost: p.estimatedCost,
    budget: p.estimatedCost,
    totalHours: 0,
    organizationId: p.organizationId,
  })) as Project[];
}

export async function createProject(data: Omit<Project, "id">): Promise<Project> {
  const { teamMemberIds, startDate, endDate, organizationId, ...rest } = data;

  const project = await prisma.project.create({
    data: {
      ...rest,
      organizationId: organizationId || undefined,
      startDate: startDate ? parseDate(startDate) : undefined,
      endDate: endDate ? parseDate(endDate) : undefined,
      teamMembers: teamMemberIds ? {
        connect: teamMemberIds.map(id => ({ id }))
      } : undefined
    },
    include: {
      teamMembers: {
        select: { id: true }
      }
    }
  });

  return {
    ...project,
    status: project.status as ProjectStatus,
    teamMemberIds: project.teamMembers.map(m => m.id),
    coordinatorId: project.coordinatorId,
    startDate: formatDate(project.startDate),
    endDate: formatDate(project.endDate),
    totalHours: 0,
  } as Project;
}

export async function updateProject(id: number, data: Partial<Project>): Promise<Project> {
  const { teamMemberIds, startDate, endDate, ...rest } = data;

  const project = await prisma.project.update({
    where: { id },
    data: {
      ...rest,
      startDate: startDate === null || startDate === "" ? null : (startDate ? parseDate(startDate) : undefined),
      endDate: endDate === null || endDate === "" ? null : (endDate ? parseDate(endDate) : undefined),
      teamMembers: teamMemberIds ? {
        set: teamMemberIds.map(id => ({ id }))
      } : undefined
    },
    include: {
      teamMembers: {
        select: { id: true }
      }
    }
  });

  return {
    ...project,
    status: project.status as ProjectStatus,
    teamMemberIds: project.teamMembers.map(m => m.id),
    coordinatorId: project.coordinatorId,
    startDate: formatDate(project.startDate),
    endDate: formatDate(project.endDate),
    totalHours: 0,
  } as Project;
}

export async function deleteProject(id: number): Promise<void> {
  await prisma.project.delete({
    where: { id }
  });
}

export async function generateProjectCode(): Promise<string> {
  const projects = await prisma.project.findMany({
    select: { code: true }
  });
  let maxNumber = 0;
  const pattern = /^PRJ-(\d+)$/i;
  for (const p of projects) {
    const match = p.code.match(pattern);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) {
        maxNumber = num;
      }
    }
  }
  const nextNumber = maxNumber + 1;
  return `PRJ-${String(nextNumber).padStart(3, '0')}`;
}

export async function importProjects(
  projects: any[],
  organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
  let count = 0;
  const imported: any[] = [];

  // Pre-load clients for linking
  const clients = await prisma.client.findMany({
    where: organizationId ? { organizationId } : {},
  });

  const existingProjects = await prisma.project.findMany({
    where: organizationId ? { organizationId } : {},
    select: { id: true, code: true, timeliveId: true }
  });

  const usedCodes = new Set(existingProjects.map(p => p.code.toLowerCase()));

  for (const raw of projects) {
    // ID from various header casings
    const rawId = raw.id ?? raw.Id ?? raw["Project Id"] ?? raw["project id"] ?? raw["ProjectId"] ?? raw["project_id"];
    const id = rawId && !isNaN(Number(rawId)) ? Number(rawId) : undefined;

    // Name
    const rawName = raw.name ?? raw.Name ?? raw["Project Name"] ?? raw["project name"] ?? raw["ProjectName"];
    const name = String(rawName || "").trim();
    if (!name) continue;

    // Description
    const rawDesc = raw.description ?? raw.Description ?? raw["Project Description"] ?? raw["project description"] ?? raw["ProjectDescription"];
    const description = rawDesc !== undefined && rawDesc !== null ? String(rawDesc).trim() || null : null;

    // Client linking
    const rawClientName = String(raw.clientName ?? raw["Client Name"] ?? raw["client name"] ?? raw["Client"] ?? "").trim();
    const rawClientNick = String(raw.clientNick ?? raw["Client Nick"] ?? raw["client nick"] ?? raw["ClientNick"] ?? "").trim();
    const rawClientId = raw.clientId ?? raw.ClientId ?? raw["Client Id"] ?? raw["client id"];

    let matchedClient = clients.find(c => {
      if (rawClientId && (c.id === Number(rawClientId) || c.timeliveId === Number(rawClientId))) return true;
      if (rawClientName && c.name.toLowerCase() === rawClientName.toLowerCase()) return true;
      if (rawClientNick && c.nickname && c.nickname.toLowerCase() === rawClientNick.toLowerCase()) return true;
      return false;
    });

    if (!matchedClient && clients.length > 0) {
      matchedClient = clients.find(c =>
        rawClientName && (c.name.toLowerCase().includes(rawClientName.toLowerCase()) || rawClientName.toLowerCase().includes(c.name.toLowerCase()))
      ) || clients[0];
    }

    if (!matchedClient) {
      console.warn(`No client found for project "${name}". Skipping.`);
      continue;
    }

    // Code
    const rawCode = raw.code ?? raw.Code ?? raw["Project Code"] ?? raw["project code"] ?? raw["ProjectCode"];
    let code = rawCode !== undefined && rawCode !== null ? String(rawCode).trim() : "";
    if (!code) {
      if (id) {
        code = `PRJ-${id}`;
      } else {
        let counter = count + 1;
        while (usedCodes.has(`prj-${String(counter).padStart(3, "0")}`)) {
          counter++;
        }
        code = `PRJ-${String(counter).padStart(3, "0")}`;
      }
    }
    usedCodes.add(code.toLowerCase());

    // Project Type
    const rawType = raw.projectType ?? raw["Project Type"] ?? raw["project type"] ?? raw["ProjectType"];
    const projectType = rawType !== undefined && rawType !== null ? String(rawType).trim() || null : null;

    // Status mapping
    const rawStatus = String(raw.status ?? raw.Status ?? raw["Project Status"] ?? raw["project status"] ?? "").trim().toLowerCase();
    let status: ProjectStatus = "Active";
    if (rawStatus.includes("complete") || rawStatus.includes("closed") || rawStatus.includes("finished")) {
      status = "Completed";
    } else if (rawStatus.includes("hold") || rawStatus.includes("suspend") || rawStatus.includes("pause")) {
      status = "On Hold";
    } else {
      status = "Active";
    }

    // Duration / Estimated Duration
    const rawDuration = raw.estimatedDuration ?? raw["Estimated Duration"] ?? raw["estimated duration"] ?? raw.duration ?? raw.Duration;
    let estimatedDuration: number | null = null;
    let duration: string | null = null;
    if (rawDuration !== undefined && rawDuration !== null && String(rawDuration).trim() !== "") {
      const num = parseFloat(String(rawDuration).replace(/[^0-9.]/g, ""));
      if (!isNaN(num)) {
        estimatedDuration = num;
        duration = `${num} Hours`;
      }
    }

    // Is Disabled
    const rawDisabled = raw.isDisabled ?? raw["Is Disabled"] ?? raw["is disabled"] ?? raw["IsDisabled"];
    const isDisabled = rawDisabled === true || String(rawDisabled).toLowerCase() === "yes" || String(rawDisabled).toLowerCase() === "true";

    const projectData = {
      name,
      code,
      clientId: matchedClient.id,
      clientName: matchedClient.name,
      description,
      projectType,
      status,
      estimatedDuration,
      duration,
      isDisabled,
      organizationId: organizationId || null,
      timeliveId: id || null,
    };

    let result;
    if (id) {
      result = await prisma.project.upsert({
        where: { id },
        create: {
          id,
          ...projectData,
        },
        update: projectData,
      });
    } else {
      const existing = await prisma.project.findFirst({
        where: {
          OR: [
            { code, organizationId: organizationId || null },
            { name, clientId: matchedClient.id }
          ]
        }
      });
      if (existing) {
        result = await prisma.project.update({
          where: { id: existing.id },
          data: projectData,
        });
      } else {
        result = await prisma.project.create({
          data: projectData,
        });
      }
    }

    imported.push(result);
    count++;
  }

  return { count, imported };
}

// initialProjects export removed, use fetchProjectsAction instead

