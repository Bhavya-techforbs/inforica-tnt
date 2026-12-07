# TimeAura (Time-N-Trace) — Project Architecture & Intelligence

> **Master Architecture & Knowledge Base Document**  
> **Last Verified Date:** November 27, 2026  
> **Project Root:** `c:\Bhavya\Office\timeaura-tech-inforica`  
> **Application Name:** TimeAura / Time-N-Trace (`timey`)  
> **Framework:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + Prisma ORM (MariaDB/MySQL)

---

## 1. Project Overview

### 1.1 Purpose & Domain
**TimeAura** (branded in user-facing views as **Time-N-Trace**) is an enterprise multi-tenant workforce management, attendance tracking, project task management, and timesheet review platform. It provides automated attendance recording, granular task tracking, weekly timesheet review and approval workflows, team hierarchy management, client access portals, Microsoft Teams collaboration bots, and multi-organization SaaS workspace isolation.

### 1.2 Target Audiences & Personas
1. **Super Administrator (`super_admin`):** Controls the multi-tenant control plane, creates/suspends organizations, overrides subscriptions, audits all workspaces, and manages global infrastructure.
2. **Organization Administrator (`admin`):** Manages team members, clients, departments, locations, projects, tasks, global approvals, timesheets, and organization-level settings.
3. **Team Lead (`teamlead`):** Manages project assignees, reviews task progress, approves/rejects team timesheets, and monitors delivery status.
4. **Employee (`employee`):** Logs daily attendance (clock in/pause/out), updates task progress, logs hours, submits weekly timesheets, and receives system notifications.
5. **Client (`client`):** External client representative who views assigned projects, tasks, milestones, and contractor timesheets associated with their company.
6. **Coordinator (`coordinator`):** Intermediary client/project coordination role *(currently commented out/redirected in UI, but database relations and code structures are preserved)*.

### 1.3 Major Features
- **Multi-Tenant Subdomain Workspace Architecture:** Host-based tenant extraction (`<slug>.timentrace.com` or `<slug>.localhost:3000`) with organization branding, dedicated login portals, and isolated data queries.
- **SaaS Subscription & Seat Management:** Built-in trial and tier engine (`TRIAL` 14-day, `FREE`, `STANDARD` Growth, `UNLIMITED` Enterprise) with seat limit checks and milestone notifications.
- **Weekly Timesheet Review & Approval Engine:** Monday–Sunday weekly timesheet grid with daily task hour breakdowns, total/billable calculations, submission logs, rejection comment threads, and unsubmit workflows.
- **Daily Time & Attendance Tracking:** Real-time clock-in, pause, and clock-out widget with elapsed second tracking and daily attendance records (`DailyTime`).
- **Interactive Task Management & Collaboration:** Task statuses (`Not Started`, `In Progress`, `On Hold`, `Completed`), priorities (`Low`, `Medium`, `High`, `Critical`), assignees, file attachments, rich comments with emoji reactions, threaded replies, and audit activity logs.
- **Task Queue & Audit System:** Unclaimed task queues, rejection logs with reason tracking, and audit reporting for supervisor review.
- **Enterprise Single Sign-On (SSO):** Microsoft Entra ID (Azure AD) OAuth 2.0 multi-tenant authentication with Just-in-Time (JIT) auto-provisioning into default departments.
- **Microsoft Teams Integration:** Interactive Outgoing Webhook Bot with HMAC-SHA256 signature verification, 6-digit pairing code account linking, and automated Incoming Webhook channel notifications.
- **Two-Factor Authentication (2FA):** 6-digit OTP verification delivered via SMTP email with countdown cooldowns and token security.
- **Reporting & Business Intelligence:** Comprehensive reporting suite (All Details Report, Clients x Projects, Employee x Project, Employee Tasks, Project Tasks, Submitted Timesheets, Task Queue) with Excel (`xlsx`) and CSV exports.
- **Soft Delete & Trash Dashboard:** Reversible entity deletion with metadata preservation and administrative restoration.

---

## 2. Technology Stack

### 2.1 Core Runtime & Frameworks
| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | `>=20.x` (Alpine 22 in Docker) | JavaScript execution environment |
| **Framework** | Next.js (App Router) | `16.0.10` | Full-stack React framework with Server Actions & Route Handlers |
| **UI Library** | React | `19.2.1` | Declarative component UI library |
| **Language** | TypeScript | `^5.x` | Strict type safety and compilation |
| **Styling** | Tailwind CSS | `^4.x` via `@tailwindcss/postcss` | Utility-first responsive CSS styling with CSS variables |
| **Icons** | Lucide React & Phosphor Icons | `^0.561.0` / `^2.1.10` | Semantic vector iconography |

### 2.2 Database & Data Access
| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Database** | MySQL / MariaDB | `3.5.3` client driver | Relational SQL storage |
| **ORM** | Prisma | `^7.7.0` / `^7.8.0` | Schema modeling, migrations, client generation, queries |
| **Prisma Adapters** | `@prisma/adapter-mariadb`, `@prisma/adapter-pg` | `^7.8.0` / `^7.7.0` | Driver adapters for high-performance connection pooling |
| **Prisma Engine** | `@prisma/client`, `@prisma/engines` | `^7.7.0` | Client generated to `src/generated/prisma` |

### 2.3 Authentication, Security & Utilities
| Capability | Library / Tool | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **JWT Management** | `jose` | `^6.1.3` | Cryptographic JWT signing and verification for session cookies |
| **Password Hashing** | `bcryptjs` | `^3.0.3` | Salted password hashing (cost 10) |
| **Date Manipulation**| `date-fns` | `^4.1.0` | Date formatting, week calculations, interval parsing |
| **Email Delivery** | `nodemailer` | `^8.0.1` | SMTP email transport for OTP, invites, and notifications |
| **Spreadsheets** | `xlsx` | `^0.18.5` | Excel workbook generation and export |
| **File Archives** | `adm-zip` | `^0.6.0` | ZIP compression for multi-file downloads |
| **Charts** | `recharts` | `^3.6.0` | Dashboard analytics and visual metrics |
| **Notifications** | `react-hot-toast` | `^2.6.0` | Toast notifications for user interactions |
| **Dropdown Select** | `react-select` | `^5.10.2` | Searchable multi-select components |
| **Theming** | `next-themes` | `^0.4.6` | System / Light / Dark theme persistence |

---

## 3. Complete Project Structure & File Inventory

