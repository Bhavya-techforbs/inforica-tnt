# 🚀 Microsoft Teams Integration Guide for Timeaura

This guide walks you through integrating **Timeaura** with **Microsoft Teams** on **Hostinger**, supporting:
1. **Interactive Outgoing Webhook Bot** (with HMAC-SHA256 & JWT validation)
2. **Automated Channel Notifications** (via Incoming Webhook)
3. **Timeaura Email/Password or 6-digit Pairing Code Linking**

---

## 📋 Prerequisites
- A live domain or Hostinger server with HTTPS (e.g. `https://timentrace.com`).
- Admin or member access to your team in Microsoft Teams.

---

## 1️⃣ Part 1: Setting Up the Outgoing Webhook (Interactive Bot)

The Outgoing Webhook allows your team members to interact with Timeaura directly from any Teams channel using `@Timeaura <command>`.

### Step-by-Step in Microsoft Teams:
1. Open **Microsoft Teams** and navigate to your Team.
2. Click the **••• (More options)** next to your Team name > Select **Manage team**.
3. Go to the **Apps** tab.
4. In the bottom-right corner, click **Create an outgoing webhook**.
5. Fill in the fields:
   - **Name:** `Timeaura`
   - **Callback URL:** `https://yourdomain.com/api/teams/bot` *(replace with your Hostinger URL)*
   - **Description:** `Track daily attendance, manage tasks, log hours, and submit timesheets.`
   - **Profile Picture:** Upload the icon from `public/teams/color.png` (or any 192x192 logo).
6. Click **Create**.
7. ⚠️ **IMPORTANT**: Teams will immediately display a **Security Token** (a Base64 string, e.g. `dGVzdC1zZWNyZXQta2V5...`). **Copy this key immediately** (it will only be shown once).

### Configure in Timeaura `.env` on Hostinger:
Add the copied security token to your `.env` file:
```env
TEAMS_OUTGOING_WEBHOOK_SECRET="your_copied_security_token_here"
```

---

## 2️⃣ Part 2: Setting Up Channel Notifications (Incoming Webhook)

Send real-time alerts to your Teams channel whenever:
- 📌 A new task is created or assigned
- ⚡ A task status is updated (e.g., marked "Completed")
- 📬 An employee submits a weekly timesheet for review

### Step-by-Step in Microsoft Teams:
1. In Teams, select the channel where you want alerts (e.g. `#general` or `#dev-updates`).
2. Click **••• (More options)** next to the channel name > Select **Connectors** (or **Workflows** / **Incoming Webhook**).
3. Search for **Incoming Webhook** and click **Add** / **Configure**.
4. Set the name to `Timeaura Notifications` and upload the logo.
5. Click **Create** and **copy the generated Webhook URL**.

### Configure in Timeaura `.env` on Hostinger:
Add the webhook URL to your `.env`:
```env
TEAMS_INCOMING_WEBHOOK_URL="https://yourtenant.webhook.office.com/webhookb2/..."
```

---

## 3️⃣ Part 3: Deploying & Environment Variables on Hostinger

Make sure the following variables are defined in your `.env` file on your Hostinger server:

```env
# Application Base URL
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
JWT_SECRET="your-secure-jwt-secret-key"

# Microsoft Teams Settings
TEAMS_OUTGOING_WEBHOOK_SECRET="<Security Token from Outgoing Webhook>"
TEAMS_INCOMING_WEBHOOK_URL="<URL from Incoming Webhook>"
```

After updating `.env` on Hostinger, restart your Node.js application:
```bash
npm run build
pm2 restart timey  # or your PM2 / systemd process name
```

---

## 4️⃣ Part 4: How Employees Connect & Use Timeaura in Teams

### 🔗 Linking Their Account
Each employee links their Teams profile to their Timeaura user account once:

#### Option A: Using a 6-Digit Pairing Code (Recommended)
1. Open the Timeaura Web App and go to **Settings > MS Teams Integration**.
2. Click **Generate Pairing Code** (e.g. `482910`).
3. In Microsoft Teams, mention the bot in your channel or chat:
   ```
   @Timeaura #link 482910
   ```
4. The bot will respond confirming your identity:
   > 🎉 **Successfully Linked!** Welcome, **John Doe** (`john@example.com`).

#### Option B: Direct Login via 1-on-1 Chat
In a private message with the bot:
```
#login john@example.com MySecurePassword123
```

---

## 5️⃣ Available Bot Commands

| Command | Description | Example |
| :--- | :--- | :--- |
| `@Timeaura #clockin` | Clock in for today's work shift | `@Timeaura #clockin` |
| `@Timeaura #clockout` | Clock out and finalize today's work | `@Timeaura #clockout` |
| `@Timeaura #pause` | Pause active work timer | `@Timeaura #pause` |
| `@Timeaura #resume` | Resume paused work timer | `@Timeaura #resume` |
| `@Timeaura #status` | View today's total hours & current clock status | `@Timeaura #status` |
| `@Timeaura #tasks` | List all assigned tasks for the user | `@Timeaura #tasks` |
| `@Timeaura #task <id>` | View details of a specific task | `@Timeaura #task 15` |
| `@Timeaura #task-status <id> <status>` | Update task status | `@Timeaura #task-status 15 "Completed"` |
| `@Timeaura #logtime <id> <hours> [notes]` | Log worked hours on a task | `@Timeaura #logtime 15 2.5 Fixed login bug` |
| `@Timeaura #timesheet` | View current week timesheet status | `@Timeaura #timesheet` |
| `@Timeaura #timesheet submit` | Submit timesheet for manager review | `@Timeaura #timesheet submit` |
| `@Timeaura #whoami` | View linked user profile | `@Timeaura #whoami` |
| `@Timeaura #help` | Display command guide | `@Timeaura #help` |

*(Note: Commands can be written with or without `#`, e.g. `@Timeaura clockin` or `@Timeaura #clockin`)*

---

## 6️⃣ Testing Endpoints

You can verify the integration status at any time:

- **Check Outgoing Bot Endpoint:**
  ```
  GET https://yourdomain.com/api/teams/bot
  ```
  Response:
  ```json
  {
    "status": "online",
    "name": "Timeaura MS Teams Bot & Outgoing Webhook Endpoint",
    "security": {
      "hmacEnabled": true,
      "jwtEnabled": true
    }
  }
  ```

- **Test Channel Notification Delivery:**
  ```
  POST https://yourdomain.com/api/teams/notify
  Content-Type: application/json
  Authorization: Bearer <your-jwt-token>

  {}
  ```
