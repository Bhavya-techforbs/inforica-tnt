import prisma from "./db";
import { Task, TaskStatus, TaskBillingType } from "@/types";
import { getTaskStatusRank, compareTasksByDefault } from "./task-utils";

// Re-export types and sorting helpers for convenience
export type { Task, TaskStatus, TaskBillingType };
export { getTaskStatusRank, compareTasksByDefault };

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

export async function getTasks(organizationId?: string | null): Promise<Task[]> {
  const where: any = {};
  if (organizationId) {
    where.organizationId = organizationId;
  }

  const tasks = await prisma.task.findMany({
    where,
    orderBy: { id: "desc" },
    include: {
      assignees: {
        select: { id: true }
      }
    }
  });

  const mapped = tasks.map(t => ({
    ...t,
    status: t.status as TaskStatus,
    billingType: t.billingType as TaskBillingType,
    priority: (t.priority as Task["priority"]) ?? "Medium",
    code: t.code,
    taskType: t.taskType,
    milestone: t.milestone,
    completedPercent: t.completedPercent,
    isCompleted: t.isCompleted,
    estimatedCost: t.estimatedCost,
    actualCost: t.actualCost,
    billableHours: t.billableHours,
    nonBillableHours: t.nonBillableHours,
    duration: t.duration,
    assigneeIds: t.assignees.map(a => a.id),
    date: formatDate(t.startDate) || "",
    startDate: formatDate(t.startDate) || "",
    workedHours: Number(t.workedHours) || 0,
    estimatedHours: t.estimatedHours ?? undefined,
    description: t.description ?? undefined,
    workDescription: t.workDescription ?? undefined,
    attachmentFileNames: (t.attachmentFileNames as string[]) || [],
    dueDate: formatDate(t.dueDate) ?? undefined,
    reportedTo: t.reportedTo ?? undefined,
    createdAt: t.createdAt ? (formatDate(t.createdAt) || t.createdAt.toISOString()) : (formatDate(t.startDate) || ""),
  }));

  mapped.sort(compareTasksByDefault);
  return mapped;
}

export async function createTask(data: Omit<Task, "id">): Promise<Task> {
  const { 
    assigneeIds, 
    assignees, 
    date, 
    projectId, 
    dueDate, 
    createdAt, 
    updatedAt: _updatedAt, 
    startDate: _startDate, 
    project: _project,
    comments: _comments,
    activities: _activities,
    organizationId,
    ...rest 
  } = data as any;

  let resolvedOrgId = organizationId;
  if (!resolvedOrgId && projectId) {
    const prj = await prisma.project.findUnique({
      where: { id: projectId },
      select: { organizationId: true }
    });
    if (prj?.organizationId) {
      resolvedOrgId = prj.organizationId;
    }
  }

  const resolvedAssigneeIds = assigneeIds || (Array.isArray(assignees) ? assignees.map((a: any) => typeof a === "object" && a !== null ? a.id : a).filter(Boolean) : undefined);

  const task = await prisma.task.create({
    data: {
      ...rest,
      organizationId: resolvedOrgId || null,
      createdAt: createdAt ? (parseDate(createdAt) || undefined) : undefined,
      startDate: date ? (parseDate(date) || new Date()) : (_startDate ? (parseDate(_startDate) || new Date()) : new Date()),
      dueDate: dueDate ? parseDate(dueDate) : null,
      project: {
        connect: { id: projectId }
      },
      assignees: resolvedAssigneeIds && resolvedAssigneeIds.length > 0 ? {
        connect: resolvedAssigneeIds.map((id: number) => ({ id }))
      } : undefined
    },
    include: {
      assignees: {
        select: { id: true }
      }
    }
  });

  // --- SEND EMAIL NOTIFICATION TO ASSIGNED EMPLOYEES ---
  if (assigneeIds && assigneeIds.length > 0) {
    (async () => {
      try {
        const employees = await prisma.employee.findMany({
          where: {
            id: { in: assigneeIds }
          },
          select: {
            firstName: true,
            lastName: true,
            email: true
          }
        });

        let resolvedProjectName = task.projectName;
        if (!resolvedProjectName && projectId) {
          const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: { name: true }
          });
          if (project) {
            resolvedProjectName = project.name;
          }
        }

        const { sendTaskAssignmentEmail } = await import("./mail");

        for (const employee of employees) {
          if (!employee.email) continue;
          
          const fullName = `${employee.firstName} ${employee.lastName}`.trim() || "Employee";
          await sendTaskAssignmentEmail({
            email: employee.email,
            employeeName: fullName,
            taskName: task.name,
            projectName: resolvedProjectName || "N/A",
            description: task.description || undefined,
            dueDate: formatDate(task.dueDate) || undefined,
            estimatedHours: task.estimatedHours ? Number(task.estimatedHours) : undefined,
            reportedTo: task.reportedTo || undefined
          });
        }
      } catch (error) {
        console.error("Failed to send task assignment notification emails:", error);
      }
    })();
  }

  return {
    ...task,
    status: task.status as TaskStatus,
    billingType: task.billingType as TaskBillingType,
    assigneeIds: task.assignees.map(a => a.id),
    date: formatDate(task.startDate) || "",
    startDate: formatDate(task.startDate) || "",
    workedHours: Number(task.workedHours) || 0,
    estimatedHours: task.estimatedHours ?? undefined,
    description: task.description ?? undefined,
    workDescription: task.workDescription ?? undefined,
    attachmentFileNames: (task.attachmentFileNames as string[]) || [],
    dueDate: formatDate(task.dueDate) ?? undefined,
    reportedTo: task.reportedTo ?? undefined,
    createdAt: task.createdAt ? (formatDate(task.createdAt) || task.createdAt.toISOString()) : (formatDate(task.startDate) || ""),
  } as Task;
}

