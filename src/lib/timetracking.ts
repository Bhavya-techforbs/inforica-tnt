import pool from "./db";

export type DailyTimeStatus = "Not Started" | "Clocked In" | "Paused" | "Clocked Out";

export type DailyTime = {
    id: number;
    employeeId: number;
    date: string;
    status: DailyTimeStatus;
    totalSeconds: number;
    lastClockInTime: string | null;
};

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

// Helper to sanitize dates for Next.js actions
function formatRow(row: any): DailyTime {
    return {
        id: row.id,
        employeeId: row.employeeId,
        date: formatDate(row.date) || "",
        status: row.status as DailyTimeStatus,
        totalSeconds: row.totalSeconds || 0,
        lastClockInTime: row.lastClockInTime ? new Date(row.lastClockInTime).toISOString() : null
    };
}

export async function getDailyTime(employeeId: number, date: string): Promise<DailyTime | null> {
    const row = await pool.dailyTime.findUnique({
        where: {
            employeeId_date: {
                employeeId,
                date: parseDate(date)!
            }
        }
    });
    if (!row) return null;
    return formatRow(row);
}

export async function clockIn(employeeId: number, date: string): Promise<DailyTime> {
    const existing = await getDailyTime(employeeId, date);
    
    if (!existing) {
        const created = await pool.dailyTime.create({
            data: {
                employeeId,
                date: parseDate(date)!,
                status: 'Clocked In',
                lastClockInTime: new Date(),
            }
        });
        return formatRow(created);
    }

    if (existing.status === "Clocked Out") {
        throw new Error("Already clocked out for the day.");
    }

    if (existing.status !== "Clocked In") {
        const updated = await pool.dailyTime.update({
            where: { id: existing.id },
            data: {
                status: 'Clocked In',
                lastClockInTime: new Date(),
            }
        });
        return formatRow(updated);
    }
    return existing;
}

export async function pauseTime(employeeId: number, date: string): Promise<DailyTime> {
    const existing = await getDailyTime(employeeId, date);
    if (!existing) throw new Error("No time record found.");
    if (existing.status !== "Clocked In") return existing; 

    const now = new Date();
    const lastClockIn = existing.lastClockInTime ? new Date(existing.lastClockInTime) : now;
    const elapsedSeconds = Math.floor((now.getTime() - lastClockIn.getTime()) / 1000);
    const newSeconds = existing.totalSeconds + Math.max(0, elapsedSeconds);

    const updated = await pool.dailyTime.update({
        where: { id: existing.id },
        data: {
            status: 'Paused',
            totalSeconds: newSeconds,
            lastClockInTime: null,
        }
    });
    return formatRow(updated);
}

export async function clockOut(employeeId: number, date: string): Promise<DailyTime> {
    const existing = await getDailyTime(employeeId, date);
    if (!existing) {
         const created = await pool.dailyTime.create({
            data: {
                employeeId,
                date: parseDate(date)!,
                status: 'Clocked Out',
                totalSeconds: 0,
            }
         });
         return formatRow(created);
    }
    if (existing.status === "Clocked Out") return existing;
    
    let newSeconds = existing.totalSeconds;
    if (existing.status === "Clocked In") {
        const now = new Date();
        const lastClockIn = existing.lastClockInTime ? new Date(existing.lastClockInTime) : now;
        const elapsedSeconds = Math.floor((now.getTime() - lastClockIn.getTime()) / 1000);
        newSeconds += Math.max(0, elapsedSeconds);
    }

    const updated = await pool.dailyTime.update({
        where: { id: existing.id },
        data: {
            status: 'Clocked Out',
            totalSeconds: newSeconds,
            lastClockInTime: null,
        }
    });
    return formatRow(updated);
}