```
timeaura-tech-inforica/
├── .github/                      # CI/CD workflows
├── backups/                      # Backup storage and SQL dumps
├── data/
│   └── timelive/                 # CSV data extracts for TimeLive legacy migration
├── docs/
│   └── PROJECT_ARCHITECTURE.md   # Central Architecture & Knowledge Base Document
├── node_modules/                 # Node dependencies
├── prisma/
│   ├── migrations/               # Historical SQL migration steps (16 applied migrations)
│   ├── schema.prisma             # Primary schema definition (15 models)
│   └── seed.ts                   # Standard database seed file
├── public/                       # Static public assets, logos, teams manifest icons
│   ├── tnt logos/                # Time-N-Trace dark/light logos and favicons
│   ├── teams/                    # Microsoft Teams App Package icons (color/outline)
│   ├── uploads/                  # User attachment storage (partitioned by YYYY-MM)
│   └── manifest.json             # Progressive Web App (PWA) manifest
├── scripts/                      # Operational and database migration scripts
│   ├── backup-and-wipe.ts        # Database backup and test wiping utility
│   ├── clean-reset.ts            # Development database clean reset
│   ├── create-superadmin.ts      # Creates/updates primary super admin user
│   ├── inspect-db.ts             # Diagnostic script inspecting database records
│   ├── make-icons.js             # Generates PWA icon variants
│   ├── migrate-clients.ts        # Imports clients from data/timelive/clients.csv
│   ├── migrate-departments.ts    # Imports departments from data/timelive/departments.csv
│   ├── migrate-employees.ts      # Imports employees from data/timelive/employees.csv
│   ├── migrate-locations.ts      # Imports locations from data/timelive/locations.csv
│   ├── migrate-projects.ts       # Imports projects from data/timelive/projects.csv
│   └── seed-superadmin.ts        # Seeds complete mock data under super admin
├── src/
│   ├── app/                      # Next.js App Router (pages, layouts, actions, route handlers)
│   │   ├── actions.ts            # Centralized Server Actions (~4,935 lines)
│   │   ├── globals.css           # Global Tailwind CSS v4 styling & color tokens
│   │   ├── layout.tsx            # Root HTML layout with providers & theme wrappers
│   │   ├── page.tsx              # Root landing, organization workspace finder & login
│   │   ├── providers.tsx         # NextThemes theme provider
│   │   ├── register-org/         # Self-serve organization registration & trial onboarding
│   │   ├── setup-password/       # Password setup & reset token resolution
│   │   ├── superadmin/           # Dedicated Super Admin central governance control plane
│   │   ├── admin/                # Administrator & Team Lead management portal
│   │   ├── client/               # External client portal
│   │   ├── coordinator/          # Coordinator portal (disabled/redirects)
│   │   ├── employee/             # Employee daily dashboard, tasks & timesheets
│   │   ├── teams/                # Microsoft Teams personal & channel tab embeddings
│   │   └── api/                  # API Route Handlers (SSO, webhooks, uploads, migrate)
│   ├── components/               # Shared & domain-specific React UI components
│   │   ├── dashboard/            # Admin dashboard widgets, calendar, and edit bar
│   │   ├── reports/              # Custom report components (SubmittedTimesheetsReportView)
│   │   ├── settings/             # Settings tabs, profile, organization, subscription forms
│   │   └── *.tsx                 # Modals, navigation, time trackers, toast providers
│   ├── generated/
│   │   └── prisma/               # Compiled Prisma Client output
│   ├── lib/                      # Core business logic, database client, integrations
│   ├── types/                    # Core TypeScript interfaces and domain type aliases
│   └── proxy.ts                  # Next.js custom proxy & request middleware
├── .env.example                  # Template of required environment variables
├── Dockerfile                    # Multi-stage production container build (Alpine/Node 22)
├── next.config.ts                # Next.js configuration (standalone, CSP frame ancestors)
├── package.json                  # Dependencies, scripts, and package metadata
├── postcss.config.mjs            # PostCSS configuration for Tailwind CSS v4
├── prisma.config.ts              # Prisma CLI configuration
└── tsconfig.json                 # TypeScript compiler configuration
```

### 3.1 Detailed File Inventory

#### Core Configuration & Setup
- `package.json`: Project manifest specifying dependencies, build scripts (`--webpack` flag for Next.js 16), and Prisma seed configuration.
- `next.config.ts`: Configures `output: 'standalone'`, 10MB Server Action body limit, and strict `Content-Security-Policy` with `frame-ancestors` allowing Microsoft Teams and Office embedding.
- `prisma.config.ts`: Points Prisma CLI to `prisma/schema.prisma`, defines seed command, and loads `DATABASE_URL`.
- `tsconfig.json`: TypeScript 5 configuration with `@/*` path alias mapped to `./src/*`.
- `Dockerfile`: Multi-stage Docker build with dependencies caching, asset optimization, and unprivileged `nextjs` user execution on port 3001.

#### Next.js App Routing (`src/app/`)
- `src/app/layout.tsx`: Root HTML layout wrapping the application in `AppThemeProvider`, `Toaster`, and `InstallPwa`. Enforces `dynamic = "force-dynamic"`.
- `src/app/page.tsx`: Root landing page. Acts as workspace search/login on root domains, and organization-branded SSO/password sign-in on subdomains. Supports 2FA code submission and password reset requests.
- `src/proxy.ts`: Edge/server request interceptor. Reads `Host` header to resolve `x-tenant-slug`, verifies JWT tokens in cookies, enforces role access guards, and performs redirects.
- `src/app/actions.ts`: Core Server Actions file containing ~4,935 lines of database operations, validation, email triggers, role authorization, and audit logs.
- `src/app/register-org/page.tsx`: Self-service organization onboarding page with real-time subdomain slug validation, initial administrator registration, and 14-day trial creation.
- `src/app/setup-password/page.tsx`: Single-use invitation and password reset token verification page allowing new employees or recovering users to set credentials.
- `src/app/teams/tab/page.tsx` & `src/app/teams/config/page.tsx`: Microsoft Teams configurable tab endpoints allowing Time-N-Trace to run natively within Microsoft Teams.

#### Super Admin Governance Portal (`src/app/superadmin/`)
- `src/app/superadmin/layout.tsx`: Dedicated Super Admin control plane layout sharing the exact same theme styling as Admin/Employee (Inforica logo branding, emerald highlights, `#fdc52d` role badge). Features full admin module navigation parity (Timesheet, Tasks with Status & Priority submenus, Task Queue with live badge count, Projects with Status submenus, Approvals, Employees, Clients with Status submenus, Departments, Locations, Reports, Trash, Settings) plus platform controls (Organizations, Platform Users), and the universal "+ New" quick action button (Task, Project, Department, Client, Employee creation modals).
- `src/app/superadmin/page.tsx`: Global Command Center providing macro-level KPI metrics (Total Workspaces, Active vs Suspended, Platform Users, Tasks, Microsoft SSO penetration), SaaS tier distribution breakdown, multi-tenant Organization Scope Switcher, **Master Control: Everyone Using Time-N-Trace** (real-time platform attendance pulse, live clocked in/break/out counts, total hours worked today, searchable and filterable workforce directory), and **Single Person Details Dossier Inspector** (`SuperAdminPersonModal.tsx`).
- `src/components/superadmin/SuperAdminPersonModal.tsx`: Comprehensive multi-tab single person dossier modal allowing Super Admins to inspect any individual's full employment profile, contact details, hourly billing rates, 14-day attendance logs, assigned projects & roles, active tasks, and weekly timesheets with submission history.
- `src/app/superadmin/organizations/page.tsx`: Full organizations control plane offering search, status filters, SSO filters, instant tenant status activation/suspension toggles, and direct links to workspace drill-downs.
- `src/app/superadmin/organizations/[id]/page.tsx`: Deep-dive tenant intelligence dossier presenting roster breakdowns (Admins, Team Leads, Employees, Clients), tracked projects, live tasks, weekly timesheets, and subscription/seat cap controls.
- `src/app/superadmin/users/page.tsx`: Platform Users Directory aggregating all administrators, team leads, employees, and clients across all registered organizations with multi-dimensional filtering (role, workspace, auth provider).

