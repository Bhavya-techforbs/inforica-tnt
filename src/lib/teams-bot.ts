import prisma from "./db";
import bcrypt from "bcryptjs";
import { clockIn, clockOut, pauseTime, getDailyTime } from "./timetracking";
import { getTasks } from "./tasks";
import { getEmployeeTimesheets, upsertTimesheet } from "./timesheets";

export interface BotUserContext {
  teamsUserId: string;
  teamsUserName?: string;
  teamsTenantId?: string;
  conversationId?: string;
  serviceUrl?: string;
}

export interface BotResponse {
  text: string;
  suggestedActions?: string[];
}

/**
 * Generates a 6-digit pairing code for an employee (valid for 15 minutes)
 */
export async function generatePairingCode(employeeId: number): Promise<string> {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

  const existing = await prisma.teamsIntegration.findUnique({
    where: { employeeId }
  });

  if (existing) {
    await prisma.teamsIntegration.update({
      where: { employeeId },
      data: {
        pairingCode: code,
        pairingExpires: expires
      }
    });
  } else {
    // Temporary placeholder record until linked with Teams User ID
    await prisma.teamsIntegration.create({
      data: {
        employeeId,
        teamsUserId: `pending_${employeeId}_${Date.now()}`,
        pairingCode: code,
        pairingExpires: expires
      }
    });
  }

  return code;
}

/**
 * Gets integration status for a web app employee
 */
export async function getEmployeeTeamsStatus(employeeId: number) {
  const integration = await prisma.teamsIntegration.findUnique({
    where: { employeeId }
  });

  if (!integration || integration.teamsUserId.startsWith("pending_")) {
    return {
      isLinked: false,
      teamsUserName: null,
      pairingCode: integration?.pairingCode || null,
      pairingExpires: integration?.pairingExpires || null
    };
  }

  return {
    isLinked: true,
    teamsUserName: integration.teamsUserName,
    teamsUserId: integration.teamsUserId,
    createdAt: integration.createdAt
  };
}

/**
 * Links a Teams user to an employee using the 6-digit pairing code
 */
export async function linkWithPairingCode(context: BotUserContext, code: string) {
  const cleanCode = code.trim();
  const record = await prisma.teamsIntegration.findFirst({
    where: {
      pairingCode: cleanCode,
      pairingExpires: {
        gt: new Date()
      }
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true
        }
      }
    }
  });

  if (!record) {
    return {
      success: false,
      message: "⚠️ Invalid or expired pairing code. Please generate a new 6-digit code in **Timeaura Settings > MS Teams Integration**."
    };
  }

  // Check if this Teams user is already linked to another employee
  const existingForTeamsUser = await prisma.teamsIntegration.findUnique({
    where: { teamsUserId: context.teamsUserId }
  });

  if (existingForTeamsUser && existingForTeamsUser.employeeId !== record.employeeId) {
    await prisma.teamsIntegration.delete({
      where: { id: existingForTeamsUser.id }
    });
  }

  await prisma.teamsIntegration.update({
    where: { id: record.id },
    data: {
      teamsUserId: context.teamsUserId,
      teamsUserName: context.teamsUserName || null,
      teamsTenantId: context.teamsTenantId || null,
      conversationId: context.conversationId || null,
      serviceUrl: context.serviceUrl || null,
      pairingCode: null,
      pairingExpires: null
    }
  });

  return {
    success: true,
    message: `🎉 **Successfully Linked!**\n\nWelcome, **${record.employee.firstName} ${record.employee.lastName}** (\`${record.employee.email}\`).\n\nYou can now manage your time, tasks, and timesheets right from Microsoft Teams.\n\nType \`#help\` to view available commands.`,
    employee: record.employee
  };
}

/**
 * Links a Teams user using their Timeaura Web App credentials (email & password)
 */
