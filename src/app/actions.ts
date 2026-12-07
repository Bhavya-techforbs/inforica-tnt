"use server"

import crypto from "crypto";
import prisma from "@/lib/db";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { signToken, verifyToken } from "@/lib/auth";
import { getCurrentTenantSlug, getOrganizationBySlug, RESERVED_SLUGS } from "@/lib/tenant";
import bcrypt from "bcryptjs";
import {
    SUBSCRIPTION_PLANS,
    type SubscriptionPlanId,
    type PlanConfig,
    checkOrganizationSeatLimit,
    syncOrganizationTrialAndNotifications
} from "@/lib/subscription";

import type {
    User,
    Employee,
    EmployeeProfile,
    Client,
    Project,
    Task,
    TaskStatus,
    TaskBillingType,
    Timesheet,
    Notification,
    Department,
    Location
} from "@/types";

import {
    getUsers,
    getEmployees,
    getEmployeesForApp,
    createEmployee,
    updateEmployeeProfile,
    deleteEmployee
} from "@/lib/users";
import { getAdminEmployees, importEmployees } from "@/lib/employees";
import {
    getClients,
    createClient,
    updateClient,
    deleteClient,
    importClients
} from "@/lib/clients";
import {
    getProjects,
    createProject,
    updateProject,
    deleteProject,
    generateProjectCode,
    importProjects
} from "@/lib/projects";
import {
    getTasks,
    createTask,
    updateTask,
    deleteTask,
    importTasks
} from "@/lib/tasks";
import {
    getTimesheets,
    getEmployeeTimesheets,
    upsertTimesheet,
    approveTimesheet,
    rejectTimesheet,
    requestUnsubmitTimesheet,
    unsubmitTimesheet,
    fetchSubmittedTimesheetsReport,
    importTimesheets,
    type SubmittedTimesheetReportItem,
    type SubmittedTimesheetsReportFilter
} from "@/lib/timesheets";
import { sendInvitationEmail, sendSetupPasswordEmail, sendForgotPasswordEmail, sendTwoFactorOtpEmail } from "@/lib/mail";
import {
    moveToTrash,
    getTrashForUser,
    getAllTrash,
    restoreFromTrash,
    hardDeleteTrash,
} from "@/lib/trash";
import {
    getDepartments,
    getDepartmentById,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    importDepartments
} from "@/lib/departments";
import {
    getLocations,
    getLocationById,
    createLocation,
    updateLocation,
    deleteLocation,
    importLocations
} from "@/lib/locations";
import {
    getNotifications,
    addNotification,
    addNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    getAdminUserIds
} from "@/lib/notifications";

function parseDate(s: any): Date | null {
  if (!s) return null;
  if (s instanceof Date) {
    if (isNaN(s.getTime())) return null;
    return s;
  }
  if (typeof s !== "string") {
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    return d;
  }
  if (s.includes("NaN")) return null;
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

// Re-export types for convenience
export type { User, Employee, EmployeeProfile, Client, Project, Task, Timesheet, Notification, Department, Location, TaskStatus, TaskBillingType, SubmittedTimesheetReportItem, SubmittedTimesheetsReportFilter };

export async function getSessionTenant(): Promise<{
    user: any | null;
    organizationId: string | null;
    isSuperAdmin: boolean;
}> {
    const user = await getCurrentUserAction();
    if (!user) {
        return { user: null, organizationId: null, isSuperAdmin: false };
    }
    const role = (user.role || "").toLowerCase();
    const isSuperAdmin = role === "super_admin" || role === "superadmin";

    let orgId = user.organizationId || null;
    if (!orgId && !isSuperAdmin) {
        const emp = await prisma.employee.findUnique({
            where: { id: user.id },
            select: { organizationId: true }
        });
        orgId = emp?.organizationId || null;
    }

    return {
        user,
        organizationId: isSuperAdmin ? null : orgId,
        isSuperAdmin,
    };
}

export async function fetchUsersAction(): Promise<User[]> {
    const tenant = await getSessionTenant();
    return await getUsers(tenant.organizationId);
}

export async function fetchEmployeesAction(): Promise<Employee[]> {
    const tenant = await getSessionTenant();
    return await getEmployeesForApp(tenant.organizationId);
}

export async function fetchAdminEmployeesAction(): Promise<any[]> {
    const tenant = await getSessionTenant();
    return await getAdminEmployees(tenant.organizationId);
}

export async function fetchClientsAction(): Promise<Client[]> {
    const tenant = await getSessionTenant();
    return await getClients(tenant.organizationId);
}

export async function fetchProjectsAction(): Promise<Project[]> {
    const tenant = await getSessionTenant();
    return await getProjects(tenant.organizationId) as Project[];
}

export async function fetchTasksAction(): Promise<Task[]> {
    const tenant = await getSessionTenant();
    return await getTasks(tenant.organizationId);
}

export async function fetchEmployeeAction(id: number): Promise<Employee | null> {
    try {
        const emp = await prisma.employee.findUnique({
            where: { id: Number(id) }
        });
        if (!emp) return null;

        return {
            id: emp.id,
            name: `${emp.firstName} ${emp.lastName}`.trim(),
            code: emp.code ?? "",
            email: emp.email,
            firstName: emp.firstName,
            middleName: emp.middleName || undefined,
            lastName: emp.lastName,
            password: emp.password,
            role: emp.role as any,
            department: emp.department || "",
            departmentId: emp.departmentId || undefined,
            location: emp.location || "",
            locationId: emp.locationId || undefined,
            status: "Active",
            shift: (emp.shift === "day" || emp.shift === "evening" || emp.shift === "night") ? emp.shift : "day",
            address: emp.address ?? "",
            city: emp.city ?? "",
            stateRegion: emp.stateRegion ?? "",
            country: emp.country ?? "",
            zip: emp.zip ?? "",
            phone: emp.phone ?? "",
            hireDate: emp.hireDate ?? "",
            terminationDate: emp.terminationDate || undefined,
            dob: emp.dob ?? "",
            workType: (emp.workType as any) || "standard",
            billingType: (emp.billingType as any) || "hourly",
            employeeRate: emp.employeeRate ?? "0",
            employeeCurrency: emp.employeeCurrency ?? "USD",
            billingRateType: (emp.billingRateType as any) || "fixed",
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
            setupToken: emp.setupToken || undefined,
            setupTokenExpires: emp.setupTokenExpires ? emp.setupTokenExpires.toISOString() : null,
            clientId: emp.clientId || null,
            organizationId: emp.organizationId || null,
        };
    } catch (err) {
        console.error("fetchEmployeeAction error:", err);
        return null;
    }
}

// Queries - Departments
export async function fetchDepartmentsAction(): Promise<Department[]> {
    const tenant = await getSessionTenant();
    return await getDepartments(tenant.organizationId);
}
export async function fetchDepartmentByIdAction(id: number): Promise<Department | null> {
    return await getDepartmentById(id);
}

// Queries - Locations
export async function fetchLocationsAction(): Promise<Location[]> {
    const tenant = await getSessionTenant();
    return await getLocations(tenant.organizationId);
}
export async function fetchLocationByIdAction(id: number): Promise<Location | null> {
    return await getLocationById(id);
}

// Mutations - Clients
export async function createClientAction(data: Omit<Client, "id">) {
    try {
        const tenant = await getSessionTenant();
        const client = await createClient({
            ...data,
            organizationId: data.organizationId || tenant.organizationId || null
        });
        
        // Also create a corresponding Employee login record with role: "client"
        const token = crypto.randomUUID();
        const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
        const randomPassword = crypto.randomBytes(32).toString("hex");
        const hashedPassword = await bcrypt.hash(randomPassword, 10);
        
        const nameParts = (client.name || "").trim().split(/\s+/);
        const firstName = nameParts[0] || "Client";
        const lastName = nameParts.slice(1).join(" ") || "(Client)";
        
        const employeeData = {
            firstName,
            lastName,
            email: client.email || "",
            password: hashedPassword,
            role: "client",
            clientId: client.id,
            organizationId: client.organizationId || tenant.organizationId || null,
            setupToken: token,
            setupTokenExpires: expires,
        };
        
        const createdEmployee = await prisma.employee.create({
            data: employeeData
        });
        
        let emailSent = false;
        let emailErrorMsg = "";
        if (client.email) {
            try {
                await sendSetupPasswordEmail(client.email, token, client.name);
                emailSent = true;
            } catch (error: any) {
                console.error("Failed to send client setup password email:", error);
                emailErrorMsg = error.message || String(error);
            }
        }
        
        revalidatePath("/admin/clients");
        revalidatePath("/admin", "layout");
        
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com/";
        const setupLink = `${appUrl}/setup-password?token=${token}`;
        
        return { ...client, setupLink, emailSent, emailErrorMsg };
    } catch (err: any) {
        console.error("createClientAction error:", err);
        return { error: err.message || "Failed to create client in database" };
    }
}
export async function updateClientAction(id: number, data: Partial<Client>) {
    try {
        const updated = await updateClient(id, data);
        if (data.email || data.name) {
            const nameParts = (updated.name || "").trim().split(/\s+/);
            const firstName = nameParts[0] || "Client";
            const lastName = nameParts.slice(1).join(" ") || "(Client)";
            
            await prisma.employee.updateMany({
                where: { clientId: id, role: "client" },
                data: {
                    email: updated.email || "",
                    firstName,
                    lastName
                }
            });
        }
        return updated;
    } catch (err: any) {
        console.error("updateClientAction error:", err);
        return { error: err.message || "Failed to update client in database" };
    }
}
export async function deleteClientAction(id: number) {
    try {
        const clients = await getClients();
        const client = clients.find(c => c.id === id);
        if (client) {
            const user = await getCurrentUserAction();
            if (user) {
                // Fetch projects of the client, and for each project, fetch its tasks
                const clientProjects = await prisma.project.findMany({
                    where: { clientId: id },
                    include: {
                        teamMembers: { select: { id: true } }
                    }
                });
                
                const projectsWithTasks = [];
                for (const proj of clientProjects) {
                    const projectTasks = await prisma.task.findMany({
                        where: { projectId: proj.id },
                        include: {
                            assignees: { select: { id: true } }
                        }
                    });
                    projectsWithTasks.push({
                        ...proj,
                        teamMemberIds: proj.teamMembers.map(m => m.id),
                        tasks: projectTasks.map(t => ({
                            ...t,
                            assigneeIds: t.assignees.map(a => a.id)
                        }))
                    });
                }

                const clientWithProjects = {
                    ...client,
                    projects: projectsWithTasks
                };
                await moveToTrash(user.id, "Client", id, clientWithProjects);
            }
        }

        // Programmatically clean up database references:
        // 1. Delete all tasks for all projects of the client
        const clientProjects = await prisma.project.findMany({
            where: { clientId: id },
            select: { id: true }
        });
        const projectIds = clientProjects.map(p => p.id);
        
        await prisma.task.deleteMany({
            where: { projectId: { in: projectIds } }
        });

        // 2. Delete all projects of the client
        await prisma.project.deleteMany({
            where: { clientId: id }
        });

        // 3. Delete all employees of the client (and their associated records to avoid FK constraint violations)
        const clientEmployees = await prisma.employee.findMany({
            where: { clientId: id },
            select: { id: true }
        });
        const employeeIds = clientEmployees.map(e => e.id);

        if (employeeIds.length > 0) {
            await prisma.timesheet.deleteMany({
                where: { employeeId: { in: employeeIds } }
            });
            await prisma.dailyTime.deleteMany({
                where: { employeeId: { in: employeeIds } }
            });
            await prisma.notification.deleteMany({
                where: { userId: { in: employeeIds } }
            });
            await prisma.trash.deleteMany({
                where: { userId: { in: employeeIds } }
            });

            await prisma.project.updateMany({
                where: { managerId: { in: employeeIds } },
                data: { managerId: null }
            });
            await prisma.project.updateMany({
                where: { teamLeadId: { in: employeeIds } },
                data: { teamLeadId: null }
            });
            await prisma.project.updateMany({
                where: { coordinatorId: { in: employeeIds } },
                data: { coordinatorId: null }
            });

            await prisma.employee.deleteMany({
                where: { id: { in: employeeIds } }
            });
        }

        // 4. Delete the client
        await deleteClient(id);
        return { success: true };
    } catch (err: any) {
        console.error("deleteClientAction error:", err);
        return { error: err.message || "Failed to delete client in database" };
    }
}
export async function importClientsAction(clients: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importClients(clients, tenant.organizationId);
        revalidatePath("/admin/clients");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importClientsAction error:", err);
        return { error: err.message || "Failed to import clients" };
    }
}

// Mutations - Projects
export async function createProjectAction(data: Omit<Project, "id">) {
    const tenant = await getSessionTenant();
    return await createProject({
        ...data,
        organizationId: data.organizationId || tenant.organizationId || null
    });
}
export async function updateProjectAction(id: number, data: Partial<Project>) {
    return await updateProject(id, data);
}
export async function deleteProjectAction(id: number) {
    try {
        const tenant = await getSessionTenant();
        const projects = await getProjects(tenant.organizationId);
        const proj = projects.find(p => p.id === id);
        if (proj) {
            const user = await getCurrentUserAction();
            if (user) {
                // Fetch tasks and assignees associated with the project to include in trash
                const projectTasks = await prisma.task.findMany({
                    where: { projectId: id },
                    include: {
                        assignees: { select: { id: true } }
                    }
                });
                const projWithTasks = {
                    ...proj,
                    tasks: projectTasks.map(t => ({
                        ...t,
                        assigneeIds: t.assignees.map(a => a.id)
                    }))
                };
                await moveToTrash(user.id, "Project", id, projWithTasks);
            }
        }
        // Delete all tasks associated with this project first to avoid foreign key violations
        await prisma.task.deleteMany({
            where: { projectId: id }
        });
        await deleteProject(id);
        return { success: true };
    } catch (err: any) {
        console.error("deleteProjectAction error:", err);
        throw err;
    }
}
export async function generateProjectCodeAction() {
    return await generateProjectCode();
}

export async function importProjectsAction(projects: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importProjects(projects, tenant.organizationId);
        revalidatePath("/admin/projects");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importProjectsAction error:", err);
        return { error: err.message || "Failed to import projects" };
    }
}

// Mutations - Departments
export async function createDepartmentAction(data: { name: string; code?: string; description?: string; organizationId?: string | null }) {
    try {
        const tenant = await getSessionTenant();
        const result = await createDepartment({
            ...data,
            organizationId: data.organizationId || tenant.organizationId || null
        });
        revalidatePath("/admin/departments");
        return result;
    } catch (err: any) {
        console.error("createDepartmentAction error:", err);
        return { error: err.message || "Failed to create department" };
    }
}
export async function updateDepartmentAction(id: number, data: { name: string; code?: string; description?: string }) {
    try {
        const result = await updateDepartment(id, data);
        revalidatePath("/admin/departments");
        return result;
    } catch (err: any) {
        console.error("updateDepartmentAction error:", err);
        return { error: err.message || "Failed to update department" };
    }
}
export async function deleteDepartmentAction(id: number) {
    try {
        await deleteDepartment(id);
        revalidatePath("/admin/departments");
        return { success: true };
    } catch (err: any) {
        console.error("deleteDepartmentAction error:", err);
        return { error: err.message || "Failed to delete department" };
    }
}
export async function importDepartmentsAction(departments: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importDepartments(departments, tenant.organizationId);
        revalidatePath("/admin/departments");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importDepartmentsAction error:", err);
        return { error: err.message || "Failed to import departments" };
    }
}

// Mutations - Locations
export async function createLocationAction(data: { name: string; timeliveId?: number; organizationId?: string | null }) {
    try {
        const tenant = await getSessionTenant();
        const result = await createLocation({
            ...data,
            organizationId: data.organizationId || tenant.organizationId || null
        });
        revalidatePath("/admin/locations");
        return result;
    } catch (err: any) {
        console.error("createLocationAction error:", err);
        return { error: err.message || "Failed to create location" };
    }
}
export async function updateLocationAction(id: number, data: { name: string }) {
    try {
        const result = await updateLocation(id, data);
        revalidatePath("/admin/locations");
        return result;
    } catch (err: any) {
        console.error("updateLocationAction error:", err);
        return { error: err.message || "Failed to update location" };
    }
}
export async function deleteLocationAction(id: number) {
    try {
        await deleteLocation(id);
        revalidatePath("/admin/locations");
        return { success: true };
    } catch (err: any) {
        console.error("deleteLocationAction error:", err);
        return { error: err.message || "Failed to delete location" };
    }
}
export async function importLocationsAction(locations: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importLocations(locations, tenant.organizationId);
        revalidatePath("/admin/locations");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importLocationsAction error:", err);
        return { error: err.message || "Failed to import locations" };
    }
}