#### Portals (`src/app/*/`)
- `src/app/admin/layout.tsx`: Sidebar navigation, global search, new entity modal triggers, and subscription seat limit warnings for administrators. Completely filtered from super admin data and automatically redirects super admins to `/superadmin`.
- `src/app/admin/page.tsx`: Comprehensive admin dashboard featuring customizable widgets, attendance ticker, billable hour metrics, task status charts, calendar, and announcement broadcasting.
- `src/app/admin/timesheet/page.tsx`: Master administrative timesheet review grid with live editing, approval, rejection comments, unsubmit overrides, and multi-format exports.
- `src/app/admin/approvals/page.tsx`: Dedicated approval inbox for timesheet sign-offs.
- `src/app/admin/queue/page.tsx`: Supervisor view of unclaimed and rejected tasks.
- `src/app/admin/organizations/page.tsx` & `src/app/admin/organizations/[id]/page.tsx`: Legacy stubs that automatically redirect requests to the dedicated `/superadmin/organizations` portal.
- `src/app/employee/layout.tsx`: Employee portal shell with navigation, daily clock-in widget, and live queue count polling.
- `src/app/employee/page.tsx`: Employee personal dashboard displaying assigned tasks, active projects, attendance timer, and recent notifications.
- `src/app/employee/timesheet/page.tsx`: Weekly employee timesheet entry grid with day-by-day task hours, comments, and submission triggers.
- `src/app/client/layout.tsx` & `src/app/client/page.tsx`: External client portal restricting visibility exclusively to client-specific projects, tasks, and timesheets.
- `src/app/coordinator/layout.tsx`: Currently redirects to `/` *(feature paused, architecture preserved)*.

#### API Route Handlers (`src/app/api/`)
- `src/app/api/auth/login/microsoft/route.ts`: Initiates Microsoft Entra ID OAuth 2.0 authorization code flow with anti-CSRF HMAC state.
- `src/app/api/auth/callback/microsoft/route.ts`: Exchanges code for tokens, verifies claims, validates tenant isolation, auto-provisions user via JIT, and sets session cookie.
- `src/app/api/auth/sso-success/route.ts`: Cross-subdomain authentication handoff route setting persistent session cookie with domain wildcarding.
- `src/app/api/teams/bot/route.ts`: Microsoft Teams Outgoing Webhook Bot endpoint supporting `#help`, `#status`, `#clockin`, `#clockout`, `#tasks`, `#hours`, and `#link` commands.
- `src/app/api/teams/notify/route.ts`: Webhook trigger sending formatted Adaptive Card notifications to Microsoft Teams channels.
- `src/app/api/teams/manifest/route.ts`: Dynamically generates `manifest.json` for Microsoft Teams App Package installation.
- `src/app/api/upload/route.ts`: Handles file uploads, enforces filename sanitization, and stores files in month-partitioned directories.
- `src/app/api/uploads/[...filename]/route.ts`: Streams uploaded attachments, enforces path-traversal prevention, sets MIME types, and logs download audit events.
- `src/app/api/migrate/route.ts`: Programmatic endpoint running `prisma migrate deploy` with automatic dependency recovery.
- `src/app/api/env/route.ts`: Diagnostics route reporting configuration flags without exposing secret values.

#### Service Layer (`src/lib/`)
- `src/lib/db.ts`: Singleton extended Prisma client using `@prisma/adapter-mariadb` with connection pooling, URL normalization, and raw query translation.
- `src/lib/auth.ts`: JWT token signing and verification using `jose` with persistent 100-year expiration.
- `src/lib/tenant.ts`: Tenant extraction utilities parsing hostnames for subdomain slugs and resolving organizations from database.
- `src/lib/roles.ts`: Role parsing hierarchy (`super_admin` > `admin` > `teamlead` > `client` > `employee`).
- `src/lib/subscription.ts` & `src/lib/subscription-plans.ts`: Plan definitions (`TRIAL`, `FREE`, `STANDARD`, `UNLIMITED`), seat limits, and trial expiration checks.
- `src/lib/mail.ts`: Nodemailer email delivery for invitations, password resets, 2FA OTPs, and granular task event notifications.
- `src/lib/microsoft-sso.ts`: Microsoft Graph API integration, OAuth authorization URL construction, and token validation.
- `src/lib/teams-auth.ts`: Cryptographic HMAC-SHA256 signature verification for Microsoft Teams webhook requests.
- `src/lib/teams-bot.ts`: Command parser and execution engine for Teams bot interactions.
- `src/lib/teams-notifications.ts`: MessageCard formatters for task updates, status changes, and timesheet submissions.
- `src/lib/timesheets.ts`: Timesheet submission, approval, rejection, unsubmit requests, and submission logging.
- `src/lib/timetracking.ts`: Real-time daily attendance tracking (`DailyTime` model) with clock-in/pause/out calculations.
- `src/lib/trash.ts`: Soft deletion and recovery engine serializing entities to JSON in the `Trash` table.
- `src/lib/dashboardCustomization.ts`: Client preference storage for customizable dashboard widgets.

---

## 4. Application Architecture

