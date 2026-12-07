import { NextRequest, NextResponse } from "next/server";
import { handleBotCommand, BotUserContext } from "@/lib/teams-bot";
import { verifyTeamsRequest } from "@/lib/teams-auth";

/**
 * Health check / verification endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: "online",
    name: "Timeaura MS Teams Bot & Outgoing Webhook Endpoint",
    description: "Accepts Outgoing Webhook (HMAC verified) and Bot Framework / JWT authenticated requests.",
    security: {
      hmacEnabled: !!process.env.TEAMS_OUTGOING_WEBHOOK_SECRET,
      jwtEnabled: !!(process.env.JWT_SECRET || process.env.TEAMS_JWT_SECRET)
    }
  });
}

/**
 * Main Webhook handler for Microsoft Teams Outgoing Webhooks & Bot Activities
 */
export async function POST(req: NextRequest) {
  try {
    // 1. Read raw body text for HMAC signature verification
    const rawBody = await req.text();

    // 2. Perform Security Verification (HMAC SHA-256 or JWT Bearer)
    const verification = await verifyTeamsRequest(rawBody, req.headers);

    if (!verification.valid) {
      console.warn("Teams Webhook Unauthorized Access Attempt:", verification.reason);
      return NextResponse.json(
        {
          type: "message",
          text: `🔒 **Unauthorized**: ${verification.reason || "Security verification failed."}`
        },
        { status: 401 }
      );
    }

    // 3. Parse JSON payload
    let body: any = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch (parseErr) {
        return NextResponse.json(
          { type: "message", text: "❌ Invalid JSON payload received." },
          { status: 400 }
        );
      }
    }

    // Support Bot Framework Activity payloads as well as generic/webhook payloads
    const rawText = body.text || body.value?.text || "";
    
    // Extract sender context
    const teamsUserId = body.from?.aadObjectId || body.from?.id || body.sender?.id || "anonymous_teams_user";
    const teamsUserName = body.from?.name || body.sender?.name;
    const teamsTenantId = body.conversation?.tenantId || body.tenantId;
    const conversationId = body.conversation?.id;
    const serviceUrl = body.serviceUrl;

    const userContext: BotUserContext = {
      teamsUserId,
      teamsUserName,
      teamsTenantId,
      conversationId,
      serviceUrl
    };

    // If this is an installation / conversationUpdate activity
    if (body.type === "conversationUpdate" && body.membersAdded?.length) {
      return NextResponse.json({
        type: "message",
        text: "👋 Welcome to **Timeaura** for Microsoft Teams! Type `#help` to see available commands or `#link <code>` to connect your account."
      });
    }

    // Process command through Timeaura Bot engine
    const botResponse = await handleBotCommand(rawText, userContext);

    // Build Microsoft Teams Activity / Outgoing Webhook response
    const responsePayload: any = {
      type: "message",
      text: botResponse.text,
      textFormat: "markdown"
    };

    if (botResponse.suggestedActions && botResponse.suggestedActions.length > 0) {
      responsePayload.suggestedActions = {
        actions: botResponse.suggestedActions.map(action => ({
          type: "imBack",
          title: action,
          value: action
        }))
      };
    }

    return NextResponse.json(responsePayload);
  } catch (error: any) {
    console.error("Teams Bot webhook error:", error);
    return NextResponse.json({
      type: "message",
      text: `❌ **Bot Error:** ${error.message || "An unexpected error occurred while processing your request."}`
    }, { status: 200 }); // Return 200 with error message so Teams displays it to the user
  }
}