// Mutations - Tasks
export async function createTaskAction(data: Omit<Task, "id">) {
    const tenant = await getSessionTenant();
    const user = tenant.user;
    const siblings = await prisma.task.findMany({
        where: {
            projectId: data.projectId,
            name: data.name
        },
        select: { id: true, name: true, projectId: true, status: true, startDate: true, createdAt: true }
    });

    if (siblings.length > 0) {
        if (siblings.some(s => s.status === "Completed")) {
            throw new Error("Cannot add or update hours for a completed task.");
        }
        let earliestStartDate: string | null = null;
        for (const s of siblings) {
            const sDate = s.startDate ? (formatDate(s.startDate) || "") : (s.createdAt ? (formatDate(s.createdAt) || "") : "");
            if (sDate && (!earliestStartDate || sDate < earliestStartDate)) {
                earliestStartDate = sDate;
            }
        }
        if (data.startDate && (!earliestStartDate || data.startDate < earliestStartDate)) {
            earliestStartDate = data.startDate;
        }
        if (earliestStartDate && data.date && data.date < earliestStartDate) {
            throw new Error(`Cannot add or update hours for days prior to task start date (${earliestStartDate}).`);
        }
    }

    const created = await createTask({
        ...data,
        organizationId: data.organizationId || tenant.organizationId || null,
        reportedTo: user?.name || "System"
    });

    if (created && created.id) {
        if (siblings.length > 0) {
            const dateStr = created.date ? ` on ${created.date}` : "";
            const descMsg = created.workDescription ? ` (Description: "${created.workDescription}")` : "";
            const hoursMsg = created.workedHours ? `${created.workedHours}h` : "hours";
            await logTaskActivityAction(
                created.id,
                user?.name || "System",
                "HOURS_LOGGED",
                `Logged ${hoursMsg} for timesheet${dateStr}${descMsg}`
            );
        } else {
            const files = (created.attachmentFileNames as string[]) || [];
            const filesMsg = files.length > 0 
                ? ` with attachment(s): ${files.map(f => f.includes("-") ? f.substring(f.indexOf("-") + 1) : f).join(", ")}` 
                : "";
            await logTaskActivityAction(
                created.id,
                user?.name || "System",
                "CREATED",
                `Task "${created.name}" created${filesMsg}`
            );

            let projName = created.projectName;
            if (!projName && data.projectId) {
                const proj = await prisma.project.findUnique({ where: { id: data.projectId }, select: { name: true } });
                projName = proj?.name || "Project";
            }

            // In-app notifications
            try {
                const creatorName = user?.name || "Admin";

                if (data.assigneeIds && data.assigneeIds.length > 0) {
                    // Task Assigned to Employee
                    const assigneesToNotify = data.assigneeIds.filter((aId: number) => aId !== user?.id);
                    if (assigneesToNotify.length > 0) {
                        const assignMsg = `${creatorName} assigned you to task "${created.name}" in project "${projName}".`;
                        await addNotifications(assigneesToNotify, assignMsg);
                    }
                } else {
                    // Task Added in Tasks Queue (Unassigned)
                    const allEmployees = await prisma.employee.findMany({
                        select: { id: true }
                    });
                    const empIdsToNotify = allEmployees.map(e => e.id).filter(aId => aId !== user?.id);
                    if (empIdsToNotify.length > 0) {
                        const queueMsg = `A new task "${created.name}" has been added to the Task Queue in project "${projName}".`;
                        await addNotifications(empIdsToNotify, queueMsg);
                    }
                }
            } catch (notifErr) {
                console.error("Failed to send in-app task creation notification:", notifErr);
            }

            // Teams Channel Notification
            try {
                const { notifyTaskCreatedTeams } = await import("@/lib/teams-notifications");
                const allUsers = await getUsers();
                const assigneeNames = data.assigneeIds && data.assigneeIds.length > 0
                    ? allUsers.filter(u => data.assigneeIds?.includes(u.id)).map(u => u.name)
                    : [];

                notifyTaskCreatedTeams({
                    id: created.id,
                    name: created.name,
                    projectName: projName,
                    creatorName: user?.name || "Admin",
                    assignees: assigneeNames,
                    priority: data.priority || "Medium",
                    dueDate: data.dueDate || undefined
                }).catch(err => console.warn("Teams task notification error:", err));
            } catch (teamsErr) {
                console.warn("Teams notification import error:", teamsErr);
            }
        }
    }

    revalidatePath("/admin/tasks");
    revalidatePath("/coordinator/tasks");
    revalidatePath("/employee/tasks");
    revalidatePath("/admin/timesheet");
    revalidatePath("/coordinator/timesheet");
    revalidatePath("/employee/timesheet");

    return created;
}
export async function updateTaskAction(id: number, data: Partial<Task>) {
    const user = await getCurrentUserAction();
    const employeeName = user?.name || "An employee";

    // Load existing task before the update to compare fields for notifications
    const tasks = await getTasks();
    const existingTask = tasks.find(t => t.id === id);

    // Business rule: Updating estimatedHours must NEVER modify workedHours (workedHours only comes from timesheets)
    if (data.estimatedHours !== undefined && data.workedHours !== undefined) {
        delete data.workedHours;
    }

    if (existingTask) {
        const isEditingHours = data.workedHours !== undefined && data.workedHours !== existingTask.workedHours;
        const isEditingDesc = data.workDescription !== undefined && data.workDescription !== existingTask.workDescription;
        if (isEditingHours || isEditingDesc) {
            if (existingTask.status === "Completed" && data.status === undefined) {
                throw new Error("Cannot add or update hours for a completed task.");
            }
            const siblings = await prisma.task.findMany({
                where: {
                    projectId: existingTask.projectId,
                    name: existingTask.name
                },
                select: { id: true, status: true, startDate: true, createdAt: true }
            });
            let earliestStartDate: string | null = null;
            for (const s of siblings) {
                const sDate = s.startDate ? (formatDate(s.startDate) || "") : (s.createdAt ? (formatDate(s.createdAt) || "") : "");
                if (sDate && (!earliestStartDate || sDate < earliestStartDate)) {
                    earliestStartDate = sDate;
                }
            }
            if (existingTask.startDate && (!earliestStartDate || existingTask.startDate < earliestStartDate)) {
                earliestStartDate = existingTask.startDate;
            }
            const targetDate = data.date || existingTask.date || "";
            if (earliestStartDate && targetDate && targetDate < earliestStartDate) {
                throw new Error(`Cannot add or update hours for days prior to task start date (${earliestStartDate}).`);
            }
        }

        if (data.status === "Completed") {
            const allTaskLogs = await prisma.task.findMany({
                where: {
                    projectId: existingTask.projectId,
                    name: existingTask.name
                },
                select: { id: true, workedHours: true, estimatedHours: true }
            });
            const totalWorkedHours = allTaskLogs.reduce((sum, t) => {
                if (t.id === id && data.workedHours !== undefined) {
                    return sum + data.workedHours;
                }
                return sum + (t.workedHours || 0);
            }, 0);
            const estHours = data.estimatedHours !== undefined ? (data.estimatedHours || 0) : (existingTask.estimatedHours ?? 0);
            if (estHours > 0 && totalWorkedHours <= 0) {
                throw new Error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
            }
        }
    }

    // Check if task is being claimed from the Task Queue
    let isClaiming = false;
    if (data.assigneeIds && data.assigneeIds.length > 0) {
        // If it was previously unassigned and is now being assigned
        if (existingTask && (!existingTask.assigneeIds || existingTask.assigneeIds.length === 0)) {
            // It is only a "claim" if the logged-in user is assigning it solely to themselves
            if (data.assigneeIds.length === 1 && data.assigneeIds[0] === user?.id) {
                isClaiming = true;
            }
        }
    }

    const updatedTask = await updateTask(id, {
        ...data,
        reportedTo: user?.name || undefined
    });

    // Trigger update and status notifications
    if (existingTask && updatedTask) {
        const { notifyTaskUpdate } = await import("@/lib/tasks");
        notifyTaskUpdate(existingTask, updatedTask, user?.name || "System");

        if (isClaiming) {
            await logTaskActivityAction(id, employeeName, "CLAIMED", "Claimed task from Task Queue");
        } else {
            // General Edits comparison
            if (existingTask.name !== updatedTask.name) {
                await logTaskActivityAction(id, employeeName, "EDITED", `Task name changed from "${existingTask.name}" to "${updatedTask.name}"`);
            }
            if (existingTask.status !== updatedTask.status) {
                await logTaskActivityAction(id, employeeName, "STATUS_CHANGED", `Status changed from "${existingTask.status}" to "${updatedTask.status}"`);
                
                // Teams Channel Notification on status change
                try {
                    const { notifyTaskStatusChangedTeams } = await import("@/lib/teams-notifications");
                    notifyTaskStatusChangedTeams({
                        id: updatedTask.id,
                        name: updatedTask.name,
                        projectName: updatedTask.projectName,
                        oldStatus: existingTask.status,
                        newStatus: updatedTask.status,
                        updatedBy: employeeName
                    }).catch(err => console.warn("Teams task status notification error:", err));
                } catch (teamsErr) {
                    console.warn("Teams notification import error:", teamsErr);
                }
            }
            if (existingTask.description !== updatedTask.description) {
                await logTaskActivityAction(id, employeeName, "EDITED", "Task description changed");
            }
            if (existingTask.estimatedHours !== updatedTask.estimatedHours) {
                await logTaskActivityAction(id, employeeName, "EDITED", `Estimated hours updated from ${existingTask.estimatedHours ?? 0}h to ${updatedTask.estimatedHours ?? 0}h`);
            }
            if (existingTask.billingType !== updatedTask.billingType) {
                await logTaskActivityAction(id, employeeName, "EDITED", `Billing type changed to "${updatedTask.billingType}"`);
            }

            // Worked hours or timesheet description changes
            const oldHours = existingTask.workedHours ?? 0;
            const newHours = updatedTask.workedHours ?? 0;
            const oldDesc = existingTask.workDescription || "";
            const newDesc = updatedTask.workDescription || "";
            const oldDate = existingTask.date || "";
            const newDate = updatedTask.date || "";

            if (oldHours !== newHours || oldDesc !== newDesc || (newDate && oldDate !== newDate)) {
                const dateStr = newDate || oldDate ? ` on ${newDate || oldDate}` : "";
                let descMsg = "";
                if (oldDesc !== newDesc) {
                    if (newDesc) {
                        descMsg = ` (Description: "${newDesc}")`;
                    } else if (oldDesc) {
                        descMsg = ` (Cleared description)`;
                    }
                }
                await logTaskActivityAction(
                    id,
                    employeeName,
                    "HOURS_LOGGED",
                    `Updated timesheet hours${dateStr} from ${oldHours}h to ${newHours}h${descMsg}`
                );
            }

            // Attachment changes
            const oldFiles = (existingTask.attachmentFileNames as string[]) || [];
            const newFiles = (updatedTask.attachmentFileNames as string[]) || [];
            const addedFiles = newFiles.filter(x => !oldFiles.includes(x));
            const removedFiles = oldFiles.filter(x => !newFiles.includes(x));
            if (addedFiles.length > 0) {
                const filenames = addedFiles.map(f => f.includes("-") ? f.substring(f.indexOf("-") + 1) : f).join(", ");
                await logTaskActivityAction(id, employeeName, "EDITED", `Uploaded file attachment(s): ${filenames}`);
            }
            if (removedFiles.length > 0) {
                const filenames = removedFiles.map(f => f.includes("-") ? f.substring(f.indexOf("-") + 1) : f).join(", ");
                await logTaskActivityAction(id, employeeName, "EDITED", `Removed file attachment(s): ${filenames}`);
            }

            // Assignee changes
            const oldIds = existingTask.assigneeIds || [];
            const newIds = updatedTask.assigneeIds || [];
            const added = newIds.filter(x => !oldIds.includes(x));
            const removed = oldIds.filter(x => !newIds.includes(x));
            if (added.length > 0 || removed.length > 0) {
                const employees = await prisma.employee.findMany({
                    where: { id: { in: [...added, ...removed] } },
                    select: { id: true, firstName: true, lastName: true }
                });
                const empNames = (ids: number[]) => ids.map(id => {
                    const emp = employees.find(e => e.id === id);
                    return emp ? `${emp.firstName} ${emp.lastName}` : `ID ${id}`;
                }).join(", ");

                if (added.length > 0) {
                    await logTaskActivityAction(id, employeeName, "ASSIGNED", `Assigned to ${empNames(added)}`);
                    // In-app notification for newly assigned employees
                    const assigneesToNotify = added.filter(aId => aId !== user?.id);
                    if (assigneesToNotify.length > 0) {
                        const assignMsg = `${employeeName} assigned you to task "${updatedTask.name}" in project "${updatedTask.projectName}".`;
                        await addNotifications(assigneesToNotify, assignMsg);
                    }
                }
                if (removed.length > 0) {
                    await logTaskActivityAction(id, employeeName, "ASSIGNED", `Removed assignment from ${empNames(removed)}`);
                }
            }

            // In-app notification for task updates
            try {
                const statusChanged = existingTask.status !== updatedTask.status;
                const nameChanged = existingTask.name !== updatedTask.name;
                const descChanged = existingTask.description !== updatedTask.description;
                const dueChanged = existingTask.dueDate !== updatedTask.dueDate;
                const estHoursChanged = existingTask.estimatedHours !== updatedTask.estimatedHours;
                const priorityChanged = existingTask.priority !== updatedTask.priority;
                const billingChanged = existingTask.billingType !== updatedTask.billingType;

                if (statusChanged || nameChanged || descChanged || dueChanged || estHoursChanged || priorityChanged || billingChanged) {
                    let updateMsg = "";
                    if (statusChanged && (nameChanged || descChanged || dueChanged || estHoursChanged || priorityChanged || billingChanged)) {
                        updateMsg = `${employeeName} updated task "${updatedTask.name}" (Status: ${updatedTask.status}) in project "${updatedTask.projectName}".`;
                    } else if (statusChanged) {
                        updateMsg = `${employeeName} updated status of task "${updatedTask.name}" to ${updatedTask.status} in project "${updatedTask.projectName}".`;
                    } else {
                        updateMsg = `${employeeName} updated task "${updatedTask.name}" in project "${updatedTask.projectName}".`;
                    }

                    const recipients = new Set<number>();
                    (updatedTask.assigneeIds || []).forEach(aId => recipients.add(aId));
                    (existingTask.assigneeIds || []).forEach(aId => recipients.add(aId));

                    if (updatedTask.projectId) {
                        const proj = await prisma.project.findUnique({
                            where: { id: updatedTask.projectId },
                            select: { managerId: true, coordinatorId: true, teamLeadId: true }
                        });
                        if (proj?.managerId) recipients.add(proj.managerId);
                        // if (proj?.coordinatorId) recipients.add(proj.coordinatorId); // COORDINATOR FEATURE COMMENTED OUT
                        if (proj?.teamLeadId) recipients.add(proj.teamLeadId);
                    }

                    const adminIds = await getAdminUserIds();
                    adminIds.forEach(aId => recipients.add(aId));

                    if (user?.id) recipients.delete(user.id);

                    if (recipients.size > 0) {
                        await addNotifications(Array.from(recipients), updateMsg);
                    }
                }
            } catch (updateNotifErr) {
                console.error("Failed to send in-app task update notification:", updateNotifErr);
            }
        }
    }

    if (isClaiming && updatedTask) {
        try {
            const adminIds = await getAdminUserIds();
            const msg = `${employeeName} claimed the unassigned task "${updatedTask.name}" in project "${updatedTask.projectName}".`;
            await Promise.all(adminIds.map(adminId => addNotification(adminId, msg)));
        } catch (err) {
            console.error("Failed to push notification for claimed task:", err);
        }
    }

    revalidatePath("/admin/tasks");
    revalidatePath("/coordinator/tasks");
    revalidatePath("/employee/tasks");
    revalidatePath("/admin/timesheet");
    revalidatePath("/coordinator/timesheet");
    revalidatePath("/employee/timesheet");
    revalidatePath(`/admin/tasks/${id}`);
    revalidatePath(`/coordinator/tasks/${id}`);
    revalidatePath(`/employee/tasks/${id}`);

    const hydratedTask = await fetchTaskDetailAction(id);
    return hydratedTask || updatedTask;
}
export async function updateTaskStatusAction(id: number, status: TaskStatus) {
    try {
        const user = await getCurrentUserAction();

        // Load existing task before the update to compare fields for notifications
        const tasks = await getTasks();
        const existingTask = tasks.find(t => t.id === id);

        if (status === "Completed" && existingTask) {
            const allTaskLogs = await prisma.task.findMany({
                where: {
                    projectId: existingTask.projectId,
                    name: existingTask.name
                },
                select: { workedHours: true, estimatedHours: true }
            });
            const totalWorkedHours = allTaskLogs.reduce((sum, t) => sum + (t.workedHours || 0), 0);
            const estHours = existingTask.estimatedHours ?? (allTaskLogs[0]?.estimatedHours ?? 0);
            if (estHours > 0 && totalWorkedHours <= 0) {
                throw new Error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
            }
        }

        const todayStr = new Date().toLocaleDateString('en-CA');
        const updateData: any = { status };
        if (status === "Completed") {
            updateData.dueDate = parseDate(todayStr);
        } else if (existingTask && existingTask.status === "Completed") {
            updateData.dueDate = null;
        }

        await prisma.task.update({
            where: { id },
            data: updateData
        });

        if (existingTask) {
            await prisma.task.updateMany({
                where: {
                    projectId: existingTask.projectId,
                    name: existingTask.name,
                    id: { not: id }
                },
                data: updateData
            });
        }

        if (existingTask) {
            await logTaskActivityAction(
                id,
                user?.name || "System",
                "STATUS_CHANGED",
                `Status changed from "${existingTask.status}" to "${status}"`
            );
        }

        const mappedUpdatedTask = await fetchTaskDetailAction(id);
        if (!mappedUpdatedTask) {
            throw new Error("Task not found after status update");
        }

        // Trigger notifications
        if (existingTask && mappedUpdatedTask) {
            const { notifyTaskUpdate } = await import("@/lib/tasks");
            notifyTaskUpdate(existingTask, mappedUpdatedTask as any, user?.name || "System");

            try {
                if (existingTask.status !== status) {
                    const updaterName = user?.name || "System";
                    const statusMsg = `${updaterName} updated status of task "${mappedUpdatedTask.name}" to ${status} in project "${mappedUpdatedTask.projectName}".`;
                    const recipients = new Set<number>();
                    (mappedUpdatedTask.assigneeIds || []).forEach(aId => recipients.add(aId));
                    if (mappedUpdatedTask.projectId) {
                        const proj = await prisma.project.findUnique({
                            where: { id: mappedUpdatedTask.projectId },
                            select: { managerId: true, coordinatorId: true, teamLeadId: true }
                        });
                        if (proj?.managerId) recipients.add(proj.managerId);
                        // if (proj?.coordinatorId) recipients.add(proj.coordinatorId); // COORDINATOR FEATURE COMMENTED OUT
                        if (proj?.teamLeadId) recipients.add(proj.teamLeadId);
                    }
                    const adminIds = await getAdminUserIds();
                    adminIds.forEach(aId => recipients.add(aId));
                    if (user?.id) recipients.delete(user.id);
                    if (recipients.size > 0) {
                        await addNotifications(Array.from(recipients), statusMsg);
                    }
                }
            } catch (statusNotifErr) {
                console.error("Failed to send in-app status update notification:", statusNotifErr);
            }
        }
        
        revalidatePath("/admin/tasks");
        revalidatePath("/coordinator/tasks");
        revalidatePath("/employee/tasks");
        revalidatePath(`/admin/tasks/${id}`);
        revalidatePath(`/coordinator/tasks/${id}`);
        revalidatePath(`/employee/tasks/${id}`);
        
        return mappedUpdatedTask;
    } catch (err: any) {
        console.error("updateTaskStatusAction error:", err);
        throw new Error(err.message || "Failed to update task status in database");
    }
}
export async function deleteTaskAction(id: number) {
    const tasks = await getTasks();
    const task = tasks.find(t => t.id === id);
    if (task) {
        const user = await getCurrentUserAction();
        if (user) await moveToTrash(user.id, "Task", id, task);
    }
    return await deleteTask(id);
}

export async function importTasksAction(tasks: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importTasks(tasks, tenant.organizationId);
        revalidatePath("/admin/tasks");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importTasksAction error:", err);
        return { error: err.message || "Failed to import tasks" };
    }
}

// Helper to generate a medium-strong temporary password
function generateRandomPassword(length = 12) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let retVal = "";
    for (let i = 0, n = charset.length; i < length; ++i) {
        retVal += charset.charAt(Math.floor(Math.random() * n));
    }
    return retVal;
}

// Mutations - Employees
export async function createEmployeeAction(data: Omit<Employee, "id">) {
    const tenant = await getSessionTenant();
    const targetOrgId = (data as any).organizationId || tenant.organizationId;
    if (targetOrgId && !tenant.isSuperAdmin) {
        const seatCheck = await checkOrganizationSeatLimit(targetOrgId);
        if (!seatCheck.allowed) {
            throw new Error(seatCheck.message || "Seat limit reached for your subscription plan. Please upgrade to invite more team members.");
        }
    }

    const token = crypto.randomUUID();
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    
    // Satisfy password column requirement by using a random hashed password initially
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    const employeeData = {
        ...data,
        organizationId: (data as any).organizationId || tenant.organizationId || null,
        password: hashedPassword,
        setupToken: token,
        setupTokenExpires: expires
    };

    try {
        const created = await createEmployee(employeeData as any);
        let emailSent = false;
        let emailErrorMsg = "";
        
        // Fetch organization context for subdomain invite link
        let orgSlug: string | null = null;
        let orgName: string | null = null;
        if ((employeeData as any).organizationId) {
            const org = await prisma.organization.findUnique({
                where: { id: (employeeData as any).organizationId },
                select: { name: true, slug: true }
            });
            if (org) {
                orgSlug = org.slug;
                orgName = org.name;
            }
        }

        const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
        const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
        const protocol = isLocal ? "http" : "https";

        let setupLink: string;
        if (orgSlug) {
            setupLink = `${protocol}://${orgSlug}.${rootHost}/setup-password?token=${token}`;
        } else {
            const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com").replace(/\/+$/, "");
            setupLink = `${appUrl}/setup-password?token=${token}`;
        }

        try {
            const rawCreated: any = created;
            const fullName = `${rawCreated.firstName || ""} ${rawCreated.lastName || ""}`.trim() || "New Employee";
            await sendSetupPasswordEmail(created.email, token, fullName, orgName || undefined, setupLink);
            emailSent = true;
        } catch (error: any) {
            console.error("Failed to send setup password email:", error);
            emailErrorMsg = error.message || String(error);
        }

        revalidatePath("/admin/employees");
        revalidatePath("/admin", "layout");

        return { ...created, setupLink, emailSent, emailErrorMsg };
    } catch (err: any) {
        console.error("createEmployeeAction error:", err);
        return { error: err.message || "Failed to create employee in database" };
    }
}

export async function regenerateSetupTokenAction(employeeId: number) {
    const token = crypto.randomUUID();
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    try {
        const updated = await prisma.employee.update({
            where: { id: employeeId },
            data: {
                setupToken: token,
                setupTokenExpires: expires
            },
            include: { organization: true }
        });

        const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
        const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
        const protocol = isLocal ? "http" : "https";

        let setupLink: string;
        if (updated.organization?.slug) {
            setupLink = `${protocol}://${updated.organization.slug}.${rootHost}/setup-password?token=${token}`;
        } else {
            const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com").replace(/\/+$/, "");
            setupLink = `${appUrl}/setup-password?token=${token}`;
        }

        let emailSent = false;
        let emailErrorMsg = "";

        try {
            const fullName = `${updated.firstName || ""} ${updated.lastName || ""}`.trim() || "Employee";
            await sendSetupPasswordEmail(updated.email, token, fullName, updated.organization?.name || undefined, setupLink);
            emailSent = true;
        } catch (error: any) {
            console.error("Failed to send setup password email on regenerate:", error);
            emailErrorMsg = error.message || String(error);
        }

        revalidatePath("/admin/employees");

        return { success: true, setupLink, emailSent, emailErrorMsg, email: updated.email };
    } catch (err: any) {
        console.error("regenerateSetupTokenAction error:", err);
        return { error: err.message || "Failed to regenerate setup token" };
    }
}