```mermaid
flowchart TD
    ClientBrowser["Client Browser / Microsoft Teams Webview"]
    Proxy["src/proxy.ts (Middleware & Tenant Resolver)"]
    AuthCookie["auth_token JWT Cookie"]
    
    subgraph Routing ["Next.js App Router"]
        RootRoute["/ (Landing & Org Finder)"]
        RegisterRoute["/register-org"]
        SuperAdminPortal["/superadmin/* (Super Admin Governance)"]
        AdminPortal["/admin/* (Admin & Team Lead)"]
        EmployeePortal["/employee/* (Employee)"]
        ClientPortal["/client/* (Client)"]
        ApiRoutes["/api/* (OAuth, Teams, Uploads)"]
    end

    subgraph ServiceLayer ["Service & Business Logic (src/lib)"]
        TenantService["tenant.ts"]
        AuthService["auth.ts & roles.ts"]
        ServerActions["src/app/actions.ts"]
        TimesheetService["timesheets.ts"]
        TaskService["tasks.ts"]
        TeamsService["teams-bot.ts & teams-notifications.ts"]
        MailService["mail.ts"]
        SubscriptionService["subscription.ts"]
    end

    subgraph DatabaseLayer ["Data Layer (Prisma ORM)"]
        PrismaClient["Extended Prisma Client (src/lib/db.ts)"]
        MariaDB[("MySQL / MariaDB Database")]
    end

    ClientBrowser -->|HTTP Request| Proxy
    Proxy -->|Extract Subdomain Slug| TenantService
    Proxy -->|Verify JWT| AuthService
    Proxy -->|Route Request| Routing
    
    AdminPortal --> ServerActions
    EmployeePortal --> ServerActions
    ClientPortal --> ServerActions
    
    ServerActions --> TimesheetService
    ServerActions --> TaskService
    ServerActions --> SubscriptionService
    ServerActions --> MailService
    
    ApiRoutes --> TeamsService
    ApiRoutes --> AuthService
    
    TimesheetService --> PrismaClient
    TaskService --> PrismaClient
    SubscriptionService --> PrismaClient
    PrismaClient --> MariaDB
```

### 4.1 Request Lifecycle & Multi-Tenancy Flow
1. **Request Interception:** Every incoming request passes through `src/proxy.ts`.
2. **Tenant Extraction:** The `Host` header is inspected via `getTenantSlugFromHost()`. If accessing `acme.timentrace.com` or `acme.localhost:3000`, slug `acme` is identified and injected into `x-tenant-slug`.
3. **Session Verification:** The `auth_token` cookie is verified using `jwtVerify`. If valid, user ID, email, roles, and organization ID are retrieved.
4. **Access Control (RBAC):**
   - Super Admin routes (`/superadmin/*`) strictly require `super_admin` or `superadmin`. Non-super-admins are redirected.
   - Admin routes (`/admin/*`) require `admin` or `teamlead` or `super_admin`. When super-admins visit the exact `/admin` dashboard route, they are seamlessly routed to `/superadmin`. However, super-admins have full access to all administrative submodules (`/admin/timesheet`, `/admin/tasks/*`, `/admin/projects/*`, `/admin/queue`, `/admin/approvals`, etc.) with cross-organization visibility.
   - Employee routes (`/employee/*`) require `employee` or admin roles.
   - Client routes (`/client/*`) require `client` or admin roles.
   - Unauthorized requests are redirected to `/` with the session cookie cleared if invalid.
5. **Data Isolation:** Server Actions in `src/app/actions.ts` retrieve the active organization using `getCurrentOrganization()`. All tenant queries filter by `organizationId`, preventing cross-tenant data leaks. Super-admins manage cross-organization settings and global metrics exclusively through `/superadmin`.

---

## 5. Frontend Architecture

### 5.1 Layout & Navigation Hierarchy
- **Root Layout (`src/app/layout.tsx`):** Wraps all views in `AppThemeProvider` (`next-themes`) for light/dark mode, `Toaster` for feedback, and `InstallPwa` for progressive web app installation.
- **User Context (`src/components/UserProvider.tsx`):** Exposes `useUser()` hook providing `user`, `isLoading`, `refreshUser()`, and `logout()`. Synchronizes tokens across browser tabs via `sessionStorage` and `localStorage` to avoid stale sessions.
- **Unsaved Changes Guard (`src/components/UnsavedChangesProvider.tsx`):** Intercepts navigation when forms or timesheet tables have uncommitted edits.

### 5.2 Key Portals & Views
| Portal | Path | Primary Responsibilities |
| :--- | :--- | :--- |
| **Super Admin** | `/superadmin` | Global Command Center, macro KPIs, plan distribution, platform health |
| **Super Admin Orgs** | `/superadmin/organizations` | Multi-tenant workspace control plane, tenant suspension/activation, search |
| **Super Admin Users** | `/superadmin/users` | Platform user directory across all tenants, role & SSO provider filtering |
| **Authentication** | `/` | Login, domain search, 2FA OTP prompt, password recovery request |
| **Org Registration** | `/register-org` | Tenant slug reservation, initial admin signup, 14-day trial startup |
| **Setup Password** | `/setup-password` | Invitation acceptance & password initialization via secure token |
| **Admin Dashboard** | `/admin` | Customizable widget dashboard, live ticker, announcements, KPIs |
| **Admin Timesheet** | `/admin/timesheet` | Master weekly grid, daily hour edits, approvals, rejections, unsubmit |
| **Admin Approvals** | `/admin/approvals` | Filterable queue of submitted timesheets awaiting sign-off |
| **Admin Tasks** | `/admin/tasks` | Task creation, status/priority groupings, assignees, comments |
| **Admin Queue** | `/admin/queue` | Task queue allocation, rejected task inspection, supervisor reassignments |
| **Admin Projects** | `/admin/projects` | Project setup, client assignment, budgets, billing rates, team leads |
| **Admin Clients** | `/admin/clients` | Client directory, billing rates, contact details, status |
| **Admin Employees** | `/admin/employees` | Staff roster, hourly/monthly rates, departments, locations, shifts |
| **Admin Reports** | `/admin/reports/*` | Comprehensive analytics, All-Details report, Excel/CSV exports |
| **Super Admin** | `/admin/organizations` | Global tenant directory, status toggling (ACTIVE/SUSPENDED), seat overrides |
| **Employee Home** | `/employee` | Daily clock-in/pause/out, assigned tasks, project progress |
| **Employee Timesheet**| `/employee/timesheet`| Weekly hour logging, daily comments, timesheet submission, unsubmit requests |
| **Employee Tasks** | `/employee/tasks` | Personal task board with detail modal, comments, and attachments |
| **Client Portal** | `/client/*` | Read-only / limited view of associated projects, tasks, and timesheets |

### 5.3 Component Architecture & Reusability
- **Modals:** `TaskModal.tsx`, `ProjectModal.tsx`, `ClientModal.tsx`, `AddEmployeeModal.tsx`, `CoordinatorModal.tsx`, `TaskActivityLogModal.tsx`, `SendAnnouncementModal.tsx`.
- **Widgets:** `TimeTrackerWidget.tsx` (floating real-time timer), `AdminDashboardCharts.tsx`, `EmployeeCharts.tsx`, `NotificationBell.tsx`.
- **Forms:** Settings modular forms (`ProfileForm`, `OrganizationForm`, `SecurityForm`, `NotificationForm`, `SubscriptionPlansForm`, `CustomizeDashboardForm`, `TeamsIntegrationSettings`).

---

## 6. Backend Architecture & Server Actions

