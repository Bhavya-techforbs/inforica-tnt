import pool from "./db";

function parseTrashDate(d: any): Date | null {
  if (!d) return null;
  try {
    const parsed = new Date(d);
    return isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
}

export type TrashItemType = "Employee" | "Client" | "Project" | "Task";

export interface TrashItem {
  id: number;
  userId: number;
  entityType: TrashItemType;
  entityId: number;
  entityData: any; // JSON
  createdAt: string;
}

export async function moveToTrash(
  userId: number,
  entityType: TrashItemType,
  entityId: number,
  entityData: any
): Promise<void> {
  await pool.trash.create({
    data: {
      userId,
      entityType,
      entityId,
      entityData: entityData as any,
    }
  });
}

export async function getTrashForUser(userId: number): Promise<TrashItem[]> {
  const items = await pool.trash.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' }
  });
  return items.map(item => ({
    id: item.id,
    userId: item.userId,
    entityType: item.entityType as TrashItemType,
    entityId: item.entityId,
    entityData: item.entityData,
    createdAt: item.createdAt.toISOString()
  }));
}

export async function getAllTrash(): Promise<TrashItem[]> {
  const items = await pool.trash.findMany({
    orderBy: { createdAt: 'desc' }
  });
  return items.map(item => ({
    id: item.id,
    userId: item.userId,
    entityType: item.entityType as TrashItemType,
    entityId: item.entityId,
    entityData: item.entityData,
    createdAt: item.createdAt.toISOString()
  }));
}