export async function validateSetupTokenAction(token: string) {
    try {
        const employee = await prisma.employee.findUnique({
            where: { setupToken: token },
            include: { organization: true },
        });

        if (!employee) {
            return { success: false, error: "Link is invalid or has already been used." };
        }

        if (employee.setupTokenExpires && employee.setupTokenExpires < new Date()) {
            return { success: false, error: "Link has expired. Please contact your administrator to regenerate." };
        }

        return { 
            success: true, 
            email: employee.email, 
            name: `${employee.firstName} ${employee.lastName}`.trim(),
            organization: employee.organization ? {
                id: employee.organization.id,
                name: employee.organization.name,
                slug: employee.organization.slug,
                hasMicrosoftSSO: Boolean(employee.organization.microsoftTenantId),
            } : null
        };
    } catch (err: any) {
        console.error("validateSetupTokenAction error:", err);
        return { success: false, error: "Failed to validate token." };
    }
}

export async function completeSetupPasswordAction(token: string, passwordToSet: string) {
    try {
        const employee = await prisma.employee.findUnique({
            where: { setupToken: token },
            include: { organization: true },
        });

        if (!employee) {
            return { error: "Link is invalid or has already been used." };
        }

        if (employee.setupTokenExpires && employee.setupTokenExpires < new Date()) {
            return { error: "Link has expired. Please contact your administrator." };
        }

        const hashedPassword = await bcrypt.hash(passwordToSet, 10);

        const updatedEmployee = await prisma.employee.update({
            where: { id: employee.id },
            data: {
                password: hashedPassword,
                setupToken: null,
                setupTokenExpires: null,
            }
        });

        // Sign in automatically
        const roles = (updatedEmployee.role || "").split(",").map(r => r.trim().toLowerCase());
        const effectiveRole = roles.filter(r => r !== "coordinator").join(",") || "employee";

        const authToken = await signToken({
            id: updatedEmployee.id,
            email: updatedEmployee.email,
            role: effectiveRole,
            name: `${updatedEmployee.firstName} ${updatedEmployee.lastName}`.trim(),
            organizationId: employee.organizationId || null,
            organizationSlug: employee.organization?.slug || null,
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", authToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1,
            path: "/",
        });

        let destination = "/employee";
        if (effectiveRole.includes("admin") || effectiveRole.includes("teamlead")) {
            destination = "/admin";
        } else if (effectiveRole.includes("client")) {
            destination = "/client";
        }

        revalidatePath("/admin/employees");

        return { success: true, destination };
    } catch (err: any) {
        console.error("completeSetupPasswordAction error:", err);
        return { error: err.message || "Failed to set password." };
    }
}

export async function requestPasswordResetAction(email: string): Promise<{ success: boolean; message?: string; error?: string; resetLink?: string }> {
    try {
        const trimmedEmail = email.trim().toLowerCase();
        if (!trimmedEmail) {
            return { success: false, error: "Please enter your email address." };
        }

        const employee = await prisma.employee.findFirst({
            where: { email: trimmedEmail }
        });

        if (!employee) {
            return { success: false, error: "No account found with this email address." };
        }

        const token = crypto.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        await prisma.employee.update({
            where: { id: employee.id },
            data: {
                setupToken: token,
                setupTokenExpires: expires,
            }
        });

        const name = `${employee.firstName} ${employee.lastName}`.trim() || employee.email;
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";
        const resetLink = `${appUrl}/setup-password?token=${token}&type=reset`;

        let emailSent = false;
        let emailErrorMsg = "";

        try {
            await sendForgotPasswordEmail(employee.email, token, name);
            emailSent = true;
        } catch (mailErr: any) {
            console.error("Failed to send reset password email:", mailErr);
            emailErrorMsg = mailErr.message || "Failed to send email.";
        }

        return {
            success: true,
            message: emailSent
                ? `Password reset link has been sent to ${employee.email}. Please check your inbox.`
                : `Password reset link created successfully.`,
            resetLink
        };
    } catch (err: any) {
        console.error("requestPasswordResetAction error:", err);
        return { success: false, error: err.message || "Failed to process password reset request." };
    }
}
export async function updateEmployeeProfileAction(id: number, data: Partial<Employee>) {
    try {
        const updated = await updateEmployeeProfile(id, data as any);
        revalidatePath("/admin", "layout");
        return updated;
    } catch (err: any) {
        console.error("updateEmployeeProfileAction error:", err);
        return { error: err.message || "Failed to update employee in database" };
    }
}
export async function deleteEmployeeAction(id: number) {
    try {
        const employees = await getEmployees();
        const emp = employees.find(e => e.id === id);
        if (emp) {
            const user = await getCurrentUserAction();
            if (user) {
                // Fetch timesheets, daily times, and notifications of the employee
                const employeeTimesheets = await prisma.timesheet.findMany({
                    where: { employeeId: id }
                });
                const employeeDailyTimes = await prisma.dailyTime.findMany({
                    where: { employeeId: id }
                });
                const employeeNotifications = await prisma.notification.findMany({
                    where: { userId: id }
                });

                const empWithData = {
                    ...emp,
                    timesheets: employeeTimesheets,
                    dailyTimes: employeeDailyTimes,
                    notifications: employeeNotifications
                };
                await moveToTrash(user.id, "Employee", id, empWithData);
            }
        }

        // Clean up database references:
        // 1. Delete timesheets, daily times, and notifications of the employee
        await prisma.timesheet.deleteMany({ where: { employeeId: id } });
        await prisma.dailyTime.deleteMany({ where: { employeeId: id } });
        await prisma.notification.deleteMany({ where: { userId: id } });

        // 2. Set project manager/teamLead/coordinator to null for this employee
        await prisma.project.updateMany({
            where: { managerId: id },
            data: { managerId: null }
        });
        await prisma.project.updateMany({
            where: { teamLeadId: id },
            data: { teamLeadId: null }
        });
        await prisma.project.updateMany({
            where: { coordinatorId: id },
            data: { coordinatorId: null }
        });

        // 3. Delete employee
        await deleteEmployee(id);
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch (err: any) {
        console.error("deleteEmployeeAction error:", err);
        return { error: err.message || "Failed to delete employee" };
    }
}
export async function importEmployeesAction(employees: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importEmployees(employees, tenant.organizationId);
        revalidatePath("/admin/employees");
        return { success: true, count: result.count };
    } catch (err: any) {
        console.error("importEmployeesAction error:", err);
        return { error: err.message || "Failed to import employees" };
    }
}

// Settings
export async function updateAdminSettingsAction(id: number, data: {
    firstName: string;
    middleName?: string;
    lastName: string;
    email: string;
    phone: string;
    avatarUrl?: string;
}) {
    return await updateEmployeeProfile(id, data);
}

export async function updateAdminNotificationsAction(id: number, data: {
    emailNotifications: boolean;
    taskAssignmentNotifications?: boolean;
    taskUpdateNotifications?: boolean;
    taskStatusNotifications?: boolean;
    taskMentionNotifications?: boolean;
    weeklyReport: boolean;
    securityAlerts: boolean;
}) {
    return await updateEmployeeProfile(id, data);
}

export async function updateAdminSecurityAction(id: number, data: {
    currentPassword?: string;
    password?: string;
    twoFactorEnabled?: boolean;
}) {
    const updateData: any = {};
    if (data.twoFactorEnabled !== undefined) {
        updateData.twoFactorEnabled = data.twoFactorEnabled;
    }
    if (data.password) {
        if (data.currentPassword) {
            const employee = await prisma.employee.findUnique({
                where: { id }
            });
            if (!employee) {
                throw new Error("User account not found.");
            }
            const isMatch = await bcrypt.compare(data.currentPassword, employee.password);
            if (!isMatch) {
                throw new Error("Current password is incorrect.");
            }
        }
        updateData.password = await bcrypt.hash(data.password, 10);
    }
    return await updateEmployeeProfile(id, updateData);
}

// Timesheets
export async function fetchTimesheetsAction(): Promise<Timesheet[]> {
    const tenant = await getSessionTenant();
    return await getTimesheets(tenant.organizationId);
}
export async function fetchEmployeeTimesheetsAction(employeeId: number): Promise<Timesheet[]> {
    return await getEmployeeTimesheets(employeeId);
}
export async function importTimesheetsAction(records: any[]) {
    try {
        const tenant = await getSessionTenant();
        const result = await importTimesheets(records, tenant.organizationId);
        revalidatePath("/admin/timesheet");
        revalidatePath("/admin/approvals");
        revalidatePath("/admin/reports/submitted-timesheets");
        revalidatePath("/admin/tasks");
        return { success: true, count: result.count, totalHours: result.totalHours, timesheetsCount: result.timesheetsCount };
    } catch (err: any) {
        console.error("importTimesheetsAction error:", err);
        return { error: err.message || "Failed to import timesheets" };
    }
}
async function getCoordinatorsForEmployeeWeek(employeeId: number, weekStart: string): Promise<number[]> {
    /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const endISO = end.toISOString().split("T")[0];

    const tasks = await prisma.task.findMany({
        where: {
            assignees: {
                some: { id: employeeId }
            },
            startDate: {
                gte: parseDate(weekStart)!,
                lte: parseDate(endISO)!
            }
        },
        include: {
            project: {
                select: { coordinatorId: true }
            }
        }
    });

    const coordinatorIds = tasks
        .map(t => t.project.coordinatorId)
        .filter((id): id is number => typeof id === "number" && id !== null);

    return Array.from(new Set(coordinatorIds));
    */
    return [];
}

export async function upsertTimesheetAction(data: Omit<Timesheet, "id">) {
    const user = await getCurrentUserAction();
    const result = await upsertTimesheet(data, user?.id);

    // Notify admins and coordinators if submitted
    if (result.status === "Submitted") {
        try {
            const adminIds = await getAdminUserIds();
            const allUsers = await getUsers();
            const employeeData = allUsers.find(u => u.id === data.employeeId);
            const employeeName = employeeData ? employeeData.name : `Employee #${data.employeeId}`;
            const msg = `${employeeName} has submitted a timesheet for the week of ${data.weekStart}.`;
            // Notify admins
            await Promise.all(adminIds.map(id => addNotification(id, msg)));
            
            // Notify coordinators for the week - COORDINATOR FEATURE COMMENTED OUT
            /*
            const coordIds = await getCoordinatorsForEmployeeWeek(data.employeeId, data.weekStart);
            const coordMsg = `${employeeName} has submitted a timesheet for the week of ${data.weekStart} containing tasks on your coordinated project.`;
            await Promise.all(coordIds.map(id => addNotification(id, coordMsg)));
            */

            // Teams Channel Notification
            const { notifyTimesheetSubmittedTeams } = await import("@/lib/teams-notifications");
            notifyTimesheetSubmittedTeams({
                employeeName,
                weekStart: data.weekStart
            }).catch(err => console.warn("Teams timesheet notification error:", err));
        } catch (err) {
            console.error("Failed to push notifications for timesheet submission:", err);
        }
    }
    return result;
}

export async function fetchSubmittedTimesheetsReportAction(
    filters?: SubmittedTimesheetsReportFilter
): Promise<SubmittedTimesheetReportItem[]> {
    const tenant = await getSessionTenant();
    const user = tenant.user;
    if (!user) throw new Error("Unauthorized");

    const userRoles = (user.role || "").split(",").map((r: string) => r.trim().toLowerCase());
    const isAdmin = userRoles.includes("admin") || userRoles.includes("superadmin") || userRoles.includes("super_admin");

    const finalFilters: SubmittedTimesheetsReportFilter = { ...filters };

    if (tenant.organizationId) {
        finalFilters.organizationId = tenant.organizationId;
    }

    // Non-admin employees can only view their own submission records
    if (!isAdmin && user.id) {
        finalFilters.employeeId = user.id;
    }

    return await fetchSubmittedTimesheetsReport(finalFilters);
}

export async function approveTimesheetAction(timesheetId: number, employeeId: number, weekStart: string) {
    const user = await getCurrentUserAction();
    if (!user) throw new Error("Unauthorized");

    const timesheet = await prisma.timesheet.findUnique({
        where: { id: timesheetId }
    });
    if (!timesheet) throw new Error("Timesheet not found");

    /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
    const coordinators = await getCoordinatorsForEmployeeWeek(employeeId, weekStart);
    const hasCoordinators = coordinators.length > 0;
    */

    let targetStatus = "Approved";

    const roles = user.role ? user.role.toLowerCase().split(",").map(r => r.trim()) : [];
    if (roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.includes("teamlead")) {
        /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
        if (hasCoordinators) {
            targetStatus = "Approved by Admin";
        } else {
            targetStatus = "Approved";
        }
        */
        targetStatus = "Approved";
    }
    /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
    else if (roles.includes("coordinator")) {
        if (coordinators.includes(user.id)) {
            if (timesheet.status === "Approved by Admin") {
                targetStatus = "Approved";
            } else {
                throw new Error("This timesheet is not approved by Admin yet");
            }
        } else {
            throw new Error("You are not a coordinator for any project this employee worked on this week");
        }
    }
    */

    const updated = await prisma.timesheet.update({
        where: { id: timesheetId },
        data: { status: targetStatus }
    });

    // Handle Notifications based on the new status
    try {
        const allUsers = await getUsers();
        const employeeData = allUsers.find(u => u.id === employeeId);
        const employeeName = employeeData ? employeeData.name : `Employee #${employeeId}`;
        const approverName = user.name || "Approver";

        if (targetStatus === "Approved") {
            // Notify employee
            await addNotification(employeeId, `Your timesheet for the week of ${weekStart} has been fully approved.`);
            
            // Notify admins
            const adminIds = await getAdminUserIds();
            const fullyApprovedMsg = `Timesheet for ${employeeName} (Week: ${weekStart}) has been fully approved.`;
            await Promise.all(adminIds.map(id => addNotification(id, fullyApprovedMsg)));
            /* COORDINATOR FEATURE COMMENTED OUT:
            await Promise.all(coordinators.map(id => addNotification(id, fullyApprovedMsg)));
            */
        }
        /* COORDINATOR FEATURE COMMENTED OUT:
        else if (targetStatus === "Approved by Admin") {
            // Notify coordinators
            const pendingMsg = `Admin ${approverName} has approved hours for ${employeeName} (Week: ${weekStart}). It is now pending your coordinator approval.`;
            await Promise.all(coordinators.map(id => addNotification(id, pendingMsg)));
        }
        */
    } catch (err) {
        console.error("Failed to handle timesheet approval notifications:", err);
    }

    return updated as any;
}

export async function rejectTimesheetAction(timesheetId: number, employeeId: number, weekStart: string, comment: string) {
    const user = await getCurrentUserAction();
    if (!user) throw new Error("Unauthorized");

    const timesheet = await prisma.timesheet.findUnique({
        where: { id: timesheetId }
    });
    if (!timesheet) throw new Error("Timesheet not found");

    let targetStatus = "Rejected";

    const roles = user.role ? user.role.toLowerCase().split(",").map(r => r.trim()) : [];
    /* COORDINATOR FEATURE COMMENTED OUT:
    if (roles.includes("coordinator")) {
        targetStatus = "Rejected by Coordinator";
    } else 
    */
    if (roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.includes("teamlead")) {
        targetStatus = "Rejected";
    }

    const updated = await prisma.timesheet.update({
        where: { id: timesheetId },
        data: { 
            status: targetStatus,
            rejectionComment: comment
        }
    });

    // Notify employee and admins based on rejection
    try {
        const allUsers = await getUsers();
        const employeeData = allUsers.find(u => u.id === employeeId);
        const employeeName = employeeData ? employeeData.name : `Employee #${employeeId}`;
        const rejecterName = user.name || "Approver";

        /* COORDINATOR FEATURE COMMENTED OUT:
        if (targetStatus === "Rejected by Coordinator") {
            // Notify admins
            const adminIds = await getAdminUserIds();
            const msg = `Coordinator ${rejecterName} has rejected hours for ${employeeName} (Week: ${weekStart}): ${comment}. Pending admin review.`;
            await Promise.all(adminIds.map(id => addNotification(id, msg)));
        } else 
        */
        if (targetStatus === "Rejected") {
            // Notify employee
            await addNotification(employeeId, `Your timesheet for the week of ${weekStart} was rejected by Admin ${rejecterName}: ${comment}`);

            // Notify admins
            const adminIds = await getAdminUserIds();
            const rejectionMsg = `Timesheet for ${employeeName} (Week: ${weekStart}) was rejected by Admin ${rejecterName}: ${comment}`;
            await Promise.all(adminIds.map(id => addNotification(id, rejectionMsg)));
            
            /* COORDINATOR FEATURE COMMENTED OUT:
            const coordinators = await getCoordinatorsForEmployeeWeek(employeeId, weekStart);
            await Promise.all(coordinators.map(id => addNotification(id, rejectionMsg)));
            */
        }
    } catch (err) {
        console.error("Failed to push notifications for timesheet rejection:", err);
    }

    return updated as any;
};

export async function requestUnsubmitTimesheetAction(employeeId: number, weekStart: string, reason?: string) {
    const user = await getCurrentUserAction();
    if (!user) throw new Error("Unauthorized");

    const roles = user.role ? user.role.split(",").map(r => r.trim().toLowerCase()) : [];
    const isAdmin = roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.includes("teamlead");
    if (!isAdmin && user.id !== employeeId) {
        throw new Error("Unauthorized: You can only request unsubmit for your own timesheet");
    }

    const updated = await requestUnsubmitTimesheet(employeeId, weekStart, reason);

    // Notify admins
    try {
        const allUsers = await getUsers();
        const employeeData = allUsers.find(u => u.id === employeeId);
        const employeeName = employeeData ? employeeData.name : `Employee #${employeeId}`;
        const adminIds = await getAdminUserIds();
        const msg = `${employeeName} has requested to unsubmit their timesheet for the week of ${weekStart}.${reason ? ` Reason: "${reason}"` : ""}`;
        await Promise.all(adminIds.map(id => addNotification(id, msg)));
    } catch (err) {
        console.error("Failed to notify admins for unsubmit request:", err);
    }

    revalidatePath("/admin/timesheet");
    revalidatePath("/employee/timesheet");
    revalidatePath("/admin/approvals");
    revalidatePath("/admin/reports/submitted-timesheets");

    return updated;
}

export async function unsubmitTimesheetAction(timesheetId: number, employeeId?: number, weekStart?: string) {
    const user = await getCurrentUserAction();
    if (!user) throw new Error("Unauthorized");

    const roles = user.role ? user.role.split(",").map(r => r.trim().toLowerCase()) : [];
    const isAdmin = roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.includes("teamlead");
    if (!isAdmin) {
        throw new Error("Unauthorized: Only Admins can unsubmit timesheets");
    }

    const updated = await unsubmitTimesheet(timesheetId);
    const targetEmployeeId = employeeId ?? updated.employeeId;
    const targetWeekStart = weekStart ?? updated.weekStart;

    // Notify employee that their timesheet has been unsubmitted
    try {
        const adminName = user.name || "Admin";
        await addNotification(
            targetEmployeeId,
            `Admin ${adminName} has unsubmitted your timesheet for the week of ${targetWeekStart}. You can now edit and resubmit your hours.`
        );
    } catch (err) {
        console.error("Failed to notify employee of unsubmit:", err);
    }

    revalidatePath("/admin/timesheet");
    revalidatePath("/employee/timesheet");
    revalidatePath("/admin/approvals");
    revalidatePath("/admin/reports/submitted-timesheets");

    return updated;
}

// Notifications
export async function fetchNotificationsAction(userId: number) {
    try {
        return await getNotifications(userId);
    } catch (err) {
        console.error("fetchNotificationsAction error:", err);
        return [];
    }
}

export async function markNotificationReadAction(notificationId: number) {
    return await markNotificationRead(notificationId);
}

export async function markAllNotificationsReadAction() {
    const user = await getCurrentUserAction();
    if (!user) return;
    return await markAllNotificationsRead(user.id);
}

export interface SendAnnouncementInput {
    title?: string;
    message: string;
    type?: "announcement" | "notice" | "urgent" | "info" | "event";
    targetAudience: "all" | "roles" | "department" | "specific_users";
    targetRoles?: string[];
    targetDepartmentId?: number | null;
    targetUserIds?: number[];
}