export async function updateTask(id: number, data: Partial<Task>): Promise<Task> {
  const { 
    id: _, 
    assigneeIds, 
    assignees, 
    date, 
    projectId, 
    createdAt: _createdAt, 
    updatedAt: _updatedAt, 
    startDate: _startDate, 
    project: _project, 
    comments: _comments, 
    activities: _activities, 
    ...rest 
  } = data as any;

  const resolvedAssigneeIds = assigneeIds || (Array.isArray(assignees) ? assignees.map((a: any) => typeof a === "object" && a !== null ? a.id : a).filter(Boolean) : undefined);

  // Enforce business rule: once a task is Completed, its estimatedHours cannot be modified.
  const existing = await prisma.task.findUnique({
    where: { id },
    select: { status: true, projectId: true, name: true }
  });
  if (existing && existing.status === "Completed") {
    delete rest.estimatedHours;
  }

  // Enforce business rule: updating estimatedHours must NEVER modify workedHours (workedHours only comes from timesheets)
  if (rest.estimatedHours !== undefined && rest.workedHours !== undefined) {
    delete rest.workedHours;
  }

  // If task name is changed, update other date logs for this same logical task so discussions remain linked
  if (rest.name && existing && rest.name !== existing.name) {
    await prisma.task.updateMany({
      where: {
        projectId: existing.projectId,
        name: existing.name,
        id: { not: id }
      },
      data: {
        name: rest.name
      }
    });
  }

  // If project is changed, update other date logs for this same logical task
  if (projectId && existing && projectId !== existing.projectId) {
    await prisma.task.updateMany({
      where: {
        projectId: existing.projectId,
        name: existing.name,
        id: { not: id }
      },
      data: {
        projectId: projectId
      }
    });
  }

  // If billingType is changed, update other date logs for this same logical task
  if (rest.billingType !== undefined && existing) {
    await prisma.task.updateMany({
      where: {
        projectId: existing.projectId,
        name: existing.name,
        id: { not: id }
      },
      data: {
        billingType: rest.billingType
      }
    });
  }

  // Set dueDate to today if status becomes Completed
  if (data.status === "Completed") {
    const todayStr = new Date().toLocaleDateString('en-CA');
    rest.dueDate = todayStr;
  } else if (data.status) {
    if (existing && existing.status === "Completed") {
      rest.dueDate = null as any;
    }
  }

  // Synchronize common task properties across sibling tasks with the same project and name
  if (existing) {
    const syncData: any = {};
    if (rest.status !== undefined) {
      syncData.status = rest.status;
      if (rest.status === "Completed") {
        syncData.dueDate = parseDate(new Date().toLocaleDateString('en-CA'));
      } else if (existing.status === "Completed") {
        syncData.dueDate = null;
      }
    }
    if (rest.priority !== undefined) syncData.priority = rest.priority;
    if (rest.estimatedHours !== undefined) syncData.estimatedHours = rest.estimatedHours;
    if (rest.description !== undefined) syncData.description = rest.description;
    if (rest.attachmentFileNames !== undefined) syncData.attachmentFileNames = rest.attachmentFileNames;

    if (Object.keys(syncData).length > 0) {
      await prisma.task.updateMany({
        where: {
          projectId: existing.projectId,
          name: existing.name,
          id: { not: id }
        },
        data: syncData
      });
    }

    if (resolvedAssigneeIds) {
      const siblings = await prisma.task.findMany({
        where: {
          projectId: existing.projectId,
          name: existing.name,
          id: { not: id }
        },
        select: { id: true }
      });
      for (const sib of siblings) {
        await prisma.task.update({
          where: { id: sib.id },
          data: {
            assignees: {
              set: resolvedAssigneeIds.map((aId: number) => ({ id: aId }))
            }
          }
        });
      }
    }
  }

  const task = await prisma.task.update({
    where: { id },
    data: {
      // Explicitly map only known Prisma Task fields (avoid spreading non-prisma props like projectName)
      ...(rest.name !== undefined && { name: rest.name }),
      ...(rest.status !== undefined && { status: rest.status }),
      ...(rest.priority !== undefined && { priority: rest.priority }),
      ...(rest.billingType !== undefined && { billingType: rest.billingType }),
      ...(rest.workedHours !== undefined && { workedHours: rest.workedHours }),
      ...(rest.estimatedHours !== undefined && { estimatedHours: rest.estimatedHours }),
      ...(rest.description !== undefined && { description: rest.description }),
      ...(rest.workDescription !== undefined && { workDescription: rest.workDescription }),
      ...(rest.attachmentFileNames !== undefined && { attachmentFileNames: rest.attachmentFileNames }),
      ...(rest.reportedTo !== undefined && { reportedTo: rest.reportedTo }),
      ...(rest.dueDate !== undefined && { dueDate: rest.dueDate ? parseDate(rest.dueDate) : null }),
      startDate: date ? (parseDate(date) as Date) : (_startDate ? (parseDate(_startDate) as Date) : undefined),
      project: projectId ? {
        connect: { id: projectId }
      } : undefined,
      assignees: resolvedAssigneeIds ? {
        set: resolvedAssigneeIds.map((id: number) => ({ id }))
      } : undefined
    },
    include: {
      assignees: {
        select: { id: true }
      }
    }
  }) as any;

  return {
    ...task,
    status: task.status as TaskStatus,
    billingType: task.billingType as TaskBillingType,
    assigneeIds: task.assignees.map((a: any) => a.id),
    date: formatDate(task.startDate) || "",
    startDate: formatDate(task.startDate) || "",
    workedHours: Number(task.workedHours) || 0,
    estimatedHours: task.estimatedHours ?? undefined,
    description: task.description ?? undefined,
    workDescription: task.workDescription ?? undefined,
    attachmentFileNames: (task.attachmentFileNames as string[]) || [],
    dueDate: formatDate(task.dueDate) ?? undefined,
    reportedTo: task.reportedTo ?? undefined,
    createdAt: task.createdAt ? (formatDate(task.createdAt) || task.createdAt.toISOString()) : (formatDate(task.startDate) || ""),
  } as Task;
}