The backend follows a hybrid Next.js architecture combining **Route Handlers** (for external APIs, OAuth callbacks, and file streaming) and **Server Actions** (for internal client-server RPC operations).

### 6.1 Server Actions (`src/app/actions.ts`)
The server actions handle all business logic, validation, and database operations. Key operational areas include:

1. **Authentication & Identity:**
   - `loginAction(email, password)`: Validates credentials, checks 2FA requirements, returns session tokens.
   - `verifyTwoFactorOtpAction(email, otp)`: Validates 6-digit email OTP and issues session token.
   - `resendTwoFactorOtpAction(email)`: Generates fresh OTP with 30-second rate-limiting cooldown.
   - `requestPasswordResetAction(email)`: Sends password reset link with single-use setup token.
   - `validateSetupTokenAction(token)`: Validates invitation or reset token validity.
   - `completeSetupPasswordAction(token, password)`: Sets password and marks user as active.
   - `getCurrentUserAction()`: Reads session cookie and returns current user details.
   - `logoutAction()`: Destroys session cookie.

2. **Tenant & Organization Management:**
   - `checkSlugAvailabilityAction(slug)`: Verifies if a subdomain slug is available.
   - `findOrganizationByDomainOrSlugAction(query)`: Finds organization matching a corporate domain or slug.
   - `registerOrganizationAction(data)`: Creates organization, default department, admin user, and initializes 14-day trial.
   - `fetchSuperAdminOrganizationsAction()`: Returns all organizations with employee/project counts.
   - `toggleOrganizationStatusAction(orgId, status)`: Activates or suspends an organization.
   - `selectOrganizationSubscriptionPlanAction(planId)`: Changes subscription plan and enforces seat limits.

3. **Timesheet Lifecycle:**
   - `fetchTimesheetsAction()`: Fetches all timesheets filtered by organization.
   - `fetchEmployeeTimesheetsAction(employeeId)`: Fetches timesheets for a specific employee.
   - `upsertTimesheetAction(data)`: Creates or updates weekly timesheet status.
   - `approveTimesheetAction(timesheetId, employeeId, weekStart)`: Approves timesheet, logs submission event, sends email alert.
   - `rejectTimesheetAction(timesheetId, employeeId, weekStart, comment)`: Rejects timesheet with mandatory feedback comment.
   - `requestUnsubmitTimesheetAction(employeeId, weekStart, reason)`: Employee request to unsubmit an already submitted timesheet.
   - `unsubmitTimesheetAction(timesheetId, employeeId, weekStart)`: Reverts timesheet status to "Not Submitted".

4. **Task & Project Operations:**
   - `fetchTasksAction()`, `createTaskAction(data)`, `updateTaskAction(id, data)`, `deleteTaskAction(id)`: Full CRUD with assignee connections.
   - `updateTaskStatusAction(id, status)`: Transitions task status, creates activity log, sends notifications to assignees.
   - `fetchProjectsAction()`, `createProjectAction(data)`, `updateProjectAction(id, data)`, `deleteProjectAction(id)`: Full project management with automatic code generation.
   - `addTaskCommentAction(taskId, content, attachments, replyToId)`: Posts comment, triggers mention emails, logs activity.

5. **Attendance & Time Tracking:**
   - `getDailyTimeAction(employeeId, date)`: Fetches attendance record for specified day.
   - `clockInAction(employeeId, date)`: Sets status to "Running", updates `lastClockInTime`.
   - `pauseTimeAction(employeeId, date)`: Calculates elapsed time, accumulates into `totalSeconds`, sets status to "Paused".
   - `clockOutAction(employeeId, date)`: Finalizes daily hours, sets status to "Completed".

6. **Trash & Recovery Operations:**
   - `fetchTrashAction()`: Returns soft-deleted items for current user or organization.
   - `restoreTrashAction(id)`: Deserializes entity data from JSON and recreates record in primary table.
   - `hardDeleteTrashAction(id)`: Permanently purges record from `Trash` table.

---

## 7. Database Architecture

The database is built on **MySQL / MariaDB** managed through **Prisma ORM**.

```mermaid
erDiagram
    Organization ||--o{ Employee : "employs"
    Organization ||--o{ Department : "contains"
    Organization ||--o{ Location : "operates"
    Organization ||--o{ Client : "services"
    Organization ||--o{ Project : "owns"
    Organization ||--o{ Task : "manages"
    Organization ||--o{ Timesheet : "tracks"
    
    Department ||--o{ Employee : "assigned to"
    Location ||--o{ Employee : "located at"
    Client ||--o{ Project : "commissions"
    Client ||--o{ Employee : "client contacts"
    
    Employee ||--o{ Project : "manages (managerId)"
    Employee ||--o{ Project : "leads (teamLeadId)"
    Employee }o--o{ Project : "team members"
    Employee ||--o{ Task : "assigned to"
    Employee ||--o{ Timesheet : "submits"
    Employee ||--o{ DailyTime : "clocks"
    Employee ||--o{ Notification : "receives"
    Employee ||--o{ Trash : "owns"
    Employee ||--o| TeamsIntegration : "connects"
    
    Project ||--o{ Task : "contains"
    Task ||--o{ TaskComment : "has comments"
    Task ||--o{ TaskActivity : "logs activities"
```

### 7.1 Prisma Models & Schema Summary

1. **`Organization`**: Multi-tenant workspace root.
   - Fields: `id` (UUID), `name`, `slug` (Unique), `domain`, `microsoftTenantId` (Unique), `googleDomain`, `logoUrl`, `status` (`ACTIVE`/`SUSPENDED`), `subscriptionPlan` (`TRIAL`/`FREE`/`STANDARD`/`UNLIMITED`), `subscriptionStatus`, `trialEndsAt`, `maxSeats`, `lastTrialNotificationDay`.
2. **`Employee`**: User identity and profile across all roles.
   - Fields: `id` (Int PK), `firstName`, `lastName`, `email` (Unique), `password`, `role` (comma-separated roles), `code`, `department`, `departmentId`, `location`, `locationId`, `timeliveId` (Unique), `shift`, `phone`, `hireDate`, `workType`, `billingType`, `employeeRate`, `employeeCurrency`, `billingRateType`, `avatarUrl`, notification preferences (`emailNotifications`, `taskAssignmentNotifications`, etc.), 2FA fields (`twoFactorEnabled`, `twoFactorOtp`, `twoFactorOtpExpires`), `setupToken` (Unique), `organizationId`, `authProvider` (`LOCAL`/`MICROSOFT`), `microsoftOid`.
3. **`Department`**: Organizational department.
   - Fields: `id`, `name`, `code`, `timeliveId`, `description`, `organizationId`. Unique constraint on `[name, organizationId]`.
4. **`Location`**: Office or physical branch location.
   - Fields: `id`, `name`, `timeliveId`, `organizationId`. Unique constraint on `[name, organizationId]`.