export async function sendAnnouncementAction(input: SendAnnouncementInput) {
    const user = await getCurrentUserAction();
    if (!user) throw new Error("Unauthorized");

    if (!input.message || !input.message.trim()) {
        throw new Error("Notice message cannot be empty.");
    }

    const adminName = user.name || "Admin";
    let targetIds: number[] = [];

    if (input.targetAudience === "all") {
        const allEmployees = await prisma.employee.findMany({ select: { id: true } });
        targetIds = allEmployees.map(e => e.id);
    } else if (input.targetAudience === "roles" && input.targetRoles && input.targetRoles.length > 0) {
        const allEmployees = await prisma.employee.findMany({ select: { id: true, role: true } });
        targetIds = allEmployees.filter(e => {
            if (!e.role) return false;
            const roles = e.role.split(",").map(r => r.trim());
            return input.targetRoles!.some(r => roles.includes(r));
        }).map(e => e.id);
    } else if (input.targetAudience === "department" && input.targetDepartmentId) {
        const deptEmployees = await prisma.employee.findMany({
            where: { departmentId: input.targetDepartmentId },
            select: { id: true }
        });
        targetIds = deptEmployees.map(e => e.id);
    } else if (input.targetAudience === "specific_users" && input.targetUserIds && input.targetUserIds.length > 0) {
        targetIds = input.targetUserIds;
    }

    targetIds = Array.from(new Set(targetIds.filter(id => id && typeof id === "number")));

    if (targetIds.length === 0) {
        throw new Error("No recipients found for the selected audience.");
    }

    let prefix = "📢 [Announcement]";
    if (input.type === "urgent") prefix = "🚨 [Urgent Notice]";
    else if (input.type === "notice") prefix = "📌 [Notice]";
    else if (input.type === "event") prefix = "🎉 [Event / Celebration]";
    else if (input.type === "info") prefix = "ℹ️ [Information]";

    const titlePart = input.title && input.title.trim() ? `${input.title.trim()}: ` : "";
    const formattedMessage = `${prefix} ${titlePart}${input.message.trim()} (From: ${adminName})`;

    await addNotifications(targetIds, formattedMessage);

    return {
        success: true,
        recipientCount: targetIds.length,
        message: `Notice broadcasted successfully to ${targetIds.length} recipient${targetIds.length === 1 ? "" : "s"}.`
    };
}

// Birthday Calendar Action
export interface BirthdayMember {
    id: number;
    name: string;
    firstName: string;
    lastName: string;
    role: string;
    department?: string | null;
    avatarUrl?: string | null;
    dob: string;
    birthMonth: number;
    birthDay: number;
    birthYear?: number;
}

export async function fetchBirthdaysAction(): Promise<BirthdayMember[]> {
    const employees = await prisma.employee.findMany({
        select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            department: true,
            avatarUrl: true,
            dob: true,
        },
    });

    const result: BirthdayMember[] = [];
    for (const emp of employees) {
        if (!emp.dob || !emp.dob.trim()) continue;
        const raw = emp.dob.trim();
        let month: number | null = null;
        let day: number | null = null;
        let year: number | undefined = undefined;

        if (raw.includes("-") || raw.includes("/")) {
            const parts = raw.split(/[-/]/);
            if (parts.length >= 3) {
                if (parts[0].length === 4) {
                    // YYYY-MM-DD
                    year = parseInt(parts[0], 10);
                    month = parseInt(parts[1], 10);
                    day = parseInt(parts[2], 10);
                } else {
                    // MM-DD-YYYY or DD-MM-YYYY
                    month = parseInt(parts[0], 10);
                    day = parseInt(parts[1], 10);
                    year = parseInt(parts[2], 10);
                }
            }
        } else {
            const d = new Date(raw);
            if (!isNaN(d.getTime())) {
                month = d.getUTCMonth() + 1;
                day = d.getUTCDate();
                year = d.getUTCFullYear();
            }
        }

        if (month && day && !isNaN(month) && !isNaN(day) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            result.push({
                id: emp.id,
                name: `${emp.firstName} ${emp.lastName}`.trim(),
                firstName: emp.firstName,
                lastName: emp.lastName,
                role: emp.role,
                department: emp.department,
                avatarUrl: emp.avatarUrl,
                dob: raw,
                birthMonth: month,
                birthDay: day,
                birthYear: year,
            });
        }
    }
    return result;
}

// Trash Actions
export async function fetchTrashAction() {
    const user = await getCurrentUserAction();
    if (!user) return [];
    const roles = user.role ? user.role.toLowerCase().split(",").map(r => r.trim()) : [];
    if (roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin")) {
        return await getAllTrash();
    }
    return await getTrashForUser(user.id);
}

export async function restoreTrashAction(id: number) {
    await restoreFromTrash(id);
    revalidatePath("/", "layout");
}

export async function hardDeleteTrashAction(id: number) {
    await hardDeleteTrash(id);
    revalidatePath("/", "layout");
}

// Authentication
export async function loginAction(email: string, password: string): Promise<{ success: boolean; role?: any; token?: string; require2FA?: boolean; email?: string; message?: string; redirectUrl?: string }> {
    try {
        const trimmedEmail = email.trim().toLowerCase();
        const emp = await prisma.employee.findFirst({
            where: { email: trimmedEmail }
        });

        if (!emp) {
            return { success: false, role: "employee", message: "Invalid email or password" };
        }

        const isMatch = await bcrypt.compare(password, emp.password);
        if (!isMatch) {
            return { success: false, role: "employee", message: "Invalid email or password" };
        }

        const user = {
            id: emp.id,
            name: `${emp.firstName} ${emp.lastName}`.trim(),
            email: emp.email,
            password: emp.password,
            role: emp.role as any,
            clientId: emp.clientId,
            twoFactorEnabled: !!emp.twoFactorEnabled,
            organizationId: emp.organizationId,
        };

        // Check if user is super admin
        const userRoles = (user.role as string || "").split(",").map((r: string) => r.trim().toLowerCase());
        const isSuperAdmin = userRoles.includes("super_admin") || userRoles.includes("superadmin");

        // COORDINATOR FEATURE DISABLED: Block coordinator login
        if (userRoles.includes("coordinator")) {
            const nonCoordRoles = userRoles.filter((r: string) => r !== "coordinator");
            if (nonCoordRoles.length === 0) {
                return { success: false, role: "employee", message: "Coordinator accounts are currently disabled. Please contact your administrator." };
            }
        }
        const effectiveRole = userRoles.filter((r: string) => r !== "coordinator").join(",") || "employee";

        // Check if user has 2FA enabled
        if (user.twoFactorEnabled) {
            const otp = Math.floor(100000 + Math.random() * 900000).toString();
            const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

            await prisma.employee.update({
                where: { id: user.id },
                data: {
                    twoFactorOtp: otp,
                    twoFactorOtpExpires: expires,
                }
            });

            try {
                await sendTwoFactorOtpEmail(user.email, otp, user.name);
            } catch (mailErr: any) {
                console.error("Failed to send 2FA OTP email:", mailErr);
            }

            return {
                success: false,
                require2FA: true,
                email: user.email,
                message: "A 6-digit verification code has been sent to your email."
            };
        }

        // Tenant / Subdomain validation
        const currentTenantSlug = await getCurrentTenantSlug();
        let activeOrg: any = null;
        let subdomainRedirectUrl: string | undefined = undefined;

        if (currentTenantSlug) {
            activeOrg = await getOrganizationBySlug(currentTenantSlug);
            if (!activeOrg) {
                return { success: false, role: "employee", message: `Workspace '${currentTenantSlug}' not found.` };
            }

            // If user belongs to a different organization (and is not super_admin)
            if (user.organizationId && user.organizationId !== activeOrg.id && !isSuperAdmin) {
                return { 
                    success: false, 
                    role: "employee", 
                    message: `This account does not belong to the '${activeOrg.name}' workspace.` 
                };
            }
        } else {
            // Logging in on root domain
            // If user belongs to an organization (and is not super_admin), seamlessly prepare their subdomain redirect
            if (user.organizationId && !isSuperAdmin) {
                const userOrg = await prisma.organization.findUnique({
                    where: { id: user.organizationId },
                    select: { id: true, name: true, slug: true }
                });
                if (userOrg) {
                    activeOrg = userOrg;
                }
            }
        }

        const token = await signToken({
            id: user.id,
            email: user.email,
            role: effectiveRole,
            name: user.name,
            organizationId: user.organizationId || activeOrg?.id || null,
            organizationSlug: activeOrg?.slug || null
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1, // Persistent session (1 year)
            path: "/",
        });

        // If logging in on root domain and user belongs to an organization (and is not super_admin), redirect to their subdomain
        if (!currentTenantSlug && activeOrg?.slug && !isSuperAdmin) {
            const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
            const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
            const protocol = isLocal ? "http" : "https";
            const roles = effectiveRole.toLowerCase().split(",").map((r: string) => r.trim());
            let dest = "/employee";
            if (roles.includes("admin") || roles.includes("teamlead")) {
                dest = "/admin";
            } else if (roles.includes("client")) {
                dest = "/client";
            }
            subdomainRedirectUrl = `${protocol}://${activeOrg.slug}.${rootHost}/api/auth/sso-success?token=${encodeURIComponent(token)}&dest=${encodeURIComponent(dest)}`;
        }

        // Super Admin always routes to /superadmin
        let finalRedirectUrl = subdomainRedirectUrl;
        if (isSuperAdmin) {
            finalRedirectUrl = "/superadmin";
        }

        return { success: true, role: effectiveRole, token, redirectUrl: finalRedirectUrl };
    } catch (error) {
        console.error("Login error:", error);
        return { success: false, role: "employee", message: "An unexpected error occurred" };
    }
}

export async function verifyTwoFactorOtpAction(email: string, otp: string): Promise<{ success: boolean; role?: any; token?: string; message?: string }> {
    try {
        const trimmedEmail = email.trim().toLowerCase();
        const trimmedOtp = otp.trim();

        const employee = await prisma.employee.findFirst({
            where: { email: trimmedEmail }
        });

        if (!employee) {
            return { success: false, message: "User account not found." };
        }

        if (!employee.twoFactorOtp || employee.twoFactorOtp !== trimmedOtp) {
            return { success: false, message: "Invalid verification code." };
        }

        if (employee.twoFactorOtpExpires && employee.twoFactorOtpExpires < new Date()) {
            return { success: false, message: "Verification code has expired. Please request a new code." };
        }

        // Clear OTP
        await prisma.employee.update({
            where: { id: employee.id },
            data: {
                twoFactorOtp: null,
                twoFactorOtpExpires: null
            }
        });

        // COORDINATOR FEATURE DISABLED: Block coordinator login
        const empRoles = (employee.role || "").split(",").map(r => r.trim().toLowerCase());
        if (empRoles.includes("coordinator")) {
            const nonCoordRoles = empRoles.filter(r => r !== "coordinator");
            if (nonCoordRoles.length === 0) {
                return { success: false, message: "Coordinator accounts are currently disabled. Please contact your administrator." };
            }
        }
        const effectiveRole = empRoles.filter(r => r !== "coordinator").join(",") || "employee";

        const token = await signToken({
            id: employee.id,
            email: employee.email,
            role: effectiveRole,
            name: `${employee.firstName} ${employee.lastName}`.trim()
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1, // Persistent session (1 year)
            path: "/",
        });

        return { success: true, role: effectiveRole, token };
    } catch (error: any) {
        console.error("verifyTwoFactorOtpAction error:", error);
        return { success: false, message: error.message || "Failed to verify code." };
    }
}

export async function resendTwoFactorOtpAction(email: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
        const trimmedEmail = email.trim().toLowerCase();
        const employee = await prisma.employee.findFirst({
            where: { email: trimmedEmail }
        });

        if (!employee) {
            return { success: false, error: "User account not found." };
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.employee.update({
            where: { id: employee.id },
            data: {
                twoFactorOtp: otp,
                twoFactorOtpExpires: expires
            }
        });

        const name = `${employee.firstName} ${employee.lastName}`.trim() || employee.email;
        try {
            await sendTwoFactorOtpEmail(employee.email, otp, name);
        } catch (mailErr: any) {
            console.error("Failed to resend 2FA OTP email:", mailErr);
        }

        return { success: true, message: `A new verification code has been sent to ${employee.email}.` };
    } catch (err: any) {
        console.error("resendTwoFactorOtpAction error:", err);
        return { success: false, error: err.message || "Failed to resend verification code." };
    }
}

export async function syncSessionAction(token: string) {
    const session = await verifyToken(token);
    if (!session) {
        return { success: false, error: "Invalid token" };
    }
    const dbUser = await prisma.employee.findUnique({
        where: { id: session.id },
        select: { id: true }
    });
    if (!dbUser) {
        return { success: false, error: "User does not exist in database" };
    }

    const cookieStore = await cookies();
    cookieStore.set("auth_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 365 * 1, // Persistent session (1 year)
        path: "/",
    });
    return { success: true };
}

export async function logoutAction() {
    const cookieStore = await cookies();
    cookieStore.delete("auth_token");
    return { success: true };
}

export async function getCurrentUserAction() {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (!token) return null;
    const session = await verifyToken(token);
    if (!session) {
        cookieStore.delete("auth_token");
        return null;
    }

    try {
        const dbUser = await prisma.employee.findUnique({
            where: { id: session.id },
            select: { id: true, role: true, organizationId: true, firstName: true, lastName: true, email: true }
        });

        if (!dbUser) {
            console.warn(`getCurrentUserAction: User id ${session.id} not found in DB. Clearing stale cookie.`);
            cookieStore.delete("auth_token");
            return null;
        }

        return {
            ...session,
            name: `${dbUser.firstName} ${dbUser.lastName}`.trim(),
            role: dbUser.role || session.role,
            organizationId: dbUser.organizationId,
        };
    } catch (err) {
        console.error("getCurrentUserAction DB check error:", err);
        return session;
    }
}

// Mutations - TimeTracking
import { getDailyTime, clockIn, pauseTime, clockOut } from "@/lib/timetracking";

export async function getDailyTimeAction(employeeId: number, date: string) {
    try {
        return await getDailyTime(employeeId, date);
    } catch (err: any) {
        console.error("getDailyTime error:", err);
        return { error: err.message || "Failed to get time." };
    }
}

export async function clockInAction(employeeId: number, date: string) {
    try {
        return await clockIn(employeeId, date);
    } catch (err: any) {
        console.error("clockIn error:", err);
        return { error: err.message || "Failed to clock in." };
    }
}

export async function pauseTimeAction(employeeId: number, date: string) {
    try {
        return await pauseTime(employeeId, date);
    } catch (err: any) {
        console.error("pauseTime error:", err);
        return { error: err.message || "Failed to pause." };
    }
}

export async function clockOutAction(employeeId: number, date: string) {
    try {
        return await clockOut(employeeId, date);
    } catch (err: any) {
        console.error("clockOut error:", err);
        return { error: err.message || "Failed to clock out." };
    }
}

// Client Dashboard Specific Actions - COORDINATOR FEATURE COMMENTED OUT
export async function fetchClientCoordinatorsAction(clientId: number) {
    /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
    return await prisma.employee.findMany({
        where: {
            clientId,
            role: "coordinator"
        }
    });
    */
    return [];
}

export async function createClientCoordinatorAction(clientId: number, data: any) {
    /* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
    const token = crypto.randomUUID();
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    const created = await prisma.employee.create({
        data: {
            ...data,
            password: hashedPassword,
            role: "coordinator",
            clientId,
            setupToken: token,
            setupTokenExpires: expires
        }
    });

    try {
        const fullName = `${created.firstName || ""} ${created.lastName || ""}`.trim() || "New Coordinator";
        await sendSetupPasswordEmail(created.email, token, fullName);
    } catch (error) {
        console.error("Failed to send setup password email to coordinator:", error);
    }

    return created;
    */
    throw new Error("Coordinator functionality is currently disabled");
}

export async function fetchClientProjectsAction(clientId: number) {
    const projects = await prisma.project.findMany({
        where: { clientId },
        include: {
            coordinator: true,
            teamMembers: {
                select: { id: true }
            }
        }
    });
    return projects.map(p => ({
        ...p,
        status: p.status as any,
        teamMemberIds: p.teamMembers.map(m => m.id),
        coordinatorName: p.coordinator ? `${p.coordinator.firstName} ${p.coordinator.lastName}` : "Unassigned"
    }));
}

export async function fetchClientTasksAction(clientId: number) {
    const tasks = await prisma.task.findMany({
        where: {
            project: {
                clientId: clientId
            }
        },
        orderBy: {
            id: "desc"
        },
        include: {
            project: true,
            assignees: {
                select: { id: true, firstName: true, lastName: true }
            }
        }
    });
    return tasks.map(t => ({
        ...t,
        assigneeNames: t.assignees.map(a => `${a.firstName} ${a.lastName}`).join(", "),
        assigneeIds: t.assignees.map(a => a.id)
    }));
}

export async function fetchClientTimesheetsAction(clientId: number) {
    const clientProjects = await prisma.project.findMany({
        where: { clientId },
        select: { id: true }
    });
    const projectIds = clientProjects.map(p => p.id);

    const timesheets = await prisma.timesheet.findMany({
        include: {
            employee: true
        }
    });

    const tasks = await prisma.task.findMany({
        where: {
            projectId: { in: projectIds }
        },
        include: {
            assignees: {
                select: { id: true }
            }
        }
    });

    const filteredTimesheets = timesheets.filter(ts => {
        const tsEnd = new Date(ts.weekStart);
        tsEnd.setDate(tsEnd.getDate() + 6);
        tsEnd.setHours(23, 59, 59, 999);
        
        return tasks.some(task => 
            task.assignees.some(a => a.id === ts.employeeId) &&
            new Date(task.startDate) >= new Date(ts.weekStart) &&
            new Date(task.startDate) <= tsEnd
        );
    });

    return filteredTimesheets;
}


export async function createClientProjectAction(clientId: number, data: any) {
    const client = await prisma.client.findUnique({
        where: { id: clientId }
    });
    if (!client) throw new Error("Client not found");

    const code = data.code || await generateProjectCode();

    const created = await prisma.project.create({
        data: {
            name: data.name,
            code,
            clientId,
            clientName: client.name,
            coordinatorId: data.coordinatorId ? Number(data.coordinatorId) : null,
            startDate: data.startDate ? parseDate(data.startDate) : null,
            endDate: data.endDate ? parseDate(data.endDate) : null,
            description: data.description || null,
            status: data.status || "Active",
            billingType: data.billingType || "hourly",
            defaultBillingRate: data.defaultBillingRate || null,
            fixedCost: data.fixedCost || null,
            estimatedCost: data.estimatedCost || null,
        }
    });

    return {
        ...created,
        startDate: formatDate(created.startDate),
        endDate: formatDate(created.endDate),
    };
}

export async function updateClientProjectAction(id: number, data: any) {
    const updated = await prisma.project.update({
        where: { id },
        data: {
            name: data.name,
            coordinatorId: data.coordinatorId ? Number(data.coordinatorId) : null,
            startDate: data.startDate ? parseDate(data.startDate) : null,
            endDate: data.endDate ? parseDate(data.endDate) : null,
            description: data.description || null,
            status: data.status || "Active",
            billingType: data.billingType || "hourly",
            defaultBillingRate: data.defaultBillingRate || null,
            fixedCost: data.fixedCost || null,
            estimatedCost: data.estimatedCost || null,
        }
    });

    return {
        ...updated,
        startDate: formatDate(updated.startDate),
        endDate: formatDate(updated.endDate),
    };
}

import { getTaskComments, createTaskComment, updateTaskComment } from "@/lib/comments";