export async function deleteTask(id: number): Promise<void> {
  // Before deleting a task log, check if another task exists with the same project and name
  const taskToDelete = await prisma.task.findUnique({
    where: { id },
    select: { projectId: true, name: true }
  });

  if (taskToDelete) {
    const sibling = await prisma.task.findFirst({
      where: {
        projectId: taskToDelete.projectId,
        name: taskToDelete.name,
        id: { not: id }
      },
      select: { id: true }
    });

    if (sibling) {
      // Reassign comments and activity logs to the surviving sibling task so discussions are preserved
      await prisma.taskComment.updateMany({
        where: { taskId: id },
        data: { taskId: sibling.id }
      });
      await prisma.taskActivity.updateMany({
        where: { taskId: id },
        data: { taskId: sibling.id }
      });
    }
  }

  await prisma.task.delete({
    where: { id }
  });
}

export async function notifyTaskUpdate(existingTask: Task, updatedTask: Task, updatedBy: string) {
  try {
    // 1. Determine the type of updates
    const statusChanged = existingTask.status !== updatedTask.status;
    
    // Check if other fields changed and build structured HTML
    const changesHtmlList: string[] = [];
    if (existingTask.name !== updatedTask.name) {
      changesHtmlList.push(`
        <div class="meta-item">
          <span class="meta-label">Name:</span>
          <strong style="color: #0f172a;">${updatedTask.name}</strong>
        </div>
      `);
    }
    if (existingTask.description !== updatedTask.description) {
      changesHtmlList.push(`
        <div class="meta-item">
          <span class="meta-label">Description:</span>
          <span style="color: #475569;">${updatedTask.description || "None"}</span>
        </div>
      `);
    }
    if (existingTask.dueDate !== updatedTask.dueDate) {
      changesHtmlList.push(`
        <div class="meta-item">
          <span class="meta-label">Due Date:</span>
          <span style="color: #475569;">${updatedTask.dueDate || "None"}</span>
        </div>
      `);
    }
    if (existingTask.estimatedHours !== updatedTask.estimatedHours) {
      const oldEst = existingTask.estimatedHours !== undefined ? existingTask.estimatedHours : "-";
      const newEst = updatedTask.estimatedHours !== undefined ? updatedTask.estimatedHours : "-";
      changesHtmlList.push(`
        <div class="meta-item">
          <span class="meta-label">Est. Hours:</span>
          <span style="text-decoration: line-through; color: #64748b; margin-right: 8px;">${oldEst}</span>
          <span style="color: #64748b; margin-right: 8px;">&rarr;</span>
          <strong style="color: #10b981;">${newEst}</strong>
        </div>
      `);
    }
    
    const detailsChanged = changesHtmlList.length > 0;
    
    if (!statusChanged && !detailsChanged) {
      return; // No notification needed
    }

    // 2. Fetch assignees and their emails
    const allAssigneeIds = Array.from(new Set([...(existingTask.assigneeIds || []), ...(updatedTask.assigneeIds || [])]));
    const employees = await prisma.employee.findMany({
      where: {
        id: { in: allAssigneeIds }
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true
      }
    });

    // 3. Fetch assigner email
    let assignerEmail: string | undefined = undefined;
    let assignerName: string | undefined = undefined;
    const reportedToName = updatedTask.reportedTo || existingTask.reportedTo;
    
    const allEmployees = await prisma.employee.findMany({
      select: { firstName: true, lastName: true, email: true }
    });
    
    if (reportedToName) {
      const assigner = allEmployees.find(e => `${e.firstName} ${e.lastName}`.trim() === reportedToName.trim());
      if (assigner) {
        assignerEmail = assigner.email;
        assignerName = `${assigner.firstName} ${assigner.lastName}`;
      }
    }

    // 4. Build recipient list with case-insensitive deduplication
    const recipients: { email: string; name: string }[] = [];
    const seenEmails = new Set<string>();
    
    // Add assignees
    employees.forEach(emp => {
      if (emp.email) {
        const normalizedEmail = emp.email.trim().toLowerCase();
        if (!seenEmails.has(normalizedEmail)) {
          seenEmails.add(normalizedEmail);
          recipients.push({ email: emp.email.trim(), name: `${emp.firstName} ${emp.lastName}` });
        }
      }
    });
    
    // Add assigner if not already in recipients
    if (assignerEmail) {
      const normalizedEmail = assignerEmail.trim().toLowerCase();
      if (!seenEmails.has(normalizedEmail)) {
        seenEmails.add(normalizedEmail);
        recipients.push({ email: assignerEmail.trim(), name: assignerName || reportedToName || "Assigner" });
      }
    }

    if (recipients.length === 0) return;

    // 5. Send individual notifications (one SMTP call per recipient to avoid duplicate alias delivery)
    const { sendTaskUpdateEmail, sendTaskStatusUpdateEmail } = await import("./mail");

    for (const recipient of recipients) {
      if (statusChanged) {
        await sendTaskStatusUpdateEmail({
          email: recipient.email,
          recipientName: recipient.name,
          taskName: updatedTask.name,
          projectName: updatedTask.projectName,
          updatedBy,
          oldStatus: existingTask.status,
          newStatus: updatedTask.status
        });
      }
      
      if (detailsChanged) {
        await sendTaskUpdateEmail({
          email: recipient.email,
          recipientName: recipient.name,
          taskName: updatedTask.name,
          projectName: updatedTask.projectName,
          updatedBy,
          changes: changesHtmlList.join("")
        });
      }
    }
  } catch (error) {
    console.error("Failed to send task update notifications:", error);
  }
}


