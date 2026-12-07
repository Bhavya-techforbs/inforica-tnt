import pool from "./db";
import type { Notification } from "@/types";

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

export async function syncBirthdayNotifications(): Promise<void> {
    try {
        const today = new Date();
        const todayYear = today.getFullYear();
        const todayMonth = today.getMonth(); // 0-11
        const todayDate = today.getDate();
        const todayMidnight = new Date(todayYear, todayMonth, todayDate);

        // Fetch all active employees
        const employees = await pool.employee.findMany({
            select: {
                id: true,
                firstName: true,
                lastName: true,
                dob: true,
            },
        });

        const allUserIds = employees.map((e) => e.id);
        if (allUserIds.length === 0) return;

        for (const emp of employees) {
            if (!emp.dob || !emp.dob.trim()) continue;
            const raw = emp.dob.trim();
            let month: number | null = null;
            let day: number | null = null;

            if (raw.includes("-") || raw.includes("/")) {
                const parts = raw.split(/[-/]/);
                if (parts.length >= 3) {
                    if (parts[0].length === 4) {
                        month = parseInt(parts[1], 10);
                        day = parseInt(parts[2], 10);
                    } else {
                        month = parseInt(parts[0], 10);
                        day = parseInt(parts[1], 10);
                    }
                }
            } else {
                const d = new Date(raw);
                if (!isNaN(d.getTime())) {
                    month = d.getUTCMonth() + 1;
                    day = d.getUTCDate();
                }
            }

            if (!month || !day || isNaN(month) || isNaN(day) || month < 1 || month > 12 || day < 1 || day > 31) {
                continue;
            }

            const fullName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || `Employee #${emp.id}`;
            const monthName = MONTH_NAMES[month - 1];
            const dateStr = `${monthName} ${day}`;

            // Calculate upcoming birthday date for this year or next
            let bdayYear = todayYear;
            let bdayDate = new Date(todayYear, month - 1, day);
            if (bdayDate < todayMidnight) {
                bdayYear = todayYear + 1;
                bdayDate = new Date(todayYear + 1, month - 1, day);
            }

            const diffTime = bdayDate.getTime() - todayMidnight.getTime();
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

            let message: string | null = null;
            let milestoneKey = "";

            if (diffDays === 0) {
                // Birthday Day celebration notification
                milestoneKey = `bday-${emp.id}-${bdayYear}-d0`;
                message = `🎉 Happy Birthday ${fullName}! Today is ${fullName}'s birthday! Let's celebrate and wish them a wonderful day! 🎂🎈 [${milestoneKey}]`;
            } else if (diffDays === 1) {
                // 1 day left (Tomorrow)
                milestoneKey = `bday-${emp.id}-${bdayYear}-d1`;
                message = `🎂 Birthday Reminder: Tomorrow is ${fullName}'s birthday! (${dateStr}) 🎉 [${milestoneKey}]`;
            } else if (diffDays >= 2 && diffDays <= 7) {
                // Last 7 days countdown (days 2 to 7)
                milestoneKey = `bday-${emp.id}-${bdayYear}-d${diffDays}`;
                message = `🎂 Upcoming Birthday: ${fullName}'s birthday is in ${diffDays} days (${dateStr}) [${milestoneKey}]`;
            } else if (diffDays === 15) {
                // 15 days milestone
                milestoneKey = `bday-${emp.id}-${bdayYear}-d15`;
                message = `🎂 Upcoming Birthday: ${fullName}'s birthday is in 15 days (${dateStr}) [${milestoneKey}]`;
            } else if (diffDays === 30) {
                // 30 days milestone
                milestoneKey = `bday-${emp.id}-${bdayYear}-d30`;
                message = `🎂 Upcoming Birthday: ${fullName}'s birthday is in 30 days (${dateStr}) [${milestoneKey}]`;
            } else if (diffDays === 45) {
                // 45 days milestone
                milestoneKey = `bday-${emp.id}-${bdayYear}-d45`;
                message = `🎂 Upcoming Birthday: ${fullName}'s birthday is in 45 days (${dateStr}) [${milestoneKey}]`;
            }

            if (message && milestoneKey) {
                // Check if notification for this milestone has already been generated
                const existing = await pool.notification.findFirst({
                    where: {
                        message: {
                            contains: milestoneKey,
                        },
                    },
                    select: { id: true },
                });

                if (!existing) {
                    await pool.notification.createMany({
                        data: allUserIds.map((userId) => ({
                            userId,
                            message: message!,
                        })),
                    });
                }
            }
        }
    } catch (err) {
        console.error("Error in syncBirthdayNotifications:", err);
    }
}

export async function getNotifications(userId: number): Promise<Notification[]> {
    await syncBirthdayNotifications();
    const notifications = await pool.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
    return notifications.map(n => ({
        id: n.id,
        userId: n.userId,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
    }));
}

export async function addNotification(userId: number, message: string): Promise<Notification> {
    const n = await pool.notification.create({
        data: { userId, message },
    });
    return {
        id: n.id,
        userId: n.userId,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
    };
}

export async function markNotificationRead(id: number): Promise<Notification> {
    const n = await pool.notification.update({
        where: { id },
        data: { isRead: true },
    });
    return {
        id: n.id,
        userId: n.userId,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
    };
}

export async function markAllNotificationsRead(userId: number): Promise<void> {
    await pool.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
    });
}

export async function addNotifications(userIds: number[], message: string): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds.filter(id => id && typeof id === "number" && !isNaN(id))));
    if (uniqueIds.length === 0) return;
    try {
        await pool.notification.createMany({
            data: uniqueIds.map(userId => ({ userId, message })),
        });
    } catch (err) {
        console.error("Failed to addNotifications:", err);
    }
}

export async function getAdminUserIds(): Promise<number[]> {
    const admins = await pool.employee.findMany({
        where: {
            role: {
                in: ['admin', 'teamLead'],
            },
        },
        select: { id: true },
    });
    return admins.map((row) => row.id);
}