export async function fetchTaskDetailAction(taskId: number) {
    try {
        const task = await prisma.task.findUnique({
            where: { id: taskId },
            include: {
                assignees: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true,
                    }
                },
                project: {
                    select: {
                        id: true,
                        name: true,
                        teamLead: { select: { id: true, firstName: true, lastName: true } },
                        manager: { select: { id: true, firstName: true, lastName: true } },
                        coordinator: { select: { id: true, firstName: true, lastName: true } },
                        teamMembers: { select: { id: true, firstName: true, lastName: true } },
                    }
                }
            }
        });

        if (!task) return null;

        // Query all sibling task logs for this logical task (same projectId + same task name)
        const allTaskLogs = await prisma.task.findMany({
            where: {
                projectId: task.projectId,
                name: task.name,
            },
            select: { id: true, workedHours: true, startDate: true, createdAt: true }
        });

        // Sum worked hours across all task date logs for this task
        const totalWorkedHours = allTaskLogs.reduce((sum, t) => sum + (Number(t.workedHours) || 0), 0);

        // Find earliest start date among all task entries
        let earliestStartDate = task.startDate;
        for (const log of allTaskLogs) {
            const d = log.startDate || log.createdAt;
            if (d && (!earliestStartDate || d < earliestStartDate)) {
                earliestStartDate = d;
            }
        }

        return {
            ...task,
            status: task.status as TaskStatus,
            billingType: task.billingType as TaskBillingType,
            date: formatDate(earliestStartDate) || formatDate(task.startDate) || "",
            startDate: formatDate(earliestStartDate) || formatDate(task.startDate) || "",
            workedHours: totalWorkedHours,
            estimatedHours: task.estimatedHours ?? undefined,
            description: task.description ?? undefined,
            workDescription: task.workDescription ?? undefined,
            attachmentFileNames: (task.attachmentFileNames as string[]) || [],
            dueDate: formatDate(task.dueDate) ?? undefined,
            reportedTo: task.reportedTo ?? undefined,
            createdAt: task.createdAt ? (formatDate(task.createdAt) || task.createdAt.toISOString()) : (formatDate(task.startDate) || ""),
            assigneeIds: task.assignees.map((a) => a.id),
            assignees: task.assignees.map((a) => ({
                id: a.id,
                name: `${a.firstName} ${a.lastName}`,
                email: a.email,
                role: a.role,
            })),
            project: {
                id: task.project.id,
                name: task.project.name,
                members: Array.from(new Map([
                    task.project.teamLead,
                    task.project.manager,
                    task.project.coordinator,
                    ...task.project.teamMembers
                ].filter((m): m is NonNullable<typeof m> => !!m).map((m) => [m.id, { id: m.id, name: `${m.firstName} ${m.lastName}` }])).values()),
            }
        };
    } catch (err: any) {
        console.error("fetchTaskDetail error:", err);
        throw new Error(err.message || "Failed to fetch task details.");
    }
}

export async function fetchTaskCommentsAction(taskId: number) {
    try {
        return await getTaskComments(taskId);
    } catch (err: any) {
        console.error("fetchTaskComments error:", err);
        throw new Error(err.message || "Failed to fetch task comments.");
    }
}

export async function addTaskCommentAction(taskId: number, content: string, attachmentFileNames: string[], replyToId?: number | null) {
    try {
        const user = await getCurrentUserAction();
        if (!user) throw new Error("Unauthorized");

        const comment = await createTaskComment(taskId, user.id, content, attachmentFileNames, replyToId);

        const attachmentMsg = attachmentFileNames.length > 0 ? ` (with ${attachmentFileNames.length} file attachment(s))` : "";
        const detailsText = content.trim() 
            ? `${content.length > 60 ? `${content.substring(0, 60)}...` : content}${attachmentMsg}`
            : `Added ${attachmentFileNames.length} file(s) to discussion`;

        await logTaskActivityAction(
            taskId,
            user.name || "User",
            "COMMENT_ADDED",
            detailsText
        );

        // Fetch task assignees and project members
        const task = await prisma.task.findUnique({
            where: { id: taskId },
            include: {
                assignees: {
                    select: { id: true, firstName: true, lastName: true, email: true }
                },
                project: {
                    include: {
                        teamLead: true,
                        manager: true,
                        coordinator: true,
                        teamMembers: true,
                    }
                }
            }
        });

        if (task) {
            const taggedUserIds = new Set<number>();

            if (task.project) {
                const project = task.project;
                const members = [
                    project.teamLead,
                    project.manager,
                    project.coordinator,
                    ...project.teamMembers
                ].filter((m): m is NonNullable<typeof m> => !!m);

                // De-duplicate members by ID
                const uniqueMembers = Array.from(new Map(members.map((m) => [m.id, m])).values());

                // Check if anyone was tagged. Tagging is represented as @[User Name]
                for (const member of uniqueMembers) {
                    // Skip notifying the author of the comment themselves
                    if (member.id === user.id) continue;

                    // Match @[First Last] or @FirstLast or @[First_Last]
                    const mentionString = `@${member.firstName} ${member.lastName}`;
                    const mentionStringNoSpace = `@${member.firstName}${member.lastName}`;
                    
                    // Case-insensitive check
                    if (
                        content.toLowerCase().includes(mentionString.toLowerCase()) ||
                        content.toLowerCase().includes(mentionStringNoSpace.toLowerCase())
                    ) {
                        taggedUserIds.add(member.id);
                        await addNotification(
                            member.id,
                            `${user.name} tagged you in task: ${task.name}`
                        );

                        // Send email notification to the tagged person
                        if (member.email) {
                            try {
                                const { sendTaskMentionEmail } = await import("@/lib/mail");
                                await sendTaskMentionEmail({
                                    email: member.email,
                                    recipientName: `${member.firstName} ${member.lastName}`,
                                    taskName: task.name,
                                    projectName: task.projectName,
                                    taggedBy: user.name,
                                    commentContent: content,
                                });
                            } catch (emailErr) {
                                console.error(`Failed to send mention email to ${member.email}:`, emailErr);
                            }
                        }
                    }
                }
            }

            // In-app discussion notification to all other relevant users (assignees, project members, previous commenters, admins)
            try {
                const discussionRecipients = new Set<number>();
                
                // 1. Task assignees
                (task.assignees || []).forEach(a => discussionRecipients.add(a.id));

                // 2. Project leaders & members
                if (task.project) {
                    if (task.project.managerId) discussionRecipients.add(task.project.managerId);
                    // if (task.project.coordinatorId) discussionRecipients.add(task.project.coordinatorId); // COORDINATOR FEATURE COMMENTED OUT
                    if (task.project.teamLeadId) discussionRecipients.add(task.project.teamLeadId);
                    (task.project.teamMembers || []).forEach(m => discussionRecipients.add(m.id));
                }

                // 3. Previous commenters on this task
                const prevComments = await prisma.taskComment.findMany({
                    where: { taskId },
                    select: { authorId: true }
                });
                prevComments.forEach(c => discussionRecipients.add(c.authorId));

                // 4. Admin user IDs
                const adminIds = await getAdminUserIds();
                adminIds.forEach(aId => discussionRecipients.add(aId));

                // Exclude author and users who were already notified via tag
                discussionRecipients.delete(user.id);
                taggedUserIds.forEach(id => discussionRecipients.delete(id));

                const preview = content.trim().length > 60 ? `${content.trim().substring(0, 60)}...` : content.trim();
                const discussionMsg = preview
                    ? `${user.name} commented on task "${task.name}": "${preview}"`
                    : `${user.name} added a discussion to task "${task.name}".`;

                if (discussionRecipients.size > 0) {
                    await addNotifications(Array.from(discussionRecipients), discussionMsg);
                }
            } catch (discNotifErr) {
                console.error("Failed to send in-app discussion notification:", discNotifErr);
            }
        }

        revalidatePath(`/admin/tasks/${taskId}`);
        revalidatePath(`/employee/tasks/${taskId}`);
        revalidatePath(`/coordinator/tasks/${taskId}`);

        return comment;
    } catch (err: any) {
        console.error("addTaskComment error:", err);
        throw new Error(err.message || "Failed to add comment.");
    }
}

export async function editTaskCommentAction(commentId: number, content: string) {
    try {
        const user = await getCurrentUserAction();
        if (!user) throw new Error("Unauthorized");

        const existing = await prisma.taskComment.findUnique({
            where: { id: commentId }
        });

        if (!existing) {
            throw new Error("Comment not found.");
        }

        if (existing.authorId !== user.id) {
            throw new Error("You can only edit your own comments.");
        }

        const elapsed = Date.now() - existing.createdAt.getTime();
        const oneHour = 60 * 60 * 1000;
        if (elapsed > oneHour) {
            throw new Error("Comments can only be edited within 1 hour of creation.");
        }

        const updated = await updateTaskComment(commentId, content);

        revalidatePath(`/admin/tasks/${existing.taskId}`);
        revalidatePath(`/employee/tasks/${existing.taskId}`);
        revalidatePath(`/coordinator/tasks/${existing.taskId}`);

        return updated;
    } catch (err: any) {
        console.error("editTaskComment error:", err);
        throw new Error(err.message || "Failed to edit comment.");
    }
}

export async function logTaskActivityAction(taskId: number, userName: string, action: string, details: string) {
    try {
        if (!prisma.taskActivity) {
            console.warn("prisma.taskActivity is undefined. Next.js server needs to be restarted to load the new Prisma client typings.");
            return;
        }

        // Deduplication guard: prevent logging duplicate activity for the same logical task within 5 seconds
        const task = await prisma.task.findUnique({
            where: { id: taskId },
            select: { projectId: true, name: true }
        });

        if (task) {
            const fiveSecondsAgo = new Date(Date.now() - 5000);
            const recentDuplicate = await prisma.taskActivity.findFirst({
                where: {
                    task: {
                        projectId: task.projectId,
                        name: task.name
                    },
                    userName,
                    action,
                    details,
                    createdAt: { gte: fiveSecondsAgo }
                }
            });

            if (recentDuplicate) {
                return recentDuplicate;
            }
        }

        return await prisma.taskActivity.create({
            data: {
                taskId,
                userName,
                action,
                details
            }
        });
    } catch (err: any) {
        console.error("logTaskActivityAction error:", err);
    }
}

export async function fetchTaskActivitiesAction(projectId: number, taskName: string) {
    try {
        if (!prisma.taskActivity) {
            console.warn("prisma.taskActivity is undefined. Next.js server needs to be restarted to load the new Prisma client typings.");
            return [];
        }
        const activities = await prisma.taskActivity.findMany({
            where: {
                task: {
                    projectId,
                    name: taskName
                }
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        // Deduplicate activities that have the same userName, action, details, and were created within 10 seconds of each other
        const deduped: typeof activities = [];
        for (const act of activities) {
            const isDup = deduped.some(d => 
                d.userName === act.userName &&
                d.action === act.action &&
                d.details === act.details &&
                Math.abs(d.createdAt.getTime() - act.createdAt.getTime()) < 10000
            );
            if (!isDup) {
                deduped.push(act);
            }
        }

        return deduped.map(act => ({
            id: act.id,
            taskId: act.taskId,
            userName: act.userName,
            action: act.action,
            details: act.details,
            createdAt: act.createdAt.toISOString()
        }));
    } catch (err: any) {
        console.error("fetchTaskActivitiesAction error:", err);
        throw new Error(err.message || "Failed to fetch task activity logs.");
    }
}

export async function markCommentsAsSeenAction(taskId: number, commentIds: number[]) {
    try {
        const user = await getCurrentUserAction();
        if (!user) throw new Error("Unauthorized");

        // Batch update seenBy field
        for (const commentId of commentIds) {
            const comment = await prisma.taskComment.findUnique({
                where: { id: commentId },
            });
            if (!comment) continue;

            let seenList: number[] = [];
            try {
                seenList = (comment.seenBy as number[]) || [];
            } catch (e) {
                seenList = [];
            }

            if (!seenList.includes(user.id)) {
                const updatedList = [...seenList, user.id];
                await prisma.taskComment.update({
                    where: { id: commentId },
                    data: {
                        seenBy: updatedList,
                    },
                });
            }
        }

        revalidatePath(`/admin/tasks/${taskId}`);
        revalidatePath(`/employee/tasks/${taskId}`);
        revalidatePath(`/coordinator/tasks/${taskId}`);

        return { success: true };
    } catch (err: any) {
        console.error("markCommentsAsSeenAction error:", err);
        throw new Error(err.message || "Failed to mark comments as seen.");
    }
}

export async function toggleCommentReactionAction(commentId: number, emoji: string) {
    try {
        const user = await getCurrentUserAction();
        if (!user) throw new Error("Unauthorized");

        const comment = await prisma.taskComment.findUnique({
            where: { id: commentId },
        });
        if (!comment) throw new Error("Comment not found");

        let reactions: { userId: number; userName: string; emoji: string }[] = [];
        try {
            reactions = (comment.reactions as any) || [];
        } catch (e) {
            reactions = [];
        }

        const existingIdx = reactions.findIndex((r) => r.userId === user.id);
        if (existingIdx > -1) {
            const existingReaction = reactions[existingIdx];
            if (existingReaction.emoji === emoji) {
                // Toggle off
                reactions.splice(existingIdx, 1);
            } else {
                // Replace emoji
                reactions[existingIdx] = {
                    userId: user.id,
                    userName: user.name || "User",
                    emoji,
                };
            }
        } else {
            // Add new reaction
            reactions.push({
                userId: user.id,
                userName: user.name || "User",
                emoji,
            });
        }

        await prisma.taskComment.update({
            where: { id: commentId },
            data: {
                reactions,
            },
        });

        revalidatePath(`/admin/tasks/${comment.taskId}`);
        revalidatePath(`/employee/tasks/${comment.taskId}`);
        revalidatePath(`/coordinator/tasks/${comment.taskId}`);

        return { success: true };
    } catch (err: any) {
        console.error("toggleCommentReactionAction error:", err);
        throw new Error(err.message || "Failed to toggle comment reaction.");
    }
}

// --- MICROSOFT TEAMS INTEGRATION ACTIONS ---
import { generatePairingCode, getEmployeeTeamsStatus, unlinkTeamsAccount } from "@/lib/teams-bot";

export async function getTeamsStatusAction() {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { error: "Unauthorized" };
        const status = await getEmployeeTeamsStatus(user.id);
        return { success: true, ...status };
    } catch (err: any) {
        console.error("getTeamsStatusAction error:", err);
        return { error: err.message || "Failed to get Teams status." };
    }
}

export async function generateTeamsPairingCodeAction() {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { error: "Unauthorized" };
        const code = await generatePairingCode(user.id);
        return { success: true, code, expiresInMinutes: 15 };
    } catch (err: any) {
        console.error("generateTeamsPairingCodeAction error:", err);
        return { error: err.message || "Failed to generate pairing code." };
    }
}

export async function unlinkTeamsAction() {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { error: "Unauthorized" };
        
        const existing = await prisma.teamsIntegration.findUnique({
            where: { employeeId: user.id }
        });

        if (existing) {
            await prisma.teamsIntegration.delete({
                where: { employeeId: user.id }
            });
        }

        return { success: true };
    } catch (err: any) {
        console.error("unlinkTeamsAction error:", err);
        return { error: err.message || "Failed to unlink Teams account." };
    }
}

// --- TASK QUEUE REJECTION, VIEW TRACKING & AUDIT REPORT ACTIONS ---

export async function recordTaskViewAction(taskId: number) {
    try {
        const user = await getCurrentUserAction();
        if (!user) return;
        const userName = user.name || "Unknown User";

        const task = await prisma.task.findUnique({
            where: { id: taskId },
            select: { id: true, projectId: true, name: true }
        });
        if (!task) return;

        // Deduplication: prevent multiple SEEN logs within 1 hour for the same task and user
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const recentSeen = await prisma.taskActivity.findFirst({
            where: {
                task: {
                    projectId: task.projectId,
                    name: task.name
                },
                userName,
                action: "SEEN",
                createdAt: { gte: oneHourAgo }
            }
        });

        if (!recentSeen) {
            await prisma.taskActivity.create({
                data: {
                    taskId,
                    userName,
                    action: "SEEN",
                    details: "Viewed task details"
                }
            });
        }
    } catch (err: any) {
        console.error("recordTaskViewAction error:", err);
    }
}

export async function rejectTaskQueueAction(taskId: number, reason?: string) {
    try {
        const user = await getCurrentUserAction();
        if (!user) throw new Error("Unauthorized");
        const userName = user.name || "Employee";

        const task = await prisma.task.findUnique({
            where: { id: taskId },
            select: { id: true, projectId: true, name: true }
        });
        if (!task) throw new Error("Task not found");

        const details = reason && reason.trim()
            ? `Rejected task from Task Queue (Reason: "${reason.trim()}")`
            : "Rejected task from Task Queue";

        await prisma.taskActivity.create({
            data: {
                taskId,
                userName,
                action: "REJECTED",
                details
            }
        });

        revalidatePath("/employee/queue");
        revalidatePath("/admin/queue");
        revalidatePath("/admin/reports/task-queue");
        revalidatePath("/admin/tasks");

        return { success: true };
    } catch (err: any) {
        console.error("rejectTaskQueueAction error:", err);
        throw new Error(err.message || "Failed to reject task");
    }
}

export async function fetchRejectedTaskKeysForUserAction() {
    try {
        const user = await getCurrentUserAction();
        if (!user) return [];
        const userName = user.name || "";

        const rejectedActivities = await prisma.taskActivity.findMany({
            where: {
                userName,
                action: "REJECTED"
            },
            include: {
                task: {
                    select: { projectId: true, name: true, id: true }
                }
            }
        });

        const keys = new Set<string>();
        for (const act of rejectedActivities) {
            if (act.task) {
                keys.add(`${act.task.projectId}-${act.task.name}`);
            }
        }
        return Array.from(keys);
    } catch (err: any) {
        console.error("fetchRejectedTaskKeysForUserAction error:", err);
        return [];
    }
}