export async function importTasks(
  tasks: any[],
  organizationId?: string | null
): Promise<{ count: number; imported: any[] }> {
  let count = 0;
  const imported: any[] = [];

  const projects = await prisma.project.findMany({
    where: organizationId ? { organizationId } : {},
  });

  for (const raw of tasks) {
    const rawName = raw.name ?? raw.Name ?? raw["Task Name"] ?? raw["task name"] ?? raw["TaskName"];
    const name = String(rawName || "").trim();
    if (!name) continue;

    // Match Project
    const rawProjectName = String(raw.projectName ?? raw["Project Name"] ?? raw["project name"] ?? raw["Project"] ?? "").trim();
    const rawProjectCode = String(raw.projectCode ?? raw["Project Code"] ?? raw["project code"] ?? "").trim();
    const rawProjectId = raw.projectId ?? raw["Project Id"] ?? raw["project id"];

    let matchedProject = projects.find(p => {
      if (rawProjectId && p.id === Number(rawProjectId)) return true;
      if (rawProjectCode && p.code.toLowerCase() === rawProjectCode.toLowerCase()) return true;
      if (rawProjectName && p.name.toLowerCase() === rawProjectName.toLowerCase()) return true;
      return false;
    });

    if (!matchedProject && rawProjectName) {
      matchedProject = projects.find(p =>
        p.name.toLowerCase().includes(rawProjectName.toLowerCase()) || rawProjectName.toLowerCase().includes(p.name.toLowerCase())
      );
    }

    if (!matchedProject) {
      console.warn(`No project found for task "${name}" (Project: "${rawProjectName}"). Skipping.`);
      continue;
    }

    // Status
    const rawStatus = String(raw.status ?? raw.Status ?? raw["Task Status"] ?? raw["task status"] ?? "").trim().toLowerCase();
    let status: TaskStatus = "In Progress";
    if (rawStatus.includes("complete") || rawStatus.includes("closed") || rawStatus.includes("finished")) {
      status = "Completed";
    } else if (rawStatus.includes("hold") || rawStatus.includes("suspend") || rawStatus.includes("pause")) {
      status = "On Hold";
    } else if (rawStatus.includes("not started") || rawStatus === "pending") {
      status = "Not Started";
    } else {
      status = "In Progress";
    }

    // Priority
    const rawPriority = String(raw.priority ?? raw.Priority ?? "").trim().toLowerCase();
    let priority: any = "Medium";
    if (rawPriority.includes("urgent") || rawPriority.includes("critical")) {
      priority = "Critical";
    } else if (rawPriority.includes("high")) {
      priority = "High";
    } else if (rawPriority.includes("low")) {
      priority = "Low";
    } else {
      priority = "Medium";
    }

    // Billing type
    const rawBillable = String(raw["Is Billable"] ?? raw.billingType ?? raw.isBillable ?? "").trim().toLowerCase();
    const billingType = (rawBillable === "no" || rawBillable === "false" || rawBillable === "non-billable") ? "non-billable" : "billable";

    // Dates
    const rawStartDate = raw["Start Date"] ?? raw.startDate ?? raw.date;
    const rawDueDate = raw["Deadline"] ?? raw.dueDate ?? raw.deadline;
    const startDate = parseDate(rawStartDate) || new Date();
    const dueDate = parseDate(rawDueDate);

    // Hours
    const rawWorkedHours = raw["Actual Hours"] ?? raw.workedHours ?? raw.actualHours;
    const workedHours = rawWorkedHours ? parseFloat(String(rawWorkedHours).replace(/[^0-9.]/g, "")) || 0 : 0;

    const rawEstHours = raw["Task Estimated Hours"] ?? raw.estimatedHours ?? raw.estimated_hours;
    const estimatedHours = rawEstHours ? parseFloat(String(rawEstHours).replace(/[^0-9.]/g, "")) || 0 : 0;

    // Description
    const rawDesc = raw["Task Description"] ?? raw.description ?? raw.Description;
    const description = rawDesc !== undefined && rawDesc !== null ? String(rawDesc).trim() || null : null;

    // Extra fields
    const rawCode = raw["Task Code"] ?? raw.code;
    const code = rawCode ? String(rawCode).trim() || null : null;

    const rawType = raw["Task Type"] ?? raw.taskType;
    const taskType = rawType ? String(rawType).trim() || null : null;

    const rawMilestone = raw["Milestone Description"] ?? raw.milestone;
    const milestone = rawMilestone ? String(rawMilestone).trim() || null : null;

    const rawCompletedPercent = raw["Completed (%)"] ?? raw.completedPercent;
    const completedPercent = rawCompletedPercent ? parseFloat(String(rawCompletedPercent).replace(/[^0-9.]/g, "")) || 0 : 0;

    const rawIsCompleted = raw["Is Completed"] ?? raw.isCompleted;
    const isCompleted = rawIsCompleted === true || String(rawIsCompleted).toLowerCase() === "yes" || status === "Completed";

    const rawEstCost = raw["Task Estimated Cost"] ?? raw.estimatedCost;
    const estimatedCost = rawEstCost ? parseFloat(String(rawEstCost).replace(/[^0-9.]/g, "")) || null : null;

    const rawActCost = raw["Actual Cost (US$)"] ?? raw.actualCost;
    const actualCost = rawActCost ? parseFloat(String(rawActCost).replace(/[^0-9.]/g, "")) || null : null;

    const rawBillableHours = raw["Billable Total Hours"] ?? raw.billableHours;
    const billableHours = rawBillableHours ? parseFloat(String(rawBillableHours).replace(/[^0-9.]/g, "")) || null : null;

    const rawNonBillableHours = raw["Non-Billable Total Hours"] ?? raw.nonBillableHours;
    const nonBillableHours = rawNonBillableHours ? parseFloat(String(rawNonBillableHours).replace(/[^0-9.]/g, "")) || null : null;

    const rawDuration = raw["Duration"] ?? raw.duration;
    const duration = rawDuration ? `${String(rawDuration).trim()} Hours` : null;

    const cleanTaskData = {
      projectName: matchedProject.name,
      name,
      code,
      startDate,
      dueDate,
      status,
      priority,
      workedHours,
      estimatedHours,
      description,
      taskType,
      milestone,
      completedPercent,
      isCompleted,
      estimatedCost,
      actualCost,
      billableHours,
      nonBillableHours,
      duration,
      billingType,
      organizationId: matchedProject.organizationId || organizationId || null,
    };

    const existing = await prisma.task.findFirst({
      where: {
        projectId: matchedProject.id,
        name,
      }
    });

    let result;
    if (existing) {
      result = await prisma.task.update({
        where: { id: existing.id },
        data: cleanTaskData,
      });
    } else {
      result = await prisma.task.create({
        data: {
          ...cleanTaskData,
          projectId: matchedProject.id,
        },
      });
    }

    imported.push(result);
    count++;
  }

  return { count, imported };
}

// initialTasks export removed, use fetchTasksAction instead