export async function linkWithCredentials(context: BotUserContext, email: string, password: string) {
  const employee = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() }
  });

  if (!employee) {
    return {
      success: false,
      message: "❌ **Login Failed**: No Timeaura account found with that email address."
    };
  }

  const isPasswordValid = await bcrypt.compare(password, employee.password);
  if (!isPasswordValid) {
    return {
      success: false,
      message: "❌ **Login Failed**: Incorrect Timeaura password."
    };
  }

  // Upsert Teams Integration for this employee
  await prisma.teamsIntegration.upsert({
    where: { employeeId: employee.id },
    update: {
      teamsUserId: context.teamsUserId,
      teamsUserName: context.teamsUserName || null,
      teamsTenantId: context.teamsTenantId || null,
      conversationId: context.conversationId || null,
      serviceUrl: context.serviceUrl || null,
      pairingCode: null,
      pairingExpires: null
    },
    create: {
      employeeId: employee.id,
      teamsUserId: context.teamsUserId,
      teamsUserName: context.teamsUserName || null,
      teamsTenantId: context.teamsTenantId || null,
      conversationId: context.conversationId || null,
      serviceUrl: context.serviceUrl || null
    }
  });

  return {
    success: true,
    message: `🎉 **Logged in successfully!**\n\nWelcome, **${employee.firstName} ${employee.lastName}** (\`${employee.email}\`). Your Microsoft Teams account is now connected to Timeaura.\n\nType \`#help\` to get started.`,
    employee
  };
}

/**
 * Unlinks a Teams account
 */
export async function unlinkTeamsAccount(context: BotUserContext) {
  const existing = await prisma.teamsIntegration.findUnique({
    where: { teamsUserId: context.teamsUserId }
  });

  if (!existing) {
    return {
      success: false,
      message: "ℹ️ Your Microsoft Teams account is not currently linked to any Timeaura profile."
    };
  }

  await prisma.teamsIntegration.delete({
    where: { id: existing.id }
  });

  return {
    success: true,
    message: "🔌 **Unlinked**: Your Microsoft Teams account has been disconnected from Timeaura."
  };
}

/**
 * Retrieves the Timeaura Employee linked to the Teams User
 */
export async function getEmployeeByTeamsUser(teamsUserId: string) {
  const integration = await prisma.teamsIntegration.findUnique({
    where: { teamsUserId },
    include: {
      employee: true
    }
  });

  if (!integration || integration.teamsUserId.startsWith("pending_")) {
    return null;
  }

  return integration.employee;
}

/**
 * Formats seconds into HH:MM:SS
 */