export async function fetchQueueAuditReportAction() {
    try {
        const tenant = await getSessionTenant();
        const where: any = {};
        if (tenant.organizationId) {
            where.organizationId = tenant.organizationId;
        }

        const allTasks = await prisma.task.findMany({
            where,
            include: {
                project: {
                    select: { id: true, name: true, code: true }
                },
                assignees: {
                    select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true }
                },
                activities: {
                    orderBy: { createdAt: "desc" }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        const taskMap = new Map<string, typeof allTasks[0] & { allActivities: any[] }>();

        for (const t of allTasks) {
            const key = `${t.projectId}-${t.name}`;
            if (!taskMap.has(key)) {
                taskMap.set(key, {
                    ...t,
                    allActivities: [...t.activities]
                });
            } else {
                const existing = taskMap.get(key)!;
                existing.allActivities.push(...t.activities);
            }
        }

        const queueTasks = Array.from(taskMap.values()).filter(task => {
            const hasQueueActivity = task.allActivities.some(a => a.action === "CLAIMED" || a.action === "REJECTED");
            const isCurrentlyUnassigned = task.assignees.length === 0;
            return isCurrentlyUnassigned || hasQueueActivity;
        });

        const reports = queueTasks.map(task => {
            const activities = task.allActivities;

            // Claimed info
            const claimAct = activities.find(a => a.action === "CLAIMED");
            const claimUser = claimAct ? claimAct.userName : (task.assignees.length > 0 ? `${task.assignees[0].firstName} ${task.assignees[0].lastName}`.trim() : null);
            const claimDate = claimAct ? claimAct.createdAt.toISOString() : null;

            // Seen info
            const seenMap = new Map<string, { userName: string; seenAt: string; count: number }>();
            activities.filter(a => a.action === "SEEN").forEach(a => {
                if (!seenMap.has(a.userName)) {
                    seenMap.set(a.userName, { userName: a.userName, seenAt: a.createdAt.toISOString(), count: 1 });
                } else {
                    seenMap.get(a.userName)!.count += 1;
                }
            });
            const seenBy = Array.from(seenMap.values());

            // Rejected info
            const rejectMap = new Map<string, { userName: string; rejectedAt: string; reason?: string }>();
            activities.filter(a => a.action === "REJECTED").forEach(a => {
                if (!rejectMap.has(a.userName)) {
                    let reason = "";
                    const match = a.details.match(/Reason:\s*"(.*?)"/i);
                    if (match && match[1]) {
                        reason = match[1];
                    }
                    rejectMap.set(a.userName, {
                        userName: a.userName,
                        rejectedAt: a.createdAt.toISOString(),
                        reason: reason || undefined
                    });
                }
            });
            const rejectedBy = Array.from(rejectMap.values());

            return {
                id: task.id,
                projectId: task.projectId,
                projectName: task.project?.name || task.projectName,
                projectCode: task.project?.code || "",
                name: task.name,
                description: task.description || "",
                status: task.status,
                priority: task.priority,
                billingType: task.billingType,
                startDate: task.startDate ? (formatDate(task.startDate) || "") : null,
                dueDate: task.dueDate ? (formatDate(task.dueDate) || "") : null,
                createdAt: task.createdAt.toISOString(),
                assignees: task.assignees.map(a => ({
                    id: a.id,
                    name: `${a.firstName} ${a.lastName}`.trim(),
                    email: a.email,
                    avatarUrl: a.avatarUrl
                })),
                claimedBy: claimUser ? { userName: claimUser, claimedAt: claimDate } : null,
                seenBy,
                rejectedBy,
                totalActivitiesCount: activities.length
            };
        });

        return reports;
    } catch (err: any) {
        console.error("fetchQueueAuditReportAction error:", err);
        throw new Error(err.message || "Failed to fetch queue audit report");
    }
}

export async function fetchTaskQueueCountAction(employeeId?: number): Promise<number> {
    try {
        const tenant = await getSessionTenant();
        const where: any = {
            assignees: {
                none: {}
            }
        };
        if (tenant.organizationId) {
            where.organizationId = tenant.organizationId;
        }

        const unassignedTasks = await prisma.task.findMany({
            where,
            select: {
                id: true,
                projectId: true,
                name: true,
            }
        });

        let rejectedKeys = new Set<string>();
        let targetEmployeeId = employeeId;
        if (!targetEmployeeId) {
            const user = await getCurrentUserAction();
            if (user && user.role.split(",").includes("employee") && !user.role.split(",").includes("admin")) {
                targetEmployeeId = user.id;
            }
        }

        if (targetEmployeeId) {
            const employee = await prisma.employee.findUnique({
                where: { id: targetEmployeeId },
                select: { firstName: true, lastName: true }
            });
            if (employee) {
                const userName = `${employee.firstName || ""} ${employee.lastName || ""}`.trim();
                const rejectedActivities = await prisma.taskActivity.findMany({
                    where: {
                        userName,
                        action: "REJECTED"
                    },
                    include: {
                        task: {
                            select: { projectId: true, name: true }
                        }
                    }
                });
                for (const act of rejectedActivities) {
                    if (act.task) {
                        rejectedKeys.add(`${act.task.projectId}-${act.task.name}`);
                    }
                }
            }
        }

        const distinctQueueKeys = new Set<string>();
        for (const t of unassignedTasks) {
            const key = `${t.projectId}-${t.name}`;
            if (!rejectedKeys.has(key)) {
                distinctQueueKeys.add(key);
            }
        }

        return distinctQueueKeys.size;
    } catch (err: any) {
        console.error("fetchTaskQueueCountAction error:", err);
        return 0;
    }
}

export type AllDetailsReportItem = {
    id: number;
    name: string;
    description: string;
    workDescription: string;
    status: string;
    priority: string;
    billingType: string;
    workedHours: number;
    estimatedHours: number;
    startDate: string;
    dueDate: string;
    createdAt: string;
    updatedAt: string;
    reportedTo: string;

    projectId: number;
    projectName: string;
    projectCode: string;
    projectBillingType: string;
    projectStatus: string;

    clientId: number;
    clientName: string;
    clientEmail: string;
    clientStatus: string;

    coordinator: { id: number; name: string; email: string } | null;
    manager: { id: number; name: string; email: string } | null;
    teamLead: { id: number; name: string; email: string } | null;

    assignees: { id: number; name: string; email: string; avatarUrl?: string | null; department?: string | null }[];

    isQueueTask: boolean;
    claimedBy: { userName: string; claimedAt: string } | null;
    seenCount: number;
    rejectedCount: number;
    lastRejectionReason: string | null;
};

export async function fetchAllDetailsReportAction() {
    try {
        const tenant = await getSessionTenant();
        const orgWhere = tenant.organizationId ? { organizationId: tenant.organizationId } : {};

        const [tasks, projects, clients, employees, departments] = await Promise.all([
            prisma.task.findMany({
                where: orgWhere,
                include: {
                    project: {
                        include: {
                            client: true,
                            coordinator: {
                                select: { id: true, firstName: true, lastName: true, email: true }
                            },
                            manager: {
                                select: { id: true, firstName: true, lastName: true, email: true }
                            },
                            teamLead: {
                                select: { id: true, firstName: true, lastName: true, email: true }
                            }
                        }
                    },
                    assignees: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            email: true,
                            avatarUrl: true,
                            department: true,
                            departmentId: true,
                            role: true,
                            dept: { select: { id: true, name: true } }
                        }
                    },
                    activities: {
                        orderBy: { createdAt: "desc" }
                    }
                },
                orderBy: { id: "desc" }
            }),
            prisma.project.findMany({
                where: orgWhere,
                select: { id: true, name: true, code: true, status: true, billingType: true, clientId: true, clientName: true }
            }),
            prisma.client.findMany({
                where: orgWhere,
                select: { id: true, name: true, status: true, email: true }
            }),
            prisma.employee.findMany({
                where: orgWhere,
                select: { id: true, firstName: true, lastName: true, email: true, role: true, department: true, departmentId: true, avatarUrl: true, clientId: true }
            }),
            prisma.department.findMany({
                where: orgWhere,
                select: { id: true, name: true }
            })
        ]);

        const mappedTasks: AllDetailsReportItem[] = tasks.map(t => {
            const activities = t.activities || [];
            const claimAct = activities.find(a => a.action === "CLAIMED");
            const claimUser = claimAct ? claimAct.userName : (t.assignees.length > 0 ? `${t.assignees[0].firstName} ${t.assignees[0].lastName}`.trim() : null);
            const claimDate = claimAct ? claimAct.createdAt.toISOString() : null;

            const seenActs = activities.filter(a => a.action === "SEEN");
            const rejectActs = activities.filter(a => a.action === "REJECTED");
            let lastRejectionReason: string | null = null;
            if (rejectActs.length > 0) {
                const match = rejectActs[0].details.match(/Reason:\s*"(.*?)"/i);
                if (match && match[1]) {
                    lastRejectionReason = match[1];
                } else {
                    lastRejectionReason = rejectActs[0].details;
                }
            }

            const isQueueTask = t.assignees.length === 0 || activities.some(a => a.action === "CLAIMED" || a.action === "REJECTED");

            const coordinator = t.project?.coordinator ? {
                id: t.project.coordinator.id,
                name: `${t.project.coordinator.firstName} ${t.project.coordinator.lastName}`.trim(),
                email: t.project.coordinator.email
            } : null;

            const manager = t.project?.manager ? {
                id: t.project.manager.id,
                name: `${t.project.manager.firstName} ${t.project.manager.lastName}`.trim(),
                email: t.project.manager.email
            } : null;

            const teamLead = t.project?.teamLead ? {
                id: t.project.teamLead.id,
                name: `${t.project.teamLead.firstName} ${t.project.teamLead.lastName}`.trim(),
                email: t.project.teamLead.email
            } : null;

            const assignees = t.assignees.map(a => ({
                id: a.id,
                name: `${a.firstName} ${a.lastName}`.trim(),
                email: a.email,
                avatarUrl: a.avatarUrl,
                department: a.dept?.name || a.department || ""
            }));

            const formatDateStr = (d: any) => {
                if (!d) return "";
                if (d instanceof Date) return d.toISOString().split("T")[0];
                return String(d).split("T")[0];
            };

            return {
                id: t.id,
                name: t.name,
                description: t.description || "",
                workDescription: t.workDescription || "",
                status: t.status,
                priority: t.priority || "Medium",
                billingType: t.billingType || "billable",
                workedHours: Number(t.workedHours) || 0,
                estimatedHours: Number(t.estimatedHours) || 0,
                startDate: formatDateStr(t.startDate),
                dueDate: formatDateStr(t.dueDate),
                createdAt: t.createdAt ? t.createdAt.toISOString() : "",
                updatedAt: t.updatedAt ? t.updatedAt.toISOString() : "",
                reportedTo: t.reportedTo || "",

                projectId: t.projectId,
                projectName: t.projectName || t.project?.name || "",
                projectCode: t.project?.code || "",
                projectBillingType: t.project?.billingType || "hourly",
                projectStatus: t.project?.status || "Active",

                clientId: t.project?.clientId || 0,
                clientName: t.project?.clientName || t.project?.client?.name || "",
                clientEmail: t.project?.client?.email || "",
                clientStatus: t.project?.client?.status || "Active",

                coordinator,
                manager,
                teamLead,

                assignees,

                isQueueTask,
                claimedBy: claimUser ? { userName: claimUser, claimedAt: claimDate || "" } : null,
                seenCount: seenActs.length,
                rejectedCount: rejectActs.length,
                lastRejectionReason
            };
        });

        // Unique options for filters - separated strictly by role/type
        const filterOptions = {
            clients: clients.map(c => ({ id: c.id, name: c.name, status: c.status })),
            projects: projects.map(p => ({ id: p.id, name: p.name, code: p.code, status: p.status, billingType: p.billingType, clientId: p.clientId })),
            employees: employees
                .filter(e => {
                    const r = (e.role || "").toLowerCase();
                    const isClient = r.includes("client") || !!e.clientId;
                    const isCoordinator = r.includes("coordinator");
                    const isAdmin = r.includes("admin") && !r.includes("employee");
                    return !isClient && !isCoordinator && !isAdmin;
                })
                .map(e => ({
                    id: e.id,
                    name: `${e.firstName} ${e.lastName}`.trim(),
                    email: e.email,
                    role: e.role,
                    avatarUrl: e.avatarUrl,
                    department: e.department || "",
                    departmentId: e.departmentId
                })),
            admins: employees
                .filter(e => {
                    const r = (e.role || "").toLowerCase();
                    return r.includes("admin");
                })
                .map(e => ({
                    id: e.id,
                    name: `${e.firstName} ${e.lastName}`.trim(),
                    email: e.email,
                    role: e.role,
                    department: e.department || ""
                })),
            coordinators: employees
                .filter(e => {
                    const r = (e.role || "").toLowerCase();
                    return r.includes("coordinator");
                })
                .map(e => ({
                    id: e.id,
                    name: `${e.firstName} ${e.lastName}`.trim(),
                    email: e.email,
                    role: e.role
                })),
            managers: employees
                .filter(e => {
                    const r = (e.role || "").toLowerCase();
                    return r.includes("manager") || r.includes("admin");
                })
                .map(e => ({
                    id: e.id,
                    name: `${e.firstName} ${e.lastName}`.trim(),
                    email: e.email,
                    role: e.role
                })),
            teamLeads: employees
                .filter(e => {
                    const r = (e.role || "").toLowerCase();
                    return r.includes("lead") || r.includes("teamlead");
                })
                .map(e => ({
                    id: e.id,
                    name: `${e.firstName} ${e.lastName}`.trim(),
                    email: e.email,
                    role: e.role
                })),
            departments: departments.map(d => ({ id: d.id, name: d.name }))
        };

        return {
            items: mappedTasks,
            filterOptions
        };
    } catch (err: any) {
        console.error("fetchAllDetailsReportAction error:", err);
        throw new Error(err.message || "Failed to fetch all details report");
    }
}

// ==========================================
// Organization & Multi-Tenancy Actions
// ==========================================

export async function getTenantContextAction(): Promise<{
    isSubdomain: boolean;
    slug: string | null;
    organization: {
        id: string;
        name: string;
        slug: string;
        logoUrl: string | null;
        domain: string | null;
        hasMicrosoftSSO: boolean;
    } | null;
}> {
    const slug = await getCurrentTenantSlug();
    if (!slug) {
        return { isSubdomain: false, slug: null, organization: null };
    }

    const org = await getOrganizationBySlug(slug);
    if (!org) {
        return { isSubdomain: true, slug, organization: null };
    }

    return {
        isSubdomain: true,
        slug,
        organization: {
            id: org.id,
            name: org.name,
            slug: org.slug,
            logoUrl: org.logoUrl,
            domain: org.domain,
            hasMicrosoftSSO: !!org.microsoftTenantId,
        },
    };
}

export async function checkSlugAvailabilityAction(slug: string): Promise<{ available: boolean; message?: string }> {
    const cleaned = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
    if (!cleaned || cleaned.length < 3) {
        return { available: false, message: "Subdomain must be at least 3 characters long." };
    }
    if (RESERVED_SLUGS.has(cleaned)) {
        return { available: false, message: "This subdomain name is reserved." };
    }
    const existing = await prisma.organization.findUnique({
        where: { slug: cleaned },
        select: { id: true }
    });
    if (existing) {
        return { available: false, message: "This subdomain is already taken." };
    }
    return { available: true };
}

export async function findOrganizationByDomainOrSlugAction(query: string): Promise<{
    found: boolean;
    slug?: string;
    name?: string;
    message?: string;
}> {
    const cleanQuery = query.toLowerCase().trim();
    if (!cleanQuery) {
        return { found: false, message: "Please enter your organization slug or email domain." };
    }

    // Try finding by slug first
    let org = await prisma.organization.findUnique({
        where: { slug: cleanQuery },
        select: { slug: true, name: true }
    });

    // Try finding by email domain (e.g. user entered "techforbs.com" or "user@techforbs.com")
    if (!org) {
        const domain = cleanQuery.includes("@") ? cleanQuery.split("@")[1] : cleanQuery;
        org = await prisma.organization.findFirst({
            where: { domain },
            select: { slug: true, name: true }
        });
    }

    if (!org) {
        return { found: false, message: "No organization workspace found matching that name or domain." };
    }

    return { found: true, slug: org.slug, name: org.name };
}

export async function registerOrganizationAction(data: {
    name: string;
    slug: string;
    phone?: string;
    domain?: string;
    adminFirstName: string;
    adminLastName: string;
    adminEmail: string;
    adminPassword?: string;
}): Promise<{ success: boolean; slug?: string; redirectUrl?: string; token?: string; message: string }> {
    try {
        const cleanedSlug = data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
        const availability = await checkSlugAvailabilityAction(cleanedSlug);
        if (!availability.available) {
            return { success: false, message: availability.message || "Subdomain is not available." };
        }

        const email = data.adminEmail.trim().toLowerCase();
        const existingUser = await prisma.employee.findUnique({
            where: { email },
            select: { id: true, organizationId: true }
        });

        if (existingUser && existingUser.organizationId !== null) {
            return { success: false, message: "An account with this email address already belongs to another organization." };
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(data.adminPassword || "Password@123", salt);

        // Transaction to ensure atomicity
        const result = await prisma.$transaction(async (tx) => {
            const trialDays = 14;
            const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);

            const org = await tx.organization.create({
                data: {
                    name: data.name.trim(),
                    slug: cleanedSlug,
                    domain: data.domain?.trim().toLowerCase() || null,
                    status: "ACTIVE",
                    subscriptionPlan: "TRIAL",
                    subscriptionStatus: "TRIALING",
                    trialEndsAt,
                    subscriptionStartedAt: new Date(),
                    maxSeats: 999999,
                    lastTrialNotificationDay: 0,
                }
            });

            // Default Administration Department
            const adminDept = await tx.department.create({
                data: {
                    name: "Administration",
                    description: "Executive and Administrative Management",
                    organizationId: org.id,
                }
            });

            // Initial Admin Employee (link if exists from test data, or create fresh)
            let adminUser;
            if (existingUser) {
                adminUser = await tx.employee.update({
                    where: { id: existingUser.id },
                    data: {
                        organizationId: org.id,
                        role: "admin",
                        departmentId: adminDept.id,
                        department: "Administration",
                        phone: data.phone?.trim() || null,
                        ...(data.adminPassword ? { password: hashedPassword } : {}),
                    }
                });
            } else {
                adminUser = await tx.employee.create({
                    data: {
                        firstName: data.adminFirstName.trim(),
                        lastName: data.adminLastName.trim(),
                        email,
                        password: hashedPassword,
                        role: "admin",
                        phone: data.phone?.trim() || null,
                        organizationId: org.id,
                        departmentId: adminDept.id,
                        department: "Administration",
                        workType: "standard",
                        billingType: "monthly",
                        authProvider: "LOCAL",
                    }
                });
            }

            return { org, adminUser };
        });

        // Generate immediate auth token for seamless sign-in
        const token = await signToken({
            id: result.adminUser.id,
            email: result.adminUser.email,
            role: "admin",
            name: `${result.adminUser.firstName} ${result.adminUser.lastName}`.trim(),
            organizationId: result.org.id,
            organizationSlug: result.org.slug,
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1,
            path: "/",
        });

        const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
        const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
        const protocol = isLocal ? "http" : "https";
        const redirectUrl = `${protocol}://${result.org.slug}.${rootHost}/api/auth/sso-success?token=${encodeURIComponent(token)}&dest=${encodeURIComponent("/admin")}`;

        return {
            success: true,
            slug: result.org.slug,
            redirectUrl,
            token,
            message: `Organization '${result.org.name}' created successfully!`
        };
    } catch (err: any) {
        console.error("registerOrganizationAction error:", err);
        return { success: false, message: err.message || "Failed to create organization." };
    }
}

// --- TEAM INVITATION ACTIONS ---
export async function sendTeamInviteAction(data: {
    emails: string[];
    role?: string;
    departmentId?: number;
}): Promise<{
    success: boolean;
    invitedCount: number;
    failedEmails: string[];
    message: string;
}> {
    try {
        const tenant = await getSessionTenant();
        if (!tenant.organizationId) {
            return {
                success: false,
                invitedCount: 0,
                failedEmails: data.emails,
                message: "No organization associated with this account.",
            };
        }

        const org = await prisma.organization.findUnique({
            where: { id: tenant.organizationId },
        });

        if (!org) {
            return {
                success: false,
                invitedCount: 0,
                failedEmails: data.emails,
                message: "Organization not found.",
            };
        }

        if (!tenant.isSuperAdmin) {
            const seatCheck = await checkOrganizationSeatLimit(org.id);
            if (!seatCheck.allowed) {
                return {
                    success: false,
                    invitedCount: 0,
                    failedEmails: data.emails,
                    message: seatCheck.message || "Seat limit reached for your subscription plan. Please upgrade to invite more team members.",
                };
            }
        }

        const role = data.role || "employee";
        const departmentId = data.departmentId || null;

        let invitedCount = 0;
        const failedEmails: string[] = [];

        const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
        const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
        const protocol = isLocal ? "http" : "https";
        const workspaceUrl = `${protocol}://${org.slug}.${rootHost}`;

        for (const rawEmail of data.emails) {
            const email = rawEmail.trim().toLowerCase();
            if (!email || !email.includes("@")) {
                failedEmails.push(rawEmail);
                continue;
            }

            try {
                const existing = await prisma.employee.findUnique({
                    where: { email },
                });

                if (existing) {
                    if (existing.organizationId && existing.organizationId !== org.id) {
                        failedEmails.push(`${email} (Already in another workspace)`);
                        continue;
                    }
                    await prisma.employee.update({
                        where: { id: existing.id },
                        data: {
                            organizationId: org.id,
                            role: existing.role || role,
                            departmentId: departmentId || existing.departmentId,
                        },
                    });
                    invitedCount++;
                    continue;
                }

                // Create fresh invited employee with setup token
                const token = crypto.randomUUID();
                const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
                const randomPassword = crypto.randomBytes(32).toString("hex");
                const hashedPassword = await bcrypt.hash(randomPassword, 10);

                const nameParts = email.split("@")[0].split(/[._-]/);
                const firstName = nameParts[0] ? nameParts[0].charAt(0).toUpperCase() + nameParts[0].slice(1) : "Team";
                const lastName = nameParts[1] ? nameParts[1].charAt(0).toUpperCase() + nameParts[1].slice(1) : "Member";

                await prisma.employee.create({
                    data: {
                        firstName,
                        lastName,
                        email,
                        password: hashedPassword,
                        role,
                        organizationId: org.id,
                        departmentId,
                        setupToken: token,
                        setupTokenExpires: expires,
                        workType: "standard",
                        billingType: "monthly",
                        authProvider: "LOCAL",
                    },
                });

                const setupLink = `${workspaceUrl}/setup-password?token=${token}`;
                try {
                    await sendSetupPasswordEmail(
                        email,
                        token,
                        `${firstName} ${lastName}`.trim(),
                        org.name,
                        setupLink
                    );
                } catch (emailErr) {
                    console.warn(`Failed to send invite email to ${email}:`, emailErr);
                }

                invitedCount++;
            } catch (itemErr) {
                console.error(`Error inviting ${email}:`, itemErr);
                failedEmails.push(email);
            }
        }

        revalidatePath("/admin/employees");
        revalidatePath("/admin/settings");

        return {
            success: invitedCount > 0,
            invitedCount,
            failedEmails,
            message: `Successfully invited ${invitedCount} team member(s) to ${org.name}.`,
        };
    } catch (err: any) {
        console.error("sendTeamInviteAction error:", err);
        return {
            success: false,
            invitedCount: 0,
            failedEmails: data.emails,
            message: err.message || "Failed to send team invitations.",
        };
    }
}

// --- DIRECT USER REGISTRATION (ROOT DOMAIN - TIMELIVE WORKFLOW) ---

export async function registerUserAction(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
}): Promise<{ success: boolean; message?: string; user?: any; token?: string }> {
    try {
        const email = data.email.trim().toLowerCase();
        if (!email || !data.firstName || !data.lastName || !data.password) {
            return { success: false, message: "All fields are required." };
        }

        const existing = await prisma.employee.findUnique({
            where: { email },
            select: { id: true }
        });

        if (existing) {
            return { success: false, message: "An account with this email address already exists. Please sign in." };
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(data.password, salt);

        const newAdmin = await prisma.employee.create({
            data: {
                firstName: data.firstName.trim(),
                lastName: data.lastName.trim(),
                email,
                password: hashedPassword,
                role: "admin", // New users registered on root are admins by default
                workType: "standard",
                billingType: "monthly",
                authProvider: "LOCAL",
            }
        });

        const token = await signToken({
            id: newAdmin.id,
            email: newAdmin.email,
            role: "admin",
            name: `${newAdmin.firstName} ${newAdmin.lastName}`.trim(),
            organizationId: null,
            organizationSlug: null,
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1, // 1 year
            path: "/",
        });

        return {
            success: true,
            user: {
                id: newAdmin.id,
                email: newAdmin.email,
                name: `${newAdmin.firstName} ${newAdmin.lastName}`.trim(),
                role: "admin",
            },
            token,
        };
    } catch (err: any) {
        console.error("registerUserAction error:", err);
        return { success: false, message: err.message || "Failed to register account." };
    }
}

// --- ADMIN ORGANIZATION SETTINGS ACTIONS ---

export async function getAdminOrganizationAction(): Promise<{
    success: boolean;
    organization: {
        id: string;
        name: string;
        slug: string;
        domain: string | null;
        microsoftTenantId: string | null;
        hasMicrosoftSSO: boolean;
        logoUrl: string | null;
        createdAt: string;
    } | null;
    error?: string;
}> {
    try {
        const session = await getCurrentUserAction();
        if (!session) {
            return { success: false, organization: null, error: "Not authenticated" };
        }

        const user = await prisma.employee.findUnique({
            where: { id: session.id },
            select: { organizationId: true }
        });

        if (!user || !user.organizationId) {
            return { success: true, organization: null };
        }

        const org = await prisma.organization.findUnique({
            where: { id: user.organizationId },
        });

        if (!org) {
            return { success: true, organization: null };
        }

        return {
            success: true,
            organization: {
                id: org.id,
                name: org.name,
                slug: org.slug,
                domain: org.domain,
                microsoftTenantId: org.microsoftTenantId,
                hasMicrosoftSSO: Boolean(org.microsoftTenantId),
                logoUrl: org.logoUrl,
                createdAt: org.createdAt.toISOString(),
            }
        };
    } catch (err: any) {
        console.error("getAdminOrganizationAction error:", err);
        return { success: false, organization: null, error: err.message || "Failed to load organization" };
    }
}

export async function saveAdminOrganizationAction(data: {
    name: string;
    slug: string;
    domain?: string;
}): Promise<{
    success: boolean;
    message?: string;
    organization?: any;
    redirectUrl?: string;
    error?: string;
}> {
    try {
        const session = await getCurrentUserAction();
        if (!session) {
            return { success: false, error: "Not authenticated" };
        }

        const admin = await prisma.employee.findUnique({
            where: { id: session.id },
            include: { organization: true }
        });

        if (!admin || !admin.role.toLowerCase().includes("admin")) {
            return { success: false, error: "Unauthorized: only administrators can manage organization settings." };
        }

        const cleanedSlug = data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "");
        if (cleanedSlug.length < 3) {
            return { success: false, error: "Subdomain must be at least 3 characters." };
        }

        // Check slug collision if slug changed or new org
        if (!admin.organization || admin.organization.slug !== cleanedSlug) {
            const existingOrg = await prisma.organization.findUnique({
                where: { slug: cleanedSlug },
                select: { id: true }
            });
            if (existingOrg && existingOrg.id !== admin.organizationId) {
                return { success: false, error: `Subdomain '${cleanedSlug}' is already in use by another workspace.` };
            }
        }

        let savedOrg: any;
        let isNewOrg = false;

        if (admin.organizationId) {
            // Update existing organization
            savedOrg = await prisma.organization.update({
                where: { id: admin.organizationId },
                data: {
                    name: data.name.trim(),
                    slug: cleanedSlug,
                    domain: data.domain?.trim().toLowerCase() || null,
                }
            });
        } else {
            // Create new organization and assign to admin
            isNewOrg = true;
            savedOrg = await prisma.$transaction(async (tx) => {
                const trialDays = 14;
                const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);

                const org = await tx.organization.create({
                    data: {
                        name: data.name.trim(),
                        slug: cleanedSlug,
                        domain: data.domain?.trim().toLowerCase() || null,
                        status: "ACTIVE",
                        subscriptionPlan: "TRIAL",
                        subscriptionStatus: "TRIALING",
                        trialEndsAt,
                        subscriptionStartedAt: new Date(),
                        maxSeats: 999999,
                        lastTrialNotificationDay: 0,
                    }
                });

                // Default Department
                const dept = await tx.department.create({
                    data: {
                        name: "Administration",
                        description: "Administrative & Executive Department",
                        organizationId: org.id,
                    }
                });

                // Link Admin
                await tx.employee.update({
                    where: { id: admin.id },
                    data: {
                        organizationId: org.id,
                        departmentId: dept.id,
                        department: dept.name,
                    }
                });

                return org;
            });
        }

        // Generate updated session token with new organization info
        const updatedToken = await signToken({
            id: admin.id,
            email: admin.email,
            role: admin.role,
            name: `${admin.firstName} ${admin.lastName}`.trim(),
            organizationId: savedOrg.id,
            organizationSlug: savedOrg.slug,
        });

        const cookieStore = await cookies();
        cookieStore.set("auth_token", updatedToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 365 * 1,
            path: "/",
        });

        // Compute subdomain redirect URL
        const rootHost = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
        const isLocal = rootHost.includes("localhost") || rootHost.includes("127.0.0.1");
        const protocol = isLocal ? "http" : "https";
        const dest = "/admin/settings?tab=organization";
        const redirectUrl = `${protocol}://${savedOrg.slug}.${rootHost}/api/auth/sso-success?token=${encodeURIComponent(updatedToken)}&dest=${encodeURIComponent(dest)}`;

        revalidatePath("/admin/settings");
        revalidatePath("/admin", "layout");

        return {
            success: true,
            message: isNewOrg ? "Organization created successfully!" : "Organization updated successfully!",
            organization: savedOrg,
            redirectUrl: redirectUrl,
        };
    } catch (err: any) {
        console.error("saveAdminOrganizationAction error:", err);
        return { success: false, error: err.message || "Failed to save organization." };
    }
}