export async function restoreFromTrash(trashId: number): Promise<void> {
  const item = await pool.trash.findUnique({
    where: { id: trashId }
  });

  if (!item) {
    throw new Error("Trash item not found");
  }

  const { entityType, entityData: rawData } = item;
  const entityData = rawData as any;

  try {
    switch (entityType) {
      case "Employee":
        await pool.employee.create({
          data: {
            id: entityData.id,
            firstName: entityData.firstName,
            lastName: entityData.lastName,
            email: entityData.email,
            password: entityData.password,
            role: entityData.role,
            code: entityData.code || null,
            department: entityData.department || null,
            departmentId: entityData.departmentId || null,
            location: entityData.location || null,
            shift: entityData.shift || null,
            address: entityData.address || null,
            city: entityData.city || null,
            stateRegion: entityData.stateRegion || null,
            country: entityData.country || null,
            zip: entityData.zip || null,
            phone: entityData.phone || null,
            hireDate: entityData.hireDate || null,
            terminationDate: entityData.terminationDate || null,
            dob: entityData.dob || null,
            workType: entityData.workType || null,
            billingType: entityData.billingType || null,
            employeeRate: entityData.employeeRate || null,
            employeeCurrency: entityData.employeeCurrency || "USD",
            billingRateType: entityData.billingRateType || null,
            billingCurrency: entityData.billingCurrency || "USD",
            billingStart: entityData.billingStart || null,
            billingEnd: entityData.billingEnd || null,
            createdAt: entityData.createdAt ? new Date(entityData.createdAt) : undefined,
            updatedAt: entityData.updatedAt ? new Date(entityData.updatedAt) : undefined,
          }
        });

        if (entityData.timesheets && entityData.timesheets.length > 0) {
          await pool.timesheet.createMany({
            data: entityData.timesheets.map((ts: any) => ({
              id: ts.id,
              employeeId: ts.employeeId,
              weekStart: parseTrashDate(ts.weekStart) || new Date(),
              status: ts.status || "Not Submitted",
              rejectionComment: ts.rejectionComment || null,
              createdAt: ts.createdAt ? new Date(ts.createdAt) : undefined,
              updatedAt: ts.updatedAt ? new Date(ts.updatedAt) : undefined,
            })),
            skipDuplicates: true,
          });
        }

        if (entityData.dailyTimes && entityData.dailyTimes.length > 0) {
          await pool.dailyTime.createMany({
            data: entityData.dailyTimes.map((dt: any) => ({
              id: dt.id,
              employeeId: dt.employeeId,
              date: parseTrashDate(dt.date) || new Date(),
              status: dt.status || "Not Started",
              totalSeconds: dt.totalSeconds || 0,
              lastClockInTime: dt.lastClockInTime ? new Date(dt.lastClockInTime) : null,
              createdAt: dt.createdAt ? new Date(dt.createdAt) : undefined,
              updatedAt: dt.updatedAt ? new Date(dt.updatedAt) : undefined,
            })),
            skipDuplicates: true,
          });
        }

        if (entityData.notifications && entityData.notifications.length > 0) {
          await pool.notification.createMany({
            data: entityData.notifications.map((nt: any) => ({
              id: nt.id,
              userId: nt.userId,
              message: nt.message,
              isRead: nt.isRead ?? false,
              createdAt: nt.createdAt ? new Date(nt.createdAt) : undefined,
            })),
            skipDuplicates: true,
          });
        }
        break;

      case "Client":
        await pool.client.create({
          data: {
            id: entityData.id,
            name: entityData.name,
            nickname: entityData.nickname || null,
            email: entityData.email || null,
            country: entityData.country || null,
            address: entityData.address || null,
            city: entityData.city || null,
            stateRegion: entityData.stateRegion || null,
            zip: entityData.zip || null,
            contactNumber: entityData.contactNumber || null,
            defaultRate: entityData.defaultRate || null,
            fixedBidMode: entityData.fixedBidMode ?? false,
            status: entityData.status || "Active",
            createdAt: entityData.createdAt ? new Date(entityData.createdAt) : undefined,
            updatedAt: entityData.updatedAt ? new Date(entityData.updatedAt) : undefined,
          }
        });

        if (entityData.projects && entityData.projects.length > 0) {
          for (const proj of entityData.projects) {
            await pool.project.upsert({
              where: { id: proj.id },
              update: {},
              create: {
                id: proj.id,
                name: proj.name,
                code: proj.code,
                clientId: proj.clientId,
                clientName: proj.clientName,
                teamLeadId: proj.teamLeadId || null,
                managerId: proj.managerId || null,
                coordinatorId: proj.coordinatorId || null,
                defaultBillingRate: proj.defaultBillingRate || null,
                billingType: proj.billingType || null,
                fixedCost: proj.fixedCost || null,
                startDate: proj.startDate || null,
                endDate: proj.endDate || null,
                invoiceFileName: proj.invoiceFileName || null,
                description: proj.description || null,
                duration: proj.duration || null,
                estimatedCost: proj.estimatedCost || null,
                status: proj.status || "Active",
                createdAt: proj.createdAt ? new Date(proj.createdAt) : undefined,
                updatedAt: proj.updatedAt ? new Date(proj.updatedAt) : undefined,
              }
            });

            if (proj.teamMemberIds && proj.teamMemberIds.length > 0) {
              await pool.project.update({
                where: { id: proj.id },
                data: {
                  teamMembers: {
                    connect: proj.teamMemberIds.map((empId: number) => ({ id: empId }))
                  }
                }
              });
            }

            if (proj.tasks && proj.tasks.length > 0) {
              for (const task of proj.tasks) {
                await pool.task.upsert({
                  where: { id: task.id },
                  update: {},
                  create: {
                    id: task.id,
                    projectId: task.projectId,
                    projectName: task.projectName,
                    name: task.name,
                    workedHours: task.workedHours || 0,
                    estimatedHours: task.estimatedHours || 0,
                    startDate: parseTrashDate(task.startDate ?? task.date) || new Date(),
                    dueDate: parseTrashDate(task.dueDate) || null,
                    reportedTo: task.reportedTo || null,
                    status: task.status || "Not Started",
                    description: task.description || null,
                    workDescription: task.workDescription || null,
                    attachmentFileNames: task.attachmentFileNames || [],
                    billingType: task.billingType || "billable",
                    createdAt: task.createdAt ? new Date(task.createdAt) : undefined,
                    updatedAt: task.updatedAt ? new Date(task.updatedAt) : undefined,
                  }
                });

                if (task.assigneeIds && task.assigneeIds.length > 0) {
                  await pool.task.update({
                    where: { id: task.id },
                    data: {
                      assignees: {
                        connect: task.assigneeIds.map((empId: number) => ({ id: empId }))
                      }
                    }
                  });
                }
              }
            }
          }
        }
        break;

      case "Project":
        await pool.project.create({
          data: {
            id: entityData.id,
            name: entityData.name,
            code: entityData.code,
            clientId: entityData.clientId,
            clientName: entityData.clientName,
            teamLeadId: entityData.teamLeadId || null,
            managerId: entityData.managerId || null,
            coordinatorId: entityData.coordinatorId || null,
            defaultBillingRate: entityData.defaultBillingRate || null,
            billingType: entityData.billingType || null,
            fixedCost: entityData.fixedCost || null,
            startDate: entityData.startDate || null,
            endDate: entityData.endDate || null,
            invoiceFileName: entityData.invoiceFileName || null,
            description: entityData.description || null,
            duration: entityData.duration || null,
            estimatedCost: entityData.estimatedCost || null,
            status: entityData.status || "Active",
            createdAt: entityData.createdAt ? new Date(entityData.createdAt) : undefined,
            updatedAt: entityData.updatedAt ? new Date(entityData.updatedAt) : undefined,
          }
        });

        if (entityData.teamMemberIds && entityData.teamMemberIds.length > 0) {
          await pool.project.update({
            where: { id: entityData.id },
            data: {
              teamMembers: {
                connect: entityData.teamMemberIds.map((empId: number) => ({ id: empId }))
              }
            }
          });
        }

        if (entityData.tasks && entityData.tasks.length > 0) {
          for (const task of entityData.tasks) {
            await pool.task.upsert({
              where: { id: task.id },
              update: {},
              create: {
                id: task.id,
                projectId: task.projectId,
                projectName: task.projectName,
                name: task.name,
                workedHours: task.workedHours || 0,
                estimatedHours: task.estimatedHours || 0,
                startDate: parseTrashDate(task.startDate ?? task.date) || new Date(),
                dueDate: parseTrashDate(task.dueDate) || null,
                reportedTo: task.reportedTo || null,
                status: task.status || "Not Started",
                description: task.description || null,
                workDescription: task.workDescription || null,
                attachmentFileNames: task.attachmentFileNames || [],
                billingType: task.billingType || "billable",
                createdAt: task.createdAt ? new Date(task.createdAt) : undefined,
                updatedAt: task.updatedAt ? new Date(task.updatedAt) : undefined,
              }
            });

            if (task.assigneeIds && task.assigneeIds.length > 0) {
              await pool.task.update({
                where: { id: task.id },
                data: {
                  assignees: {
                    connect: task.assigneeIds.map((empId: number) => ({ id: empId }))
                  }
                }
              });
            }
          }
        }
        break;

      case "Task":
        await pool.task.create({
          data: {
            id: entityData.id,
            projectId: entityData.projectId,
            projectName: entityData.projectName,
            name: entityData.name,
            workedHours: entityData.workedHours || 0,
            estimatedHours: entityData.estimatedHours || 0,
            startDate: parseTrashDate(entityData.startDate ?? entityData.date) || new Date(),
            dueDate: parseTrashDate(entityData.dueDate) || null,
            reportedTo: entityData.reportedTo || null,
            status: entityData.status || "Not Started",
            description: entityData.description || null,
            workDescription: entityData.workDescription || null,
            attachmentFileNames: entityData.attachmentFileNames || [],
            billingType: entityData.billingType || "billable",
            createdAt: entityData.createdAt ? new Date(entityData.createdAt) : undefined,
            updatedAt: entityData.updatedAt ? new Date(entityData.updatedAt) : undefined,
          }
        });

        if (entityData.assigneeIds && entityData.assigneeIds.length > 0) {
          await pool.task.update({
            where: { id: entityData.id },
            data: {
              assignees: {
                connect: entityData.assigneeIds.map((empId: number) => ({ id: empId }))
              }
            }
          });
        }
        break;

      default:
        throw new Error("Unknown entity type");
    }

    await hardDeleteTrash(trashId);
  } catch (err: any) {
    if (err.code === "P2002") {
      throw new Error(`Failed to restore: An item with the same identifier already exists.`);
    }
    throw new Error(`Restore failed: ${err.message}`);
  }
}

export async function hardDeleteTrash(trashId: number): Promise<void> {
  await pool.trash.delete({
    where: { id: trashId }
  });
}

export async function cleanupTrash(): Promise<void> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  await pool.trash.deleteMany({
    where: {
      createdAt: {
        lt: thirtyDaysAgo
      }
    }
  });
}
