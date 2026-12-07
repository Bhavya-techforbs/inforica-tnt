/**
 * Microsoft Teams Incoming Webhook Notifications Helper
 * Formats and delivers Adaptive Cards / MessageCards to MS Teams channels.
 */

const DEFAULT_APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";

interface ActionButton {
  name: string;
  url: string;
}

interface NotificationSection {
  activityTitle?: string;
  activitySubtitle?: string;
  activityImage?: string;
  facts?: Array<{ name: string; value: string }>;
  text?: string;
}

export interface TeamsMessageCard {
  title: string;
  summary: string;
  themeColor?: string; // Hex color without # (e.g. "22c55e" or "6366f1")
  sections?: NotificationSection[];
  actions?: ActionButton[];
}

/**
 * Sends a raw MessageCard payload to the configured Teams Incoming Webhook
 */
export async function sendTeamsMessageCard(
  card: TeamsMessageCard,
  customWebhookUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const webhookUrl = customWebhookUrl || process.env.TEAMS_INCOMING_WEBHOOK_URL;

  if (!webhookUrl) {
    // Gracefully ignore if webhook URL is not set
    return { success: false, error: "TEAMS_INCOMING_WEBHOOK_URL is not configured." };
  }

  const payload = {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    summary: card.summary || card.title,
    themeColor: card.themeColor || "0078D4", // Timeaura signature accent color
    title: card.title,
    sections: card.sections?.map(sec => ({
      activityTitle: sec.activityTitle,
      activitySubtitle: sec.activitySubtitle,
      activityImage: sec.activityImage,
      text: sec.text,
      facts: sec.facts
    })),
    potentialAction: card.actions?.map(act => ({
      "@type": "OpenUri",
      name: act.name,
      targets: [{ os: "default", uri: act.url }]
    }))
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn("Teams incoming webhook response error:", res.status, errText);
      return { success: false, error: `Teams returned status ${res.status}: ${errText}` };
    }

    return { success: true };
  } catch (err: any) {
    console.error("Failed to send Teams incoming webhook:", err);
    return { success: false, error: err.message || "Network error" };
  }
}

/**
 * Sends a notification when a new task is created or assigned
 */
export async function notifyTaskCreatedTeams(task: {
  id: number;
  name: string;
  projectName: string;
  creatorName?: string;
  assignees?: string[];
  priority?: string;
  dueDate?: string;
  billingType?: string;
}) {
  const facts = [
    { name: "Project", value: task.projectName || "General" },
    { name: "Priority", value: task.priority || "Medium" },
    { name: "Assignee(s)", value: task.assignees?.length ? task.assignees.join(", ") : "Unassigned (Task Queue)" }
  ];

  if (task.dueDate) {
    facts.push({ name: "Due Date", value: task.dueDate });
  }
  if (task.creatorName) {
    facts.push({ name: "Created By", value: task.creatorName });
  }

  return sendTeamsMessageCard({
    title: `📌 New Task: #${task.id} - ${task.name}`,
    summary: `New task "${task.name}" created in ${task.projectName}`,
    themeColor: "3B82F6", // Blue
    sections: [
      {
        activityTitle: `Task Assigned in **${task.projectName}**`,
        activitySubtitle: `Added by ${task.creatorName || "System"} on ${new Date().toLocaleDateString()}`,
        facts
      }
    ],
    actions: [
      {
        name: "View Task in Timeaura",
        url: `${DEFAULT_APP_URL}/admin/tasks?search=${encodeURIComponent(task.name)}`
      }
    ]
  });
}

/**
 * Sends a notification when a task's status changes (e.g. Completed or In Progress)
 */
export async function notifyTaskStatusChangedTeams(task: {
  id: number;
  name: string;
  projectName: string;
  oldStatus?: string;
  newStatus: string;
  updatedBy: string;
}) {
  const isCompleted = task.newStatus.toLowerCase() === "completed";
  const themeColor = isCompleted ? "10B981" : "F59E0B"; // Green for completed, Amber for in-progress

  return sendTeamsMessageCard({
    title: `${isCompleted ? "✅" : "⚡"} Task #${task.id} Status Updated`,
    summary: `Task "${task.name}" is now ${task.newStatus}`,
    themeColor,
    sections: [
      {
        activityTitle: `Status Changed to **${task.newStatus}**`,
        activitySubtitle: `Updated by ${task.updatedBy} on ${new Date().toLocaleDateString()}`,
        facts: [
          { name: "Task", value: `#${task.id} - ${task.name}` },
          { name: "Project", value: task.projectName || "General" },
          { name: "Previous Status", value: task.oldStatus || "Pending" },
          { name: "New Status", value: task.newStatus }
        ]
      }
    ],
    actions: [
      {
        name: "Open Task",
        url: `${DEFAULT_APP_URL}/admin/tasks?search=${encodeURIComponent(task.name)}`
      }
    ]
  });
}

/**
 * Sends a notification when an employee submits their weekly timesheet
 */
export async function notifyTimesheetSubmittedTeams(timesheet: {
  employeeName: string;
  employeeEmail?: string;
  weekStart: string;
}) {
  return sendTeamsMessageCard({
    title: `📬 Weekly Timesheet Submitted: ${timesheet.employeeName}`,
    summary: `${timesheet.employeeName} submitted their timesheet for week ${timesheet.weekStart}`,
    themeColor: "8B5CF6", // Purple
    sections: [
      {
        activityTitle: `Timesheet awaiting manager review`,
        activitySubtitle: `Submitted on ${new Date().toLocaleDateString()}`,
        facts: [
          { name: "Employee", value: timesheet.employeeName },
          { name: "Week Starting", value: timesheet.weekStart },
          { name: "Status", value: "Submitted (Awaiting Approval)" }
        ]
      }
    ],
    actions: [
      {
        name: "Review Timesheets",
        url: `${DEFAULT_APP_URL}/admin/timesheet`
      }
    ]
  });
}

/**
 * Sends a notification on attendance clock-in / clock-out
 */
export async function notifyAttendanceTeams(attendance: {
  employeeName: string;
  action: "Clock In" | "Clock Out" | "Paused" | "Resumed";
  timeStr: string;
  totalTimeToday?: string;
}) {
  const isClockIn = attendance.action === "Clock In";
  const themeColor = isClockIn ? "10B981" : "EF4444";

  const facts = [
    { name: "Employee", value: attendance.employeeName },
    { name: "Action", value: attendance.action },
    { name: "Time", value: attendance.timeStr }
  ];

  if (attendance.totalTimeToday) {
    facts.push({ name: "Today's Total Hours", value: attendance.totalTimeToday });
  }

  return sendTeamsMessageCard({
    title: `${isClockIn ? "🟢" : "🔴"} Attendance: ${attendance.employeeName} (${attendance.action})`,
    summary: `${attendance.employeeName} ${attendance.action.toLowerCase()} at ${attendance.timeStr}`,
    themeColor,
    sections: [
      {
        activityTitle: `Attendance Activity`,
        facts
      }
    ]
  });
}