// ==========================================
// SUPER ADMIN ORGANIZATIONS CONTROL PLANE
// ==========================================

export interface SuperAdminOrgSummary {
    id: string;
    name: string;
    slug: string;
    domain: string | null;
    status: string;
    subscriptionPlan: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    maxSeats: number;
    subscriptionStartedAt: string | null;
    createdAt: string;
    updatedAt: string;
    microsoftTenantId: string | null;
    googleDomain: string | null;
    logoUrl: string | null;
    primaryAdmin: {
        id: number;
        name: string;
        email: string;
        phone: string | null;
        createdAt: string;
        authProvider: string | null;
    } | null;
    counts: {
        totalUsers: number;
        admins: number;
        teamLeads: number;
        employees: number;
        clients: number;
        projects: number;
        tasks: number;
        timesheets: number;
    };
    hoursLoggedMonth: number;
}

export async function fetchSuperAdminOrganizationsAction(): Promise<{
    success: boolean;
    organizations?: SuperAdminOrgSummary[];
    metrics?: {
        totalOrgs: number;
        activeOrgs: number;
        suspendedOrgs: number;
        totalUsers: number;
        totalAdmins: number;
        totalProjects: number;
        totalTasks: number;
        orgsWithSSO: number;
    };
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) {
            return { success: false, error: "Unauthorized: You must be logged in." };
        }
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) {
            return { success: false, error: "Forbidden: Super-Admin access required." };
        }

        const orgs = await prisma.organization.findMany({
            orderBy: { createdAt: "desc" },
            include: {
                _count: {
                    select: {
                        employees: true,
                        projects: true,
                        tasks: true,
                        timesheets: true,
                    }
                },
                employees: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        phone: true,
                        role: true,
                        createdAt: true,
                        authProvider: true,
                    }
                }
            }
        });

        // Compute summary metrics across platform
        let totalUsersAcrossPlatform = 0;
        let totalAdminsAcrossPlatform = 0;
        let totalProjectsAcrossPlatform = 0;
        let totalTasksAcrossPlatform = 0;
        let orgsWithSSO = 0;
        let activeOrgs = 0;
        let suspendedOrgs = 0;

        const mapped: SuperAdminOrgSummary[] = orgs.map(org => {
            if (org.status === "ACTIVE") activeOrgs++;
            else suspendedOrgs++;

            if (org.microsoftTenantId) orgsWithSSO++;

            let adminsCount = 0;
            let teamLeadsCount = 0;
            let employeesCount = 0;
            let clientsCount = 0;
            let primaryAdmin: any = null;

            // Sort employees by createdAt ascending to find initial creator admin
            const sortedEmps = [...org.employees].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

            for (const emp of sortedEmps) {
                const empRoles = (emp.role || "").toLowerCase().split(",").map(r => r.trim());
                if (empRoles.includes("admin")) {
                    adminsCount++;
                    if (!primaryAdmin) {
                        primaryAdmin = {
                            id: emp.id,
                            name: `${emp.firstName} ${emp.lastName}`.trim(),
                            email: emp.email,
                            phone: emp.phone,
                            createdAt: emp.createdAt.toISOString(),
                            authProvider: emp.authProvider,
                        };
                    }
                }
                if (empRoles.includes("teamlead") || empRoles.includes("team lead")) {
                    teamLeadsCount++;
                }
                if (empRoles.includes("client")) {
                    clientsCount++;
                }
                if (empRoles.includes("employee") && !empRoles.includes("admin")) {
                    employeesCount++;
                }
            }

            // Fallback if no admin found
            if (!primaryAdmin && sortedEmps.length > 0) {
                const first = sortedEmps[0];
                primaryAdmin = {
                    id: first.id,
                    name: `${first.firstName} ${first.lastName}`.trim(),
                    email: first.email,
                    phone: first.phone,
                    createdAt: first.createdAt.toISOString(),
                    authProvider: first.authProvider,
                };
            }

            totalUsersAcrossPlatform += org._count.employees;
            totalAdminsAcrossPlatform += adminsCount;
            totalProjectsAcrossPlatform += org._count.projects;
            totalTasksAcrossPlatform += org._count.tasks;

            return {
                id: org.id,
                name: org.name,
                slug: org.slug,
                domain: org.domain,
                status: org.status || "ACTIVE",
                subscriptionPlan: org.subscriptionPlan || "TRIAL",
                subscriptionStatus: org.subscriptionStatus || "TRIALING",
                trialEndsAt: org.trialEndsAt ? org.trialEndsAt.toISOString() : null,
                maxSeats: org.maxSeats || 10,
                subscriptionStartedAt: org.subscriptionStartedAt ? org.subscriptionStartedAt.toISOString() : null,
                createdAt: org.createdAt.toISOString(),
                updatedAt: org.updatedAt.toISOString(),
                microsoftTenantId: org.microsoftTenantId,
                googleDomain: org.googleDomain,
                logoUrl: org.logoUrl,
                primaryAdmin,
                counts: {
                    totalUsers: org._count.employees,
                    admins: adminsCount,
                    teamLeads: teamLeadsCount,
                    employees: employeesCount,
                    clients: clientsCount,
                    projects: org._count.projects,
                    tasks: org._count.tasks,
                    timesheets: org._count.timesheets,
                },
                hoursLoggedMonth: 0,
            };
        });

        return {
            success: true,
            organizations: mapped,
            metrics: {
                totalOrgs: orgs.length,
                activeOrgs,
                suspendedOrgs,
                totalUsers: totalUsersAcrossPlatform,
                totalAdmins: totalAdminsAcrossPlatform,
                totalProjects: totalProjectsAcrossPlatform,
                totalTasks: totalTasksAcrossPlatform,
                orgsWithSSO,
            }
        };
    } catch (err: any) {
        console.error("fetchSuperAdminOrganizationsAction error:", err);
        return { success: false, error: err.message || "Failed to fetch organizations." };
    }
}

export async function toggleOrganizationStatusAction(organizationId: string, status: "ACTIVE" | "SUSPENDED"): Promise<{
    success: boolean;
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { success: false, error: "Unauthorized" };
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) return { success: false, error: "Forbidden" };

        await prisma.organization.update({
            where: { id: organizationId },
            data: { status }
        });

        revalidatePath("/admin/organizations");
        revalidatePath(`/admin/organizations/${organizationId}`);
        revalidatePath("/superadmin");
        revalidatePath("/superadmin/organizations");
        revalidatePath(`/superadmin/organizations/${organizationId}`);
        return { success: true };
    } catch (err: any) {
        console.error("toggleOrganizationStatusAction error:", err);
        return { success: false, error: err.message || "Failed to update status." };
    }
}

export interface SuperAdminUserItem {
    id: number;
    firstName: string;
    lastName: string;
    name: string;
    email: string;
    role: string;
    phone: string | null;
    department: string | null;
    location: string | null;
    authProvider: string;
    createdAt: string;
    organization: {
        id: string;
        name: string;
        slug: string;
        status: string;
    } | null;
}

export async function fetchSuperAdminUsersAction(): Promise<{
    success: boolean;
    users?: SuperAdminUserItem[];
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { success: false, error: "Unauthorized" };
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) return { success: false, error: "Forbidden: Super-Admin access required." };

        const emps = await prisma.employee.findMany({
            orderBy: { createdAt: "desc" },
            include: {
                organization: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        status: true,
                    }
                }
            }
        });

        const users: SuperAdminUserItem[] = emps.map(emp => ({
            id: emp.id,
            firstName: emp.firstName,
            lastName: emp.lastName,
            name: `${emp.firstName} ${emp.lastName}`.trim(),
            email: emp.email,
            role: emp.role,
            phone: emp.phone,
            department: emp.department,
            location: emp.location,
            authProvider: emp.authProvider || "LOCAL",
            createdAt: emp.createdAt.toISOString(),
            organization: emp.organization ? {
                id: emp.organization.id,
                name: emp.organization.name,
                slug: emp.organization.slug,
                status: emp.organization.status,
            } : null,
        }));

        return { success: true, users };
    } catch (err: any) {
        console.error("fetchSuperAdminUsersAction error:", err);
        return { success: false, error: err.message || "Failed to fetch users." };
    }
}

export async function fetchSuperAdminOrganizationDetailAction(orgId: string): Promise<{
    success: boolean;
    organization?: any;
    admins?: any[];
    teamLeads?: any[];
    employees?: any[];
    clients?: any[];
    projects?: any[];
    tasks?: any[];
    timesheets?: any[];
    summary?: {
        totalHours: number;
        pendingApprovals: number;
        approvedTimesheets: number;
        rejectedTimesheets: number;
    };
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { success: false, error: "Unauthorized" };
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) return { success: false, error: "Forbidden: Super-Admin access required." };

        const org = await prisma.organization.findUnique({
            where: { id: orgId },
            include: {
                employees: {
                    orderBy: { createdAt: "asc" }
                },
                projects: {
                    orderBy: { createdAt: "desc" },
                    include: {
                        teamMembers: { select: { id: true, firstName: true, lastName: true } },
                        tasks: { select: { id: true, workedHours: true, status: true } }
                    }
                },
                tasks: {
                    orderBy: { createdAt: "desc" },
                    include: {
                        assignees: { select: { id: true, firstName: true, lastName: true } }
                    }
                },
                timesheets: {
                    orderBy: { weekStart: "desc" },
                    include: {
                        employee: { select: { id: true, firstName: true, lastName: true, email: true } }
                    }
                },
                clients: {
                    orderBy: { createdAt: "desc" }
                },
                departments: {
                    orderBy: { name: "asc" }
                }
            }
        });

        if (!org) {
            return { success: false, error: "Organization not found." };
        }

        const admins: any[] = [];
        const teamLeads: any[] = [];
        const employees: any[] = [];
        const clients: any[] = [];

        for (const emp of org.employees) {
            const empRoles = (emp.role || "").toLowerCase().split(",").map(r => r.trim());
            const userObj = {
                id: emp.id,
                name: `${emp.firstName} ${emp.lastName}`.trim(),
                firstName: emp.firstName,
                lastName: emp.lastName,
                email: emp.email,
                role: emp.role,
                code: emp.code,
                department: emp.department,
                phone: emp.phone,
                shift: emp.shift,
                location: emp.location,
                hireDate: emp.hireDate,
                employeeRate: emp.employeeRate,
                billingType: emp.billingType,
                twoFactorEnabled: emp.twoFactorEnabled,
                authProvider: emp.authProvider,
                createdAt: emp.createdAt.toISOString(),
            };

            if (empRoles.includes("admin")) {
                admins.push(userObj);
            }
            if (empRoles.includes("teamlead") || empRoles.includes("team lead")) {
                teamLeads.push(userObj);
            }
            if (empRoles.includes("client")) {
                clients.push(userObj);
            }
            if (empRoles.includes("employee") && !empRoles.includes("admin")) {
                employees.push(userObj);
            }
        }

        // Summary calculations
        let totalHours = 0;
        let pendingApprovals = 0;
        let approvedTimesheets = 0;
        let rejectedTimesheets = 0;

        for (const t of org.tasks) {
            totalHours += Number(t.workedHours || 0);
        }

        for (const ts of org.timesheets) {
            if (ts.status === "Submitted") pendingApprovals++;
            else if (ts.status === "Approved" || ts.status === "Approved by Admin") approvedTimesheets++;
            else if (ts.status === "Rejected") rejectedTimesheets++;
        }

        return {
            success: true,
            organization: {
                id: org.id,
                name: org.name,
                slug: org.slug,
                domain: org.domain,
                status: org.status,
                subscriptionPlan: org.subscriptionPlan || "TRIAL",
                subscriptionStatus: org.subscriptionStatus || "TRIALING",
                trialEndsAt: org.trialEndsAt ? org.trialEndsAt.toISOString() : null,
                maxSeats: org.maxSeats || 10,
                subscriptionStartedAt: org.subscriptionStartedAt ? org.subscriptionStartedAt.toISOString() : null,
                lastTrialNotificationDay: org.lastTrialNotificationDay || 0,
                microsoftTenantId: org.microsoftTenantId,
                googleDomain: org.googleDomain,
                logoUrl: org.logoUrl,
                createdAt: org.createdAt.toISOString(),
                updatedAt: org.updatedAt.toISOString(),
            },
            admins,
            teamLeads,
            employees,
            clients: org.clients.map(c => ({
                id: c.id,
                name: c.name,
                nickname: c.nickname,
                email: c.email,
                contactNumber: c.contactNumber,
                country: c.country,
                city: c.city,
                status: c.status,
                createdAt: c.createdAt.toISOString(),
            })),
            projects: org.projects.map(p => ({
                id: p.id,
                name: p.name,
                code: p.code,
                clientName: p.clientName,
                status: p.status,
                billingType: p.billingType,
                defaultBillingRate: p.defaultBillingRate,
                estimatedCost: p.estimatedCost,
                startDate: p.startDate?.toISOString() || null,
                endDate: p.endDate?.toISOString() || null,
                teamMemberNames: p.teamMembers.map(m => `${m.firstName} ${m.lastName}`).join(", "),
                taskCount: p.tasks.length,
                totalHours: p.tasks.reduce((sum, t) => sum + Number(t.workedHours || 0), 0),
                createdAt: p.createdAt.toISOString(),
            })),
            tasks: org.tasks.map(t => ({
                id: t.id,
                name: t.name,
                projectName: t.projectName,
                status: t.status,
                priority: t.priority,
                workedHours: t.workedHours,
                billingType: t.billingType,
                assigneeNames: t.assignees.map(a => `${a.firstName} ${a.lastName}`).join(", "),
                startDate: t.startDate?.toISOString() || null,
                dueDate: t.dueDate?.toISOString() || null,
                createdAt: t.createdAt.toISOString(),
            })),
            timesheets: org.timesheets.map(ts => ({
                id: ts.id,
                employeeName: `${ts.employee.firstName} ${ts.employee.lastName}`.trim(),
                employeeEmail: ts.employee.email,
                weekStart: ts.weekStart.toISOString().split("T")[0],
                status: ts.status,
                rejectionComment: ts.rejectionComment,
                createdAt: ts.createdAt.toISOString(),
            })),
            summary: {
                totalHours,
                pendingApprovals,
                approvedTimesheets,
                rejectedTimesheets,
            }
        };
    } catch (err: any) {
        console.error("fetchSuperAdminOrganizationDetailAction error:", err);
        return { success: false, error: err.message || "Failed to fetch organization details." };
    }
}

// ==========================================
// SAAS SUBSCRIPTION & MONETIZATION ACTIONS
// ==========================================