5. **`Client`**: Business client organization.
   - Fields: `id`, `name`, `nickname`, `timeliveId`, `email`, `country`, `address`, `city`, `contactNumber`, `defaultRate`, `fixedBidMode`, `status`, `organizationId`.
6. **`Project`**: Work project commissioned by a client.
   - Fields: `id`, `name`, `code`, `timeliveId`, `clientId`, `clientName`, `teamLeadId`, `managerId`, `coordinatorId`, `defaultBillingRate`, `billingType`, `projectType`, `estimatedDuration`, `fixedCost`, `startDate`, `endDate`, `estimatedCost`, `status` (`Active`/`On Hold`/`Completed`), `organizationId`. Unique constraint on `[code, organizationId]`.
7. **`Task`**: Work item within a project.
   - Fields: `id`, `projectId`, `projectName`, `organizationId`, `name`, `workedHours`, `estimatedHours`, `startDate`, `dueDate`, `reportedTo`, `status` (`Not Started`/`In Progress`/`Completed`/`On Hold`), `priority` (`Low`/`Medium`/`High`/`Critical`), `description`, `workDescription`, `attachmentFileNames` (JSON array), `billingType` (`billable`/`non-billable`).
8. **`Timesheet`**: Weekly timesheet header.
   - Fields: `id`, `employeeId`, `organizationId`, `timeliveId` (Unique), `weekStart` (Date), `status` (`Not Submitted`/`Submitted`/`Approved`/`Rejected`/`Unsubmitted`), `rejectionComment`. Unique constraint on `[employeeId, weekStart]`.
9. **`Notification`**: User alerts and announcements.
   - Fields: `id`, `userId`, `message`, `isRead`, `createdAt`.
10. **`Trash`**: Soft-delete metadata store.
    - Fields: `id`, `userId`, `entityType`, `entityId`, `entityData` (JSON snapshot), `createdAt`.
11. **`DailyTime`**: Day-level attendance clock records.
    - Fields: `id`, `employeeId`, `date` (Date), `status` (`Not Started`/`Running`/`Paused`/`Completed`), `totalSeconds`, `lastClockInTime`. Unique on `[employeeId, date]`.
12. **`TaskComment`**: Threaded discussion on a task.
    - Fields: `id`, `taskId`, `authorId`, `content`, `attachmentFileNames` (JSON array), `replyToId`, `reactions` (JSON), `seenBy` (JSON).
13. **`TaskActivity`**: Immutable audit log for task modifications.
    - Fields: `id`, `taskId`, `userName`, `action`, `details`, `createdAt`.
14. **`TeamsIntegration`**: Account mapping between Employee and Microsoft Teams user.
    - Fields: `id`, `employeeId` (Unique), `teamsUserId` (Unique), `teamsUserName`, `teamsTenantId`, `conversationId`, `serviceUrl`, `pairingCode`, `pairingExpires`.
15. **`TimesheetSubmissionLog`**: Historical audit log of timesheet submissions and approvals.
    - Fields: `id`, `timesheetId`, `employeeId`, `submittedByUserId`, `weekStart`, `submittedAt`, `totalHours`, `taskCount`, `projectCount`, `status`, `note`.

---

## 8. API & Route Documentation

### 8.1 HTTP Route Handlers (`src/app/api/`)

| Endpoint | Method | Purpose | Authentication |
| :--- | :--- | :--- | :--- |
| `/api/auth/login/microsoft` | `GET` | Initiates Microsoft Entra ID SSO OAuth redirect | Public (validates `slug` param/header) |
| `/api/auth/callback/microsoft` | `GET`, `POST` | Handles OAuth redirect, verifies claims, provisions user | Public (verified via anti-CSRF HMAC state) |
| `/api/auth/sso-success` | `GET` | Cross-subdomain session cookie setter and redirect | Signed `token` param |
| `/api/teams/bot` | `GET`, `POST` | Microsoft Teams Outgoing Webhook Bot endpoint | HMAC-SHA256 signature / Teams JWT |
| `/api/teams/notify` | `GET`, `POST` | Incoming webhook dispatcher for Teams channel alerts | JWT Bearer (if `JWT_SECRET` set) |
| `/api/teams/manifest` | `GET` | Generates Microsoft Teams manifest package JSON | Public |
| `/api/upload` | `POST` | Multipart file upload with monthly directory partitioning | Valid session required |
| `/api/uploads/[...filename]` | `GET` | File retrieval stream with path-traversal prevention | Public / Session logged |
| `/api/migrate` | `GET` | Programmatic execution of `prisma migrate deploy` | Server / Internal |
| `/api/env` | `GET` | Runtime diagnostics reporting boolean configuration flags | Public / Diagnostic |

---

## 9. Authentication & Security Architecture

### 9.1 Session Management
- **Token Mechanism:** Cryptographically signed JSON Web Tokens (HS256) generated via `jose`.
- **Secret Key:** `JWT_SECRET` environment variable with fallback for consistent development signing.
- **Token Claims:** `{ id, email, role, name, organizationId, organizationSlug }`.
- **Persistence:** Stored in HTTP-only, secure (in production), `SameSite=Lax` cookie `auth_token` with 1-year lifetime (`maxAge: 31,536,000`).
- **Cross-Tab Synchronization:** `UserProvider` mirrors token state in `sessionStorage` and `localStorage`, reconciling tokens on window focus to prevent multi-tab user contamination.

### 9.2 Two-Factor Authentication (2FA)
- Users with `twoFactorEnabled = true` must complete a two-step login.
- Upon valid email/password verification, a random 6-digit cryptographic OTP is generated and stored in `twoFactorOtp` with a 10-minute expiration (`twoFactorOtpExpires`).
- The OTP is emailed via Nodemailer. The user must verify the OTP via `verifyTwoFactorOtpAction` before the session JWT is issued.

### 9.3 Microsoft Entra ID (Azure AD) SSO
- Integrates multi-tenant Microsoft Identity platform (`https://login.microsoftonline.com/common/oauth2/v2.0/authorize`).
- Anti-CSRF protection uses an HMAC-SHA256 signature binding `organizationSlug`, random `nonce`, `timestamp`, and optional `setupToken`.
- On callback, ID token claims (`tid`, `oid`, `email`, `name`) are validated. If the organization is already bound to a Microsoft Tenant ID (`microsoftTenantId`), the user must belong to that tenant.
- Auto-provisions new users into the organization's default department via JIT provisioning.

### 9.4 Microsoft Teams Security
- Outgoing Webhook requests are verified using HMAC-SHA256 against `TEAMS_OUTGOING_WEBHOOK_SECRET`.
- Bot Framework activities verify JWT Bearer tokens against Microsoft public keys when configured.

---

## 10. Business Logic & Core Workflows