function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, "0")}h ${minutes.toString().padStart(2, "0")}m ${seconds.toString().padStart(2, "0")}s`;
}

/**
 * Gets today's date in YYYY-MM-DD
 */
function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Gets current week start (Monday) in YYYY-MM-DD
 */
function getWeekStartDateString(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  const monday = new Date(d.setDate(diff));
  const year = monday.getFullYear();
  const month = String(monday.getMonth() + 1).padStart(2, "0");
  const dateNum = String(monday.getDate()).padStart(2, "0");
  return `${year}-${month}-${dateNum}`;
}

/**
 * Core Bot Command Processing Pipeline
 */
export async function handleBotCommand(
  rawText: string,
  context: BotUserContext
): Promise<BotResponse> {
  // Clean message: remove XML/HTML mentions like <at>BotName</at>
  let cleanText = rawText
    .replace(/<at>.*?<\/at>/gi, "")
    .replace(/<[^>]+>/g, "")
    .trim();

  // Normalize: if user typed @bot #command or @bot command or #command
  cleanText = cleanText.replace(/^[@#!/\s]+/, "");

  if (!cleanText) {
    return {
      text: "👋 **Hello!** I am the **Timeaura Bot**.\n\nType `#help` to see all available commands, or `#link <code>` to connect your account."
    };
  }

  const parts = cleanText.split(/\s+/);
  const command = parts[0].toLowerCase();
  const args = parts.slice(1);

  // --- 1. UNLINK COMMAND ---
  if (command === "unlink" || command === "logout") {
    const result = await unlinkTeamsAccount(context);
    return { text: result.message };
  }

  // --- 2. LINK / LOGIN COMMANDS ---
  if (command === "link" || command === "pair") {
    if (!args[0]) {
      return {
        text: "⚠️ **Usage:** `#link <6-digit-code>`\n\nTo get a pairing code, go to your Timeaura Web App -> **Settings / Profile > MS Teams Integration** and click *Generate Pairing Code*."
      };
    }
    const result = await linkWithPairingCode(context, args[0]);
    return { text: result.message };
  }

  if (command === "login") {
    if (args.length < 2) {
      return {
        text: "⚠️ **Usage:** `#login <email> <password>`\n\n*(Note: For security, we recommend using `#link <code>` with a pairing code, or sending your password only in a private 1-on-1 chat with the Bot).*"
      };
    }
    const email = args[0];
    const password = args.slice(1).join(" ");
    const result = await linkWithCredentials(context, email, password);
    return { text: result.message };
  }

  // --- 3. HELP COMMAND (Always accessible) ---
  if (command === "help" || command === "?" || command === "commands") {
    return {
      text: `### 🕒 **Timeaura MS Teams Bot Commands**

Manage your daily attendance, tasks, and timesheets directly from Microsoft Teams using your **Timeaura Web App credentials**.

---

#### 🔐 **Account Connection**
- \`#link <code>\` — Connect using 6-digit pairing code from Timeaura
- \`#login <email> <password>\` — Connect using Timeaura login credentials (1:1 chat)
- \`#whoami\` — View currently linked Timeaura user profile
- \`#unlink\` — Disconnect your MS Teams account

#### ⏱️ **Time Tracking & Attendance**
- \`#clockin\` (or \`#in\`) — Clock in for today
- \`#clockout\` (or \`#out\`) — Clock out for today
- \`#pause\` — Pause active work timer
- \`#resume\` — Resume paused work timer
- \`#status\` — Check current clock-in state & today's logged hours

#### 📋 **Tasks**
- \`#tasks\` (or \`#mytasks\`) — List your assigned tasks
- \`#task <taskId>\` — Show details for a specific task
- \`#task-status <taskId> <Status>\` — Update task status (e.g. \`#task-status 42 "In Progress"\`)
- \`#logtime <taskId> <hours> [notes]\` — Log worked hours on a task (e.g. \`#logtime 42 2.5 Fixed login bug\`)

#### 📅 **Timesheets**
- \`#timesheet\` — View current week timesheet status
- \`#timesheet submit\` — Submit current weekly timesheet for manager review

*Tip: You can use commands with or without \`#\` (e.g., \`#clockin\` or \`clockin\`).*`
    };
  }

  // --- RESOLVE AUTHENTICATED EMPLOYEE ---
  const employee = await getEmployeeByTeamsUser(context.teamsUserId);

  if (!employee) {
    return {
      text: `🔒 **Account Not Linked**\n\nYou must connect your **Timeaura Web App account** before executing actions.\n\n**How to connect:**\n1. **Option A (Pairing Code):** Go to Timeaura Web App -> **Profile / Settings > MS Teams Integration**, copy your 6-digit code and reply:\n   \`#link <your-code>\`\n2. **Option B (Direct Login):** Reply in this private chat:\n   \`#login <email> <password>\``,
      suggestedActions: ["#help"]
    };
  }

  const todayStr = getTodayDateString();

  // --- 4. WHOAMI / PROFILE ---
  if (command === "whoami" || command === "profile" || command === "me") {
    return {
      text: `👤 **Linked Timeaura Account**\n\n- **Name:** ${employee.firstName} ${employee.lastName}\n- **Email:** \`${employee.email}\`\n- **Role:** \`${employee.role}\`\n- **Employee ID:** \`#${employee.id}\`\n- **Department:** ${employee.department || "General"}\n\n*All bot actions are authorized using your Timeaura web credentials.*`
    };
  }

  // --- 5. TIME TRACKING COMMANDS ---
  if (command === "clockin" || command === "in") {
    try {
      const dt = await clockIn(employee.id, todayStr);
      return {
        text: `🟢 **Clocked In Successfully!**\n\n- **Employee:** ${employee.firstName} ${employee.lastName}\n- **Date:** ${todayStr}\n- **Status:** \`${dt.status}\`\n- **Total Today:** ${formatDuration(dt.totalSeconds)}\n\nHave a productive day!`
      };
    } catch (err: any) {
      return { text: `❌ **Error clocking in:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "clockout" || command === "out") {
    try {
      const dt = await clockOut(employee.id, todayStr);
      return {
        text: `🔴 **Clocked Out Successfully!**\n\n- **Employee:** ${employee.firstName} ${employee.lastName}\n- **Date:** ${todayStr}\n- **Status:** \`${dt.status}\`\n- **Total Logged Today:** **${formatDuration(dt.totalSeconds)}**\n\nGreat job today!`
      };
    } catch (err: any) {
      return { text: `❌ **Error clocking out:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "pause") {
    try {
      const dt = await pauseTime(employee.id, todayStr);
      return {
        text: `⏸️ **Timer Paused**\n\n- **Date:** ${todayStr}\n- **Status:** \`${dt.status}\`\n- **Logged So Far:** ${formatDuration(dt.totalSeconds)}\n\nType \`#resume\` when you return.`
      };
    } catch (err: any) {
      return { text: `❌ **Error pausing:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "resume") {
    try {
      const dt = await clockIn(employee.id, todayStr);
      return {
        text: `▶️ **Timer Resumed**\n\n- **Date:** ${todayStr}\n- **Status:** \`${dt.status}\`\n- **Total Today:** ${formatDuration(dt.totalSeconds)}`
      };
    } catch (err: any) {
      return { text: `❌ **Error resuming:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "status") {
    try {
      const dt = await getDailyTime(employee.id, todayStr);
      if (!dt) {
        return {
          text: `ℹ️ **Time Tracking Status for Today (${todayStr})**\n\n- **Status:** \`Not Started\`\n- **Total Logged:** \`0h 00m 00s\`\n\nType \`#clockin\` to start tracking your time.`
        };
      }

      let statusEmoji = "⚪";
      if (dt.status === "Clocked In") statusEmoji = "🟢";
      if (dt.status === "Paused") statusEmoji = "⏸️";
      if (dt.status === "Clocked Out") statusEmoji = "🔴";

      return {
        text: `📊 **Daily Status for Today (${todayStr})**\n\n- **User:** ${employee.firstName} ${employee.lastName}\n- **Status:** ${statusEmoji} **${dt.status}**\n- **Total Time Logged:** **${formatDuration(dt.totalSeconds)}**\n- **Last Clock In:** ${dt.lastClockInTime ? new Date(dt.lastClockInTime).toLocaleTimeString() : "N/A"}`
      };
    } catch (err: any) {
      return { text: `❌ **Error fetching status:** ${err.message || "Unknown error"}` };
    }
  }

  // --- 6. TASK MANAGEMENT COMMANDS ---
  if (command === "tasks" || command === "mytasks") {
    try {
      const allTasks = await getTasks();
      const userTasks = allTasks.filter(t => t.assigneeIds.includes(employee.id));

      if (userTasks.length === 0) {
        return {
          text: `📋 **Your Assigned Tasks**\n\nYou currently have no tasks assigned to you in Timeaura.`
        };
      }

      const taskLines = userTasks.slice(0, 10).map(t => {
        let statusBadge = `[${t.status}]`;
        if (t.status === "Completed") statusBadge = "✅ `Completed`";
        else if (t.status === "In Progress") statusBadge = "⚡ `In Progress`";
        else statusBadge = "⏳ `Pending`";

        return `- **#${t.id} - ${t.name}**\n  - Project: *${t.projectName || "General"}* | Status: ${statusBadge} | Priority: **${t.priority}** | Worked: **${t.workedHours} hrs**`;
      });

      return {
        text: `📋 **Your Assigned Tasks (${userTasks.length} total)**\n\n${taskLines.join("\n\n")}\n\n*Use \`#task <id>\` for details, or \`#logtime <id> <hrs> [notes]\` to log hours.*`
      };
    } catch (err: any) {
      return { text: `❌ **Error fetching tasks:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "task") {
    if (!args[0]) {
      return { text: "⚠️ **Usage:** `#task <taskId>` (e.g. `#task 12`)" };
    }

    const taskId = parseInt(args[0], 10);
    if (isNaN(taskId)) {
      return { text: "⚠️ Please specify a valid numeric Task ID." };
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: true,
        assignees: { select: { id: true, firstName: true, lastName: true } }
      }
    });

    if (!task) {
      return { text: `❌ Task **#${taskId}** was not found.` };
    }

    const assigneesList = task.assignees.map(a => `${a.firstName} ${a.lastName}`).join(", ") || "None";

    return {
      text: `### 📌 **Task #${task.id}: ${task.name}**\n\n- **Project:** ${task.projectName} (${task.project.code})\n- **Status:** \`${task.status}\`\n- **Priority:** \`${task.priority}\`\n- **Billing:** \`${task.billingType}\`\n- **Assignees:** ${assigneesList}\n- **Worked Hours:** **${task.workedHours || 0} hrs** / Est: ${task.estimatedHours || 0} hrs\n- **Start Date:** ${task.startDate ? new Date(task.startDate).toISOString().split("T")[0] : "N/A"}\n- **Due Date:** ${task.dueDate ? new Date(task.dueDate).toISOString().split("T")[0] : "N/A"}\n\n**Description:**\n${task.description || "_No description provided._"}`
    };
  }

  if (command === "task-status" || command === "updatetask") {
    if (args.length < 2) {
      return { text: "⚠️ **Usage:** `#task-status <taskId> <NewStatus>` (e.g. `#task-status 12 Completed`)" };
    }

    const taskId = parseInt(args[0], 10);
    const newStatus = args.slice(1).join(" ");

    if (isNaN(taskId)) {
      return { text: "⚠️ Please specify a valid numeric Task ID." };
    }

    try {
      const task = await prisma.task.findUnique({ where: { id: taskId } });
      if (!task) {
        return { text: `❌ Task **#${taskId}** was not found.` };
      }

      await prisma.task.update({
        where: { id: taskId },
        data: { status: newStatus }
      });

      // Add task activity record
      await prisma.taskActivity.create({
        data: {
          taskId,
          userName: `${employee.firstName} ${employee.lastName}`,
          action: "Status Changed (via MS Teams Bot)",
          details: `Changed status from "${task.status}" to "${newStatus}"`
        }
      });

      return {
        text: `✅ **Task #${taskId} Status Updated**\n\n- Task: **${task.name}**\n- New Status: \`${newStatus}\`\n- Updated By: ${employee.firstName} ${employee.lastName}`
      };
    } catch (err: any) {
      return { text: `❌ **Error updating task status:** ${err.message || "Unknown error"}` };
    }
  }

  if (command === "logtime" || command === "log") {
    if (args.length < 2) {
      return {
        text: "⚠️ **Usage:** `#logtime <taskId> <hours> [description]`\nExample: `#logtime 12 2.5 Fixed authentication bug`"
      };
    }

    const taskId = parseInt(args[0], 10);
    const hours = parseFloat(args[1]);
    const description = args.slice(2).join(" ") || "Logged via MS Teams Bot";

    if (isNaN(taskId) || isNaN(hours) || hours <= 0) {
      return { text: "⚠️ Please provide a valid numeric Task ID and hours greater than 0." };
    }

    try {
      const task = await prisma.task.findUnique({ where: { id: taskId } });
      if (!task) {
        return { text: `❌ Task **#${taskId}** was not found.` };
      }

      const updatedWorkedHours = (task.workedHours || 0) + hours;

      await prisma.task.update({
        where: { id: taskId },
        data: {
          workedHours: updatedWorkedHours
        }
      });

      // Add activity entry
      await prisma.taskActivity.create({
        data: {
          taskId,
          userName: `${employee.firstName} ${employee.lastName}`,
          action: "Time Logged (via MS Teams Bot)",
          details: `Logged ${hours} hrs (${description})`
        }
      });

      return {
        text: `⏱️ **Time Logged Successfully!**\n\n- **Task:** #${task.id} - ${task.name}\n- **Hours Added:** **+${hours} hrs**\n- **Total Worked:** **${updatedWorkedHours} hrs**\n- **Notes:** ${description}`
      };
    } catch (err: any) {
      return { text: `❌ **Error logging time:** ${err.message || "Unknown error"}` };
    }
  }

  // --- 7. TIMESHEETS COMMANDS ---
  if (command === "timesheet") {
    const subCommand = args[0]?.toLowerCase();
    const weekStart = getWeekStartDateString();

    if (subCommand === "submit") {
      try {
        const timesheet = await upsertTimesheet({
          employeeId: employee.id,
          weekStart,
          status: "Submitted"
        });

        return {
          text: `📬 **Timesheet Submitted for Review!**\n\n- **Week Starting:** ${weekStart}\n- **Status:** \`${timesheet.status}\`\n- **Submitted By:** ${employee.firstName} ${employee.lastName}\n\nYour manager will review and approve your timesheet.`
        };
      } catch (err: any) {
        return { text: `❌ **Error submitting timesheet:** ${err.message || "Unknown error"}` };
      }
    }

    // View current week timesheet status
    try {
      const timesheets = await getEmployeeTimesheets(employee.id);
      const currentTs = timesheets.find(ts => ts.weekStart === weekStart);

      return {
        text: `📅 **Timesheet for Week: ${weekStart}**\n\n- **Employee:** ${employee.firstName} ${employee.lastName}\n- **Status:** \`${currentTs ? currentTs.status : "Not Submitted"}\`\n${currentTs?.rejectionComment ? `- **Rejection Note:** ${currentTs.rejectionComment}\n` : ""}\nType \`#timesheet submit\` to submit this week's timesheet.`
      };
    } catch (err: any) {
      return { text: `❌ **Error fetching timesheet:** ${err.message || "Unknown error"}` };
    }
  }

  // --- UNKNOWN COMMAND FALLBACK ---
  return {
    text: `❓ **Unknown command:** \`${cleanText}\`\n\nType \`#help\` to view the list of supported Timeaura commands.`
  };
}