export interface OrganizationSubscriptionInfo {
    planId: SubscriptionPlanId;
    status: string;
    isExpired: boolean;
    isTrial: boolean;
    trialEndsAt: string | null;
    daysRemaining: number;
    memberCount: number;
    maxSeats: number;
    organizationId: string;
    organizationName: string;
    subscriptionStartedAt: string | null;
}

export async function fetchOrganizationSubscriptionAction(targetOrgId?: string): Promise<{
    success: boolean;
    subscription?: OrganizationSubscriptionInfo;
    plans?: Record<SubscriptionPlanId, PlanConfig>;
    error?: string;
}> {
    try {
        const tenant = await getSessionTenant();
        if (!tenant.user) {
            return { success: false, error: "Unauthorized: Please log in." };
        }

        const orgId = (tenant.isSuperAdmin && targetOrgId) ? targetOrgId : tenant.organizationId;
        if (!orgId) {
            return { success: false, error: "No organization associated with this session." };
        }

        // Sync notifications and trial status
        await syncOrganizationTrialAndNotifications(orgId);

        const org = await prisma.organization.findUnique({
            where: { id: orgId },
            select: {
                id: true,
                name: true,
                subscriptionPlan: true,
                subscriptionStatus: true,
                trialEndsAt: true,
                subscriptionStartedAt: true,
                maxSeats: true,
                createdAt: true,
            }
        });

        if (!org) {
            return { success: false, error: "Organization not found." };
        }

        const memberCount = await prisma.employee.count({
            where: { organizationId: orgId }
        });

        const now = Date.now();
        const trialEnd = org.trialEndsAt
            ? new Date(org.trialEndsAt).getTime()
            : new Date(org.createdAt).getTime() + 14 * 24 * 60 * 60 * 1000;
        const diffMs = trialEnd - now;
        const daysRemaining = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
        const isTrial = org.subscriptionPlan === "TRIAL";
        const isExpired = org.subscriptionStatus === "EXPIRED" || (isTrial && diffMs <= 0);

        const planId = (org.subscriptionPlan as SubscriptionPlanId) || "TRIAL";
        const planConfig = SUBSCRIPTION_PLANS[planId] || SUBSCRIPTION_PLANS.TRIAL;

        return {
            success: true,
            subscription: {
                planId,
                status: isExpired ? "EXPIRED" : (org.subscriptionStatus || "ACTIVE"),
                isExpired,
                isTrial,
                trialEndsAt: org.trialEndsAt ? org.trialEndsAt.toISOString() : new Date(trialEnd).toISOString(),
                daysRemaining,
                memberCount,
                maxSeats: org.maxSeats || planConfig.seatLimit,
                organizationId: org.id,
                organizationName: org.name,
                subscriptionStartedAt: org.subscriptionStartedAt ? org.subscriptionStartedAt.toISOString() : null,
            },
            plans: SUBSCRIPTION_PLANS,
        };
    } catch (err: any) {
        console.error("fetchOrganizationSubscriptionAction error:", err);
        return { success: false, error: err.message || "Failed to fetch subscription information." };
    }
}

export async function selectOrganizationSubscriptionPlanAction(
    planId: "FREE" | "STANDARD" | "UNLIMITED",
    targetOrgId?: string
): Promise<{
    success: boolean;
    message?: string;
    error?: string;
}> {
    try {
        const tenant = await getSessionTenant();
        if (!tenant.user) {
            return { success: false, error: "Unauthorized: Please log in." };
        }

        const roles = ((tenant.user.role as string) || "").toLowerCase().split(",").map((r: string) => r.trim());
        const isOrgAdmin = roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.some((r: string) => r.includes("admin"));

        if (!isOrgAdmin && !tenant.isSuperAdmin) {
            return { success: false, error: "Forbidden: Administrator permissions required to manage subscription." };
        }

        const orgId = (tenant.isSuperAdmin && targetOrgId) ? targetOrgId : tenant.organizationId;
        if (!orgId) {
            return { success: false, error: "No organization associated with this session." };
        }

        const planConfig = SUBSCRIPTION_PLANS[planId];
        if (!planConfig) {
            return { success: false, error: "Invalid subscription plan selected." };
        }

        // Update organization subscription and immediately reactivate workspace
        await prisma.organization.update({
            where: { id: orgId },
            data: {
                subscriptionPlan: planId,
                subscriptionStatus: "ACTIVE",
                maxSeats: planConfig.seatLimit,
                subscriptionStartedAt: new Date(),
                subscriptionEndsAt: null,
            }
        });

        // Send confirmation notification to org admins
        const admins = await prisma.employee.findMany({
            where: {
                organizationId: orgId,
                role: { contains: "admin" }
            },
            select: { id: true }
        });

        await Promise.all(
            admins.map(a =>
                addNotification(
                    a.id,
                    `Subscription successfully activated: ${planConfig.name} (${planConfig.priceDisplay}). Seat limit: ${planConfig.seatDisplay}.`
                )
            )
        );

        revalidatePath("/admin");
        revalidatePath("/admin/settings");
        revalidatePath("/admin/organizations");
        revalidatePath(`/admin/organizations/${orgId}`);

        return {
            success: true,
            message: `Successfully activated ${planConfig.name} plan! Your workspace is active and all your data is preserved.`,
        };
    } catch (err: any) {
        console.error("selectOrganizationSubscriptionPlanAction error:", err);
        return { success: false, error: err.message || "Failed to update subscription plan." };
    }
}

export async function superAdminUpdateOrganizationSubscriptionAction(
    orgId: string,
    data: {
        subscriptionPlan: SubscriptionPlanId;
        subscriptionStatus: "TRIALING" | "ACTIVE" | "EXPIRED" | "CANCELLED";
        maxSeats?: number;
        trialDaysToAdd?: number;
    }
): Promise<{
    success: boolean;
    message?: string;
    error?: string;
}> {
    try {
        const tenant = await getSessionTenant();
        if (!tenant.isSuperAdmin) {
            return { success: false, error: "Forbidden: Super Administrator access required." };
        }

        const currentOrg = await prisma.organization.findUnique({
            where: { id: orgId }
        });

        if (!currentOrg) {
            return { success: false, error: "Organization not found." };
        }

        const planConfig = SUBSCRIPTION_PLANS[data.subscriptionPlan] || SUBSCRIPTION_PLANS.TRIAL;
        const maxSeats = data.maxSeats !== undefined ? data.maxSeats : planConfig.seatLimit;

        let newTrialEnd = currentOrg.trialEndsAt;
        if (data.trialDaysToAdd && data.trialDaysToAdd > 0) {
            const baseTime = currentOrg.trialEndsAt ? new Date(currentOrg.trialEndsAt).getTime() : Date.now();
            newTrialEnd = new Date(baseTime + data.trialDaysToAdd * 24 * 60 * 60 * 1000);
        }

        await prisma.organization.update({
            where: { id: orgId },
            data: {
                subscriptionPlan: data.subscriptionPlan,
                subscriptionStatus: data.subscriptionStatus,
                maxSeats,
                ...(data.trialDaysToAdd ? { trialEndsAt: newTrialEnd } : {}),
            }
        });

        revalidatePath("/admin/organizations");
        revalidatePath(`/admin/organizations/${orgId}`);
        revalidatePath("/admin/settings");
        revalidatePath("/superadmin");
        revalidatePath("/superadmin/organizations");
        revalidatePath(`/superadmin/organizations/${orgId}`);

        return {
            success: true,
            message: `Organization subscription updated to ${planConfig.name} (${data.subscriptionStatus}).`,
        };
    } catch (err: any) {
        console.error("superAdminUpdateOrganizationSubscriptionAction error:", err);
        return { success: false, error: err.message || "Failed to update subscription." };
    }
}

// -------------------------------------------------------------
// SUPER ADMIN: MASTER CONTROL & WORKFORCE PULSE
// -------------------------------------------------------------

export interface SuperAdminWorkforceMember {
    id: number;
    firstName: string;
    lastName: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    code: string | null;
    department: string | null;
    location: string | null;
    avatarUrl: string | null;
    shift: string | null;
    employeeRate: string | null;
    employeeCurrency: string | null;
    createdAt: string;
    organization: {
        id: string;
        name: string;
        slug: string;
        status: string;
    } | null;
    attendanceToday: {
        status: "Clocked In" | "Paused" | "Clocked Out" | "Not Started";
        totalSeconds: number;
        lastClockInTime: string | null;
    };
    assignedTasksCount: number;
    activeTasksCount: number;
    assignedProjectsCount: number;
}

export interface SuperAdminWorkforcePulse {
    totalWorkforce: number;
    clockedInCount: number;
    onBreakCount: number;
    clockedOutCount: number;
    notStartedCount: number;
    totalSecondsLoggedToday: number;
}

export async function fetchSuperAdminLiveWorkforceAction(orgFilter?: string): Promise<{
    success: boolean;
    workforce?: SuperAdminWorkforceMember[];
    pulse?: SuperAdminWorkforcePulse;
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { success: false, error: "Unauthorized" };
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) return { success: false, error: "Forbidden: Super-Admin access required." };

        const whereClause: any = {};
        if (orgFilter && orgFilter !== "ALL") {
            whereClause.organizationId = orgFilter;
        }

        const now = new Date();
        const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
        const endOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));

        const [employees, dailyTimesToday] = await Promise.all([
            prisma.employee.findMany({
                where: whereClause,
                orderBy: { createdAt: "desc" },
                include: {
                    organization: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                            status: true,
                        }
                    },
                    tasks: {
                        select: {
                            id: true,
                            status: true,
                        }
                    },
                    _count: {
                        select: {
                            teams: true,
                            managedProjects: true,
                            ledProjects: true,
                        }
                    }
                }
            }),
            prisma.dailyTime.findMany({
                where: {
                    date: {
                        gte: startOfToday,
                        lte: endOfToday,
                    }
                }
            })
        ]);

        const dailyMap = new Map<number, typeof dailyTimesToday[0]>();
        for (const dt of dailyTimesToday) {
            dailyMap.set(dt.employeeId, dt);
        }

        let clockedInCount = 0;
        let onBreakCount = 0;
        let clockedOutCount = 0;
        let notStartedCount = 0;
        let totalSecondsLoggedToday = 0;

        const workforce: SuperAdminWorkforceMember[] = employees.map(emp => {
            const dt = dailyMap.get(emp.id);
            const rawStatus = dt?.status || "Not Started";
            let normStatus: "Clocked In" | "Paused" | "Clocked Out" | "Not Started" = "Not Started";
            if (rawStatus === "Clocked In") normStatus = "Clocked In";
            else if (rawStatus === "Paused") normStatus = "Paused";
            else if (rawStatus === "Clocked Out") normStatus = "Clocked Out";

            const seconds = dt?.totalSeconds || 0;
            totalSecondsLoggedToday += seconds;

            if (normStatus === "Clocked In") clockedInCount++;
            else if (normStatus === "Paused") onBreakCount++;
            else if (normStatus === "Clocked Out") clockedOutCount++;
            else notStartedCount++;

            const activeTasks = emp.tasks.filter(t => t.status === "In Progress").length;
            const totalProjects = (emp._count?.teams || 0) + (emp._count?.managedProjects || 0) + (emp._count?.ledProjects || 0);

            return {
                id: emp.id,
                firstName: emp.firstName,
                lastName: emp.lastName,
                name: `${emp.firstName} ${emp.lastName}`.trim(),
                email: emp.email,
                phone: emp.phone,
                role: emp.role,
                code: emp.code,
                department: emp.department,
                location: emp.location,
                avatarUrl: emp.avatarUrl,
                shift: emp.shift,
                employeeRate: emp.employeeRate,
                employeeCurrency: emp.employeeCurrency,
                createdAt: emp.createdAt.toISOString(),
                organization: emp.organization ? {
                    id: emp.organization.id,
                    name: emp.organization.name,
                    slug: emp.organization.slug,
                    status: emp.organization.status,
                } : null,
                attendanceToday: {
                    status: normStatus,
                    totalSeconds: seconds,
                    lastClockInTime: dt?.lastClockInTime ? dt.lastClockInTime.toISOString() : null,
                },
                assignedTasksCount: emp.tasks.length,
                activeTasksCount: activeTasks,
                assignedProjectsCount: totalProjects,
            };
        });

        const pulse: SuperAdminWorkforcePulse = {
            totalWorkforce: employees.length,
            clockedInCount,
            onBreakCount,
            clockedOutCount,
            notStartedCount,
            totalSecondsLoggedToday,
        };

        return { success: true, workforce, pulse };
    } catch (err: any) {
        console.error("fetchSuperAdminLiveWorkforceAction error:", err);
        return { success: false, error: err.message || "Failed to fetch live workforce pulse." };
    }
}

export interface SuperAdminPersonDetails {
    id: number;
    firstName: string;
    lastName: string;
    middleName: string | null;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    code: string | null;
    department: string | null;
    location: string | null;
    shift: string | null;
    hireDate: string | null;
    terminationDate: string | null;
    dob: string | null;
    workType: string | null;
    billingType: string | null;
    employeeRate: string | null;
    employeeCurrency: string | null;
    billingRateType: string | null;
    billingCurrency: string | null;
    avatarUrl: string | null;
    authProvider: string;
    createdAt: string;
    updatedAt: string;
    address: string | null;
    city: string | null;
    stateRegion: string | null;
    country: string | null;
    zip: string | null;
    organization: {
        id: string;
        name: string;
        slug: string;
        status: string;
        subscriptionPlan: string | null;
    } | null;
    attendanceToday: {
        status: string;
        totalSeconds: number;
        lastClockInTime: string | null;
    };
    attendanceHistory: Array<{
        id: number;
        date: string;
        status: string;
        totalSeconds: number;
        lastClockInTime: string | null;
    }>;
    assignedProjects: Array<{
        id: number;
        name: string;
        code: string;
        clientName: string;
        isDisabled: boolean;
        duration: string | null;
        projectType: string | null;
        roleInProject: string;
    }>;
    assignedTasks: Array<{
        id: number;
        name: string;
        code: string | null;
        projectName: string;
        status: string;
        priority: string;
        workedHours: number;
        estimatedHours: number | null;
        startDate: string;
        dueDate: string | null;
        taskType: string | null;
        isCompleted: boolean;
    }>;
    recentTimesheets: Array<{
        id: number;
        weekStart: string;
        status: string;
        rejectionComment: string | null;
        createdAt: string;
        submissionLog?: {
            totalHours: number;
            submittedAt: string;
        } | null;
    }>;
}

export async function fetchSuperAdminPersonDetailsAction(employeeId: number): Promise<{
    success: boolean;
    person?: SuperAdminPersonDetails;
    error?: string;
}> {
    try {
        const user = await getCurrentUserAction();
        if (!user) return { success: false, error: "Unauthorized" };
        const roles = (user.role || "").toLowerCase().split(",").map(r => r.trim());
        const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
        if (!isSuperAdmin) return { success: false, error: "Forbidden: Super-Admin access required." };

        const [emp, submissionLogs] = await Promise.all([
            prisma.employee.findUnique({
                where: { id: employeeId },
                include: {
                    organization: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                            status: true,
                            subscriptionPlan: true,
                        }
                    },
                    managedProjects: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            clientName: true,
                            isDisabled: true,
                            duration: true,
                            projectType: true,
                        }
                    },
                    ledProjects: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            clientName: true,
                            isDisabled: true,
                            duration: true,
                            projectType: true,
                        }
                    },
                    teams: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            clientName: true,
                            isDisabled: true,
                            duration: true,
                            projectType: true,
                        }
                    },
                    tasks: {
                        orderBy: { id: "desc" },
                        take: 50,
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            projectName: true,
                            status: true,
                            priority: true,
                            workedHours: true,
                            estimatedHours: true,
                            startDate: true,
                            dueDate: true,
                            taskType: true,
                            isCompleted: true,
                        }
                    },
                    timesheets: {
                        orderBy: { weekStart: "desc" },
                        take: 10,
                        select: {
                            id: true,
                            weekStart: true,
                            status: true,
                            rejectionComment: true,
                            createdAt: true,
                        }
                    },
                    dailyTimes: {
                        orderBy: { date: "desc" },
                        take: 14,
                    }
                }
            }),
            prisma.timesheetSubmissionLog.findMany({
                where: { employeeId },
                orderBy: { submittedAt: "desc" },
                take: 10,
            })
        ]);

        if (!emp) {
            return { success: false, error: "Person record not found." };
        }

        // Build deduplicated project list with roles
        const projectMap = new Map<number, {
            id: number;
            name: string;
            code: string;
            clientName: string;
            isDisabled: boolean;
            duration: string | null;
            projectType: string | null;
            roleInProject: string;
        }>();

        for (const p of emp.managedProjects) {
            projectMap.set(p.id, { ...p, roleInProject: "Project Manager" });
        }
        for (const p of emp.ledProjects) {
            if (!projectMap.has(p.id)) {
                projectMap.set(p.id, { ...p, roleInProject: "Team Lead" });
            }
        }
        for (const p of emp.teams) {
            if (!projectMap.has(p.id)) {
                projectMap.set(p.id, { ...p, roleInProject: "Team Member" });
            }
        }

        // Find today's attendance
        const now = new Date();
        const todayStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}`;
        const todayAttendance = emp.dailyTimes.find(d => {
            const dStr = d.date.toISOString().split("T")[0];
            return dStr === todayStr;
        });

        // Map timesheets with their corresponding submission log
        const mappedTimesheets = emp.timesheets.map(ts => {
            const tsDateStr = ts.weekStart.toISOString().split("T")[0];
            const log = submissionLogs.find(l => l.weekStart.toISOString().split("T")[0] === tsDateStr);
            return {
                id: ts.id,
                weekStart: tsDateStr,
                status: ts.status,
                rejectionComment: ts.rejectionComment,
                createdAt: ts.createdAt.toISOString(),
                submissionLog: log ? {
                    totalHours: log.totalHours,
                    submittedAt: log.submittedAt.toISOString(),
                } : null,
            };
        });

        const person: SuperAdminPersonDetails = {
            id: emp.id,
            firstName: emp.firstName,
            lastName: emp.lastName,
            middleName: emp.middleName,
            name: `${emp.firstName} ${emp.lastName}`.trim(),
            email: emp.email,
            phone: emp.phone,
            role: emp.role,
            code: emp.code,
            department: emp.department,
            location: emp.location,
            shift: emp.shift,
            hireDate: emp.hireDate,
            terminationDate: emp.terminationDate,
            dob: emp.dob,
            workType: emp.workType,
            billingType: emp.billingType,
            employeeRate: emp.employeeRate,
            employeeCurrency: emp.employeeCurrency,
            billingRateType: emp.billingRateType,
            billingCurrency: emp.billingCurrency,
            avatarUrl: emp.avatarUrl,
            authProvider: emp.authProvider || "LOCAL",
            createdAt: emp.createdAt.toISOString(),
            updatedAt: emp.updatedAt.toISOString(),
            address: emp.address,
            city: emp.city,
            stateRegion: emp.stateRegion,
            country: emp.country,
            zip: emp.zip,
            organization: emp.organization ? {
                id: emp.organization.id,
                name: emp.organization.name,
                slug: emp.organization.slug,
                status: emp.organization.status,
                subscriptionPlan: emp.organization.subscriptionPlan,
            } : null,
            attendanceToday: {
                status: todayAttendance?.status || "Not Started",
                totalSeconds: todayAttendance?.totalSeconds || 0,
                lastClockInTime: todayAttendance?.lastClockInTime ? todayAttendance.lastClockInTime.toISOString() : null,
            },
            attendanceHistory: emp.dailyTimes.map(dt => ({
                id: dt.id,
                date: dt.date.toISOString().split("T")[0],
                status: dt.status,
                totalSeconds: dt.totalSeconds,
                lastClockInTime: dt.lastClockInTime ? dt.lastClockInTime.toISOString() : null,
            })),
            assignedProjects: Array.from(projectMap.values()),
            assignedTasks: emp.tasks.map(t => ({
                id: t.id,
                name: t.name,
                code: t.code,
                projectName: t.projectName,
                status: t.status,
                priority: t.priority,
                workedHours: t.workedHours,
                estimatedHours: t.estimatedHours,
                startDate: t.startDate.toISOString().split("T")[0],
                dueDate: t.dueDate ? t.dueDate.toISOString().split("T")[0] : null,
                taskType: t.taskType,
                isCompleted: t.isCompleted,
            })),
            recentTimesheets: mappedTimesheets,
        };

        return { success: true, person };
    } catch (err: any) {
        console.error("fetchSuperAdminPersonDetailsAction error:", err);
        return { success: false, error: err.message || "Failed to fetch person details." };
    }
}