### 10.1 Timesheet Lifecycle
```mermaid
stateDiagram-v2
    [*] --> NotSubmitted : Week Begins / Task Created
    NotSubmitted --> Submitted : Employee Submits Timesheet
    Submitted --> Approved : Manager / Admin Approves
    Submitted --> Rejected : Manager / Admin Rejects (with comment)
    Rejected --> Submitted : Employee Corrects & Re-submits
    Submitted --> Unsubmitted : Employee Requests Unsubmit / Admin Overrides
    Unsubmitted --> Submitted : Employee Modifies & Submits
    Approved --> Unsubmitted : Admin Reverts Approval
```

1. **Daily Hour Entry:** Employees enter daily hours per task row in the timesheet grid.
2. **Submission:** Submitting locks the timesheet, transitions status to `Submitted`, records an entry in `TimesheetSubmissionLog`, and alerts supervisors via email and Microsoft Teams.
3. **Approval / Rejection:**
   - **Approval:** Marks timesheet as `Approved`. Log is updated.
   - **Rejection:** Requires mandatory rejection feedback comment. The timesheet returns to `Rejected`, notifying the employee to correct hours.
4. **Unsubmit Workflow:** If an employee needs to make corrections to a submitted timesheet, they can submit an unsubmit request with a justification. Administrators can immediately unsubmit or approve the request.

### 10.2 SaaS Subscription & Seat Limits
- **Plans:**
  - `TRIAL`: 14-day free access, unlimited seats, all enterprise features enabled.
  - `FREE`: Free forever, capped at 3 seats.
  - `STANDARD` (Growth): $3.99/mo, capped at 50 seats, includes custom subdomains and reports.
  - `UNLIMITED` (Enterprise): $11.99/mo, unlimited seats, Microsoft Teams bot, Entra ID SSO.
- **Enforcement:** `checkOrganizationSeatLimit(orgId)` verifies active employee count against `maxSeats`. If the limit is reached, adding or inviting new team members is blocked.
- **Milestone Alerts:** Organization trial days are monitored (milestones: 7, 10, 12, 13, 14, 15 days), triggering automated administrative notifications.

---

## 11. External Integrations

### 11.1 Microsoft Teams
- **Outgoing Webhook Bot:** Configured at `/api/teams/bot`. Responds to `@Timeaura` commands in channels:
  - `#help`: Lists available bot commands.
  - `#link <code>`: Connects Teams identity to Time-N-Trace profile using a 6-digit pairing code.
  - `#clockin` / `#clockout`: Manages attendance directly from Teams chat.
  - `#status`: Shows current attendance status and today's total accumulated time.
  - `#tasks`: Returns list of currently assigned active tasks.
  - `#hours`: Displays weekly logged hours.
- **Incoming Webhook Notifications:** Dispatches MessageCards to Teams channels via `TEAMS_INCOMING_WEBHOOK_URL` for task assignments, status completions, and timesheet submissions.

### 11.2 Email & SMTP (Nodemailer)
- Transports emails for system events:
  - User invitation with secure setup link.
  - Password reset with single-use token.
  - Two-factor authentication (2FA) OTP codes.
  - Task assignment, update, and @mention notifications.
  - Weekly timesheet submission and approval alerts.
- Respects individual employee preferences configured in `Employee` notification flags.

### 11.3 File Storage & Uploads
- Files uploaded via `/api/upload` are validated and saved to disk.
- Storage path is determined by `UPLOAD_DIR` (defaults to `./public/uploads`).
- Files are organized into monthly subdirectories (`YYYY-MM/`) with timestamped, sanitized filenames.
- Downloads via `/api/uploads/[...filename]` enforce strict segment-level path sanitization to prevent directory traversal attacks.

---

## 12. Environment Variables & Runtime Settings

> **SECURITY NOTE:** Documented below are variable names and purposes only. Actual secret credentials, production passwords, and tokens must NEVER be stored in architecture documents.

| Variable Name | Required | Purpose |
| :--- | :---: | :--- |
| `DATABASE_URL` | **Yes** | Connection string for MariaDB/MySQL (e.g. `mysql://user:pass@host:3306/db_name`) |
| `JWT_SECRET` | **Yes** | Cryptographic secret used for signing session JWTs and OAuth anti-CSRF state |
| `NEXT_PUBLIC_APP_URL` | **Yes** | Canonical base URL of the web application (e.g. `http://localhost:3000` or `https://timentrace.com`) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Optional | Apex domain used for subdomain routing (e.g. `timentrace.com`) |
| `UPLOAD_DIR` | Optional | Filesystem path for stored attachments (default: `./public/uploads`) |
| `EMAIL_HOST` | Optional | SMTP server hostname (e.g. `sandbox.smtp.mailtrap.io` or corporate SMTP) |
| `EMAIL_PORT` | Optional | SMTP server port (e.g. `587` or `465`) |
| `EMAIL_SECURE` | Optional | Set to `"true"` for SSL/TLS, `"false"` for STARTTLS |
| `EMAIL_USER` | Optional | SMTP authentication username |
| `EMAIL_PASSWORD` | Optional | SMTP authentication password |
| `EMAIL_FROM_ADDRESS` | Optional | Sender email address for outgoing system emails |
| `EMAIL_FROM_NAME` | Optional | Display name for outgoing system emails |
| `MICROSOFT_APP_ID` | Optional | Microsoft Entra ID Application (Client) ID for SSO |
| `MICROSOFT_APP_SECRET` | Optional | Microsoft Entra ID Client Secret |
| `TEAMS_OUTGOING_WEBHOOK_SECRET` | Optional | Security Token from Microsoft Teams Outgoing Webhook |
| `TEAMS_INCOMING_WEBHOOK_URL` | Optional | Webhook URL for Microsoft Teams channel notifications |

---

## 13. Development & Maintenance Commands

### 13.1 Standard Development Operations
- **Install Dependencies:**
  ```bash
  npm install
  ```
- **Run Local Development Server:**
  ```bash
  npm run dev
  # Runs: next dev --webpack
  ```
- **Build Production Application:**
  ```bash
  npm run build
  # Runs: next build --webpack
  ```
- **Start Production Server:**
  ```bash
  npm run start
  # Runs: next start
  ```
- **Code Linting:**
  ```bash
  npm run lint
  ```
- **Generate Prisma Client:**
  ```bash
  npx prisma generate
  ```

### 13.2 Database & Seeding Operations
> [!IMPORTANT]
> The following commands interact with the database. Non-destructive commands may be run autonomously. Any command that modifies schema or resets data requires explicit user confirmation.

- **Check Prisma Schema Validity:**
  ```bash
  npx prisma validate
  ```
- **Apply Pending Migrations (Production/Dev):**
  ```bash
  npx prisma migrate deploy
  ```
