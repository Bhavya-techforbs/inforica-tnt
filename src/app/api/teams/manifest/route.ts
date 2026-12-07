import { NextRequest, NextResponse } from "next/server";
import AdmZip from "adm-zip";
import fs from "fs";
import path from "path";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const format = url.searchParams.get("format") || "zip"; // default to zip package
  const customBaseUrl = url.searchParams.get("baseUrl") || url.searchParams.get("domain");
  const customBotId = url.searchParams.get("botId");

  let host = url.host;
  let protocol = url.protocol.replace(":", "");

  if (customBaseUrl) {
    try {
      let normalized = customBaseUrl.trim();
      if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
        normalized = `https://${normalized}`;
      }
      const parsed = new URL(normalized);
      host = parsed.host;
      protocol = parsed.protocol.replace(":", "");
    } catch {
      // fallback to request host
    }
  }

  const botId = customBotId || process.env.MICROSOFT_APP_ID || "00000000-0000-0000-0000-000000000000";

  const manifest = {
    "$schema": "https://developer.microsoft.com/en-us/json-schemas/teams/v1.16/MicrosoftTeams.schema.json",
    "manifestVersion": "1.16",
    "version": "1.0.0",
    "id": "e8d6411f-50b5-4a69-804f-1299dfd9bc84",
    "packageName": "com.timeaura.teamsapp",
    "developer": {
      "name": "Timeaura Tech",
      "websiteUrl": `${protocol}://${host}`,
      "privacyUrl": `${protocol}://${host}/privacy`,
      "termsOfUseUrl": `${protocol}://${host}/terms`
    },
    "icons": {
      "color": "color.png",
      "outline": "outline.png"
    },
    "name": {
      "short": "Timeaura",
      "full": "Timeaura Time & Task Hub"
    },
    "description": {
      "short": "Time tracking, tasks, and timesheets for MS Teams.",
      "full": "Seamlessly clock in/out, check active tasks, log hours, and submit timesheets right inside Microsoft Teams using your Timeaura web credentials."
    },
    "accentColor": "#0078d4",
    "staticTabs": [
      {
        "entityId": "timeaura_tab",
        "name": "Timeaura Hub",
        "contentUrl": `${protocol}://${host}/teams/tab`,
        "websiteUrl": `${protocol}://${host}/`,
        "scopes": ["personal"]
      }
    ],
    "configurableTabs": [
      {
        "configurationUrl": `${protocol}://${host}/teams/config`,
        "canUpdateConfiguration": true,
        "scopes": ["team", "groupchat"]
      }
    ],
    "bots": [
      {
        "botId": botId,
        "scopes": ["personal", "team", "groupchat"],
        "supportsFiles": false,
        "isNotificationOnly": false,
        "commandLists": [
          {
            "scopes": ["personal", "team", "groupchat"],
            "commands": [
              {
                "title": "#clockin",
                "description": "Clock in for today's work shift"
              },
              {
                "title": "#clockout",
                "description": "Clock out for today"
              },
              {
                "title": "#pause",
                "description": "Pause your work timer"
              },
              {
                "title": "#resume",
                "description": "Resume your paused timer"
              },
              {
                "title": "#status",
                "description": "Check current timer status and today's total time"
              },
              {
                "title": "#tasks",
                "description": "List your assigned tasks"
              },
              {
                "title": "#task <id>",
                "description": "View details of a specific task"
              },
              {
                "title": "#logtime <id> <hrs> [notes]",
                "description": "Log worked hours onto a task"
              },
              {
                "title": "#timesheet",
                "description": "View current week timesheet"
              },
              {
                "title": "#timesheet submit",
                "description": "Submit weekly timesheet for approval"
              },
              {
                "title": "#link <code>",
                "description": "Link your Timeaura account using 6-digit pairing code"
              },
              {
                "title": "#help",
                "description": "Display bot help and commands guide"
              }
            ]
          }
        ]
      }
    ],
    "permissions": ["identity", "messageTeamMembers"],
    "validDomains": [
      host,
      "*.teams.microsoft.com",
      "*.office.com",
      "*.microsoft.com",
      "*.cloud.microsoft"
    ]
  };

  const manifestJsonBuffer = Buffer.from(JSON.stringify(manifest, null, 2), "utf-8");

  if (format === "json") {
    return new NextResponse(manifestJsonBuffer, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="manifest.json"'
      }
    });
  }

  // Create Zip package with manifest.json, color.png, outline.png
  const zip = new AdmZip();
  zip.addFile("manifest.json", manifestJsonBuffer);

  const colorIconPath = path.join(process.cwd(), "public", "teams", "color.png");
  const outlineIconPath = path.join(process.cwd(), "public", "teams", "outline.png");

  if (fs.existsSync(colorIconPath)) {
    zip.addLocalFile(colorIconPath);
  }
  if (fs.existsSync(outlineIconPath)) {
    zip.addLocalFile(outlineIconPath);
  }

  const zipBuffer = zip.toBuffer();

  return new NextResponse(new Uint8Array(zipBuffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="TimeauraTeamsApp.zip"'
    }
  });
}
