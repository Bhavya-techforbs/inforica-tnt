import { NextRequest, NextResponse } from "next/server";
import { 
  sendTeamsMessageCard, 
  notifyTaskCreatedTeams, 
  notifyTaskStatusChangedTeams, 
  notifyTimesheetSubmittedTeams, 
  notifyAttendanceTeams 
} from "@/lib/teams-notifications";
import { verifyTeamsJwtToken } from "@/lib/teams-auth";

/**
 * Health check & status for Notifications endpoint
 */
export async function GET() {
  const isConfigured = !!process.env.TEAMS_INCOMING_WEBHOOK_URL;
  return NextResponse.json({
    status: isConfigured ? "configured" : "unconfigured",
    message: isConfigured
      ? "Teams Incoming Webhook is active and ready to send notifications."
      : "TEAMS_INCOMING_WEBHOOK_URL is not set in .env."
  });
}

/**
 * Trigger test or manual notifications to Microsoft Teams
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    
    // Check JWT verification if configured
    if (process.env.JWT_SECRET) {
      const jwtResult = await verifyTeamsJwtToken(authHeader);
      if (!jwtResult.valid) {
        return NextResponse.json({ error: "Unauthorized: Valid JWT Bearer token required." }, { status: 401 });
      }
    }

    const body = await req.json();
    const { type, data } = body;

    let result;
    if (type === "task_created") {
      result = await notifyTaskCreatedTeams(data);
    } else if (type === "task_status") {
      result = await notifyTaskStatusChangedTeams(data);
    } else if (type === "timesheet_submitted") {
      result = await notifyTimesheetSubmittedTeams(data);
    } else if (type === "attendance") {
      result = await notifyAttendanceTeams(data);
    } else if (type === "custom") {
      result = await sendTeamsMessageCard(data);
    } else {
      // Default test message
      result = await sendTeamsMessageCard({
        title: "🧪 Timeaura Teams Webhook Test",
        summary: "Connection Test from Timeaura",
        themeColor: "0078D4",
        sections: [
          {
            activityTitle: "Teams Incoming Webhook Connection Verified",
            activitySubtitle: `Sent on ${new Date().toLocaleString()}`,
            text: "Your Microsoft Teams Incoming Webhook has been successfully configured and is ready to deliver live task and attendance updates!"
          }
        ]
      });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to deliver notification" }, { status: 500 });
  }
}