- **Run Standard Seed Data:**
  ```bash
  npx tsx prisma/seed.ts
  ```
- **Create / Reset Super Admin User:**
  ```bash
  npx tsx scripts/create-superadmin.ts
  ```
- **Seed Super Admin Demo Workspace:**
  ```bash
  npx tsx scripts/seed-superadmin.ts
  ```
- **Import TimeLive Legacy CSV Data:**
  ```bash
  npx tsx scripts/migrate-departments.ts
  npx tsx scripts/migrate-locations.ts
  npx tsx scripts/migrate-clients.ts
  npx tsx scripts/migrate-employees.ts
  npx tsx scripts/migrate-projects.ts
  ```

> [!CAUTION]
> **Strictly Protected Destructive Commands:**
> Never execute `scripts/clean-reset.ts`, `scripts/backup-and-wipe.ts`, or `npx prisma migrate reset` without explicit, informed confirmation from the user.

---

## 14. Dependencies & Change Impact Reference

When modifying features, changes commonly cascade across specific architectural boundaries:

| Feature / Domain | Frontend Files | Server Actions & Lib Files | Database Models |
| :--- | :--- | :--- | :--- |
| **Authentication & 2FA** | `src/app/page.tsx`<br>`src/components/UserProvider.tsx` | `src/app/actions.ts`<br>`src/lib/auth.ts`<br>`src/lib/mail.ts` | `Employee` |
| **Multi-Tenancy & SSO** | `src/app/register-org/page.tsx`<br>`src/app/api/auth/*` | `src/proxy.ts`<br>`src/lib/tenant.ts`<br>`src/lib/microsoft-sso.ts` | `Organization`<br>`Employee`<br>`Department` |
| **Timesheets & Approvals** | `src/app/admin/timesheet/page.tsx`<br>`src/app/employee/timesheet/page.tsx`<br>`src/app/admin/approvals/page.tsx` | `src/app/actions.ts`<br>`src/lib/timesheets.ts` | `Timesheet`<br>`TimesheetSubmissionLog`<br>`Task`<br>`DailyTime` |
| **Tasks & Collaboration** | `src/components/TaskModal.tsx`<br>`src/components/TaskDetailsView.tsx`<br>`src/app/admin/tasks/*` | `src/app/actions.ts`<br>`src/lib/tasks.ts`<br>`src/lib/comments.ts` | `Task`<br>`TaskComment`<br>`TaskActivity`<br>`Employee` |
| **Daily Attendance** | `src/components/TimeTrackerWidget.tsx`<br>`src/app/employee/page.tsx` | `src/app/actions.ts`<br>`src/lib/timetracking.ts` | `DailyTime`<br>`Employee` |
| **Projects & Clients** | `src/components/ProjectModal.tsx`<br>`src/components/ClientModal.tsx`<br>`src/app/admin/projects/*` | `src/app/actions.ts`<br>`src/lib/projects.ts`<br>`src/lib/clients.ts` | `Project`<br>`Client`<br>`Employee` |
| **Departments & Locations** | `src/app/admin/departments/*`<br>`src/app/admin/locations/*` | `src/app/actions.ts`<br>`src/lib/departments.ts`<br>`src/lib/locations.ts` | `Department`<br>`Location`<br>`Employee` |
| **MS Teams Integration** | `src/components/settings/TeamsIntegrationSettings.tsx`<br>`src/app/teams/*` | `src/app/api/teams/*`<br>`src/lib/teams-bot.ts`<br>`src/lib/teams-auth.ts`<br>`src/lib/teams-notifications.ts` | `TeamsIntegration`<br>`Employee`<br>`Task` |
| **SaaS Subscriptions** | `src/components/settings/SubscriptionPlansForm.tsx`<br>`src/app/admin/organizations/*` | `src/app/actions.ts`<br>`src/lib/subscription.ts`<br>`src/lib/subscription-plans.ts` | `Organization`<br>`Employee` |
| **Trash & Recovery** | `src/components/TrashDashboard.tsx`<br>`src/app/admin/trash/page.tsx` | `src/app/actions.ts`<br>`src/lib/trash.ts` | `Trash`<br>`Employee`<br>`Client`<br>`Project`<br>`Task` |

---

## 15. Existing Limitations & Known Constraints

1. **Coordinator Feature Paused:**
   - The coordinator role and routes (`src/app/coordinator/*`) are temporarily disabled and redirect to `/`.
   - The underlying models (`coordinatorId` on `Project`, `ClientCoordinator` actions) remain intact in schema and server actions for seamless reactivation in a future release.
2. **Next.js 16 Webpack Requirement:**
   - Next.js 16 uses Turbopack by default. Because of custom loaders and standalone bundling constraints, all dev and build commands must pass `--webpack` (`next dev --webpack`, `next build --webpack`).
3. **MariaDB URL Parsing:**
   - In `src/lib/db.ts`, `normaliseDatabaseUrl` explicitly handles URL encoding, host alias (`localhost` -> `127.0.0.1`), and connection pool timeouts (`pool_timeout`, `connection_limit`). `DATABASE_URL` must follow standard MySQL/MariaDB URL format.
4. **Standalone Docker Asset Copying:**
   - Next.js standalone output does not automatically bundle the `public/` directory or static build artifacts into `.next/standalone`. The `Dockerfile` explicitly copies `./public` and `./.next/static` into the runner layer.

---

## 16. Development Conventions

1. **Strict Non-Destructive Operations:** Never delete or wipe project records or files without explicit user approval.
2. **Server Action Pattern:**
   - Keep actions in `src/app/actions.ts` or domain service files under `src/lib/`.
   - Return structured response objects: `{ success: boolean, message?: string, error?: string, ...data }`.
   - Always verify the active tenant via `getCurrentOrganization()` or `getSessionTenant()`.
3. **Client Component Conventions:**
   - Mark interactive UI files with `"use client"`.
   - Always consume `useUser()` from `@/components/UserProvider` rather than decoding cookies on the client.
   - Use `toast.success()` and `toast.error()` from `react-hot-toast` for user action feedback.
4. **Styling & Tokens:**
   - Use semantic Tailwind CSS classes referencing color tokens (`bg-background`, `text-foreground`, `border-border`, `text-muted`).
   - Do not hardcode static colors when dark-mode adaptability is required.

---

## 17. Documentation Maintenance & Status

- **Status:** Project architecture synchronized with Timesheet module import button, additive migration `20261126120000_extend_timesheet_fields`, and Timelive timesheets data synchronization.
- **Last Verified Date:** November 26, 2026.
- **Author:** Autonomous Senior Software Engineer Agent.
- **Maintenance Policy:**
  - This document is the master knowledge base for the project.
  - For all future development requests, read this document first.
  - Update relevant sections incrementally whenever schemas, routes, server actions, or business logic change.
  - Do not delete or rewrite this document without explicit authorization.
