export type Role = string;

export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  role: Role;
  clientId?: number | null;
  twoFactorEnabled?: boolean;
}

export type EmployeeStatus = "Active" | "Inactive";

export type Shift = "day" | "evening" | "night";

export interface Employee {
  id: number;
  name: string;
  code: string;
  email: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  password?: string;
  role: Role;
  department: string | null; // Still nullable for display/UI flexibility
  departmentId?: number | null;
  location: string | null;
  locationId?: number | null;
  timeliveId?: number | null;
  status?: EmployeeStatus;
  shift: Shift; // only three options shown in UI
  clientId?: number | null;

  // Details (non‑nullable for UI; fall back to "" if null in DB)
  address: string;
  city: string;
  stateRegion: string;
  country: string;
  zip: string;
  phone: string;
  hireDate: string;
  terminationDate?: string;
  dob?: string | null;

  // Billing
  workType: "standard" | "overtime";
  billingType: "hourly" | "monthly";
  employeeRate: string;
  employeeCurrency: string;
  billingRateType: "fixed" | "hourly";
  billingCurrency: string;
  billingStart: string;
  billingEnd?: string;
  avatarUrl?: string | null;
  emailNotifications?: boolean;
  taskAssignmentNotifications?: boolean;
  taskUpdateNotifications?: boolean;
  taskStatusNotifications?: boolean;
  taskMentionNotifications?: boolean;
  weeklyReport?: boolean;
  securityAlerts?: boolean;
  twoFactorEnabled?: boolean;
  setupToken?: string | null;
  setupTokenExpires?: string | null;
  organizationId?: string | null;
}

export type EmployeeProfile = Employee;

export interface Department {
  id: number;
  name: string;
  code?: string;
  timeliveId?: number;
  description?: string;
  employeeCount?: number;
  organizationId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Location {
  id: number;
  name: string;
  timeliveId?: number;
  employeeCount?: number;
  organizationId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type ClientStatus = "Active" | "Inactive";

export interface Client {
  id: number;
  name: string;
  nickname?: string;
  timeliveId?: number;
  email: string;
  country: string;
  address?: string;
  address2?: string;
  city?: string;
  stateRegion?: string;
  zip?: string;
  contactNumber?: string;
  telephone2?: string;
  fax?: string;
  website?: string;
  notes?: string;
  defaultRate?: string;
  fixedBidMode: boolean;
  status: ClientStatus;
  organizationId?: string | null;
}

export type ProjectStatus = "Active" | "On Hold" | "Completed";

export interface Project {
  id: number;
  name: string;
  code: string;
  timeliveId?: number | null;
  clientId: number;
  clientName: string;
  teamLeadId: number | null;
  managerId: number | null;
  coordinatorId?: number | null;
  teamMemberIds?: number[];
  defaultBillingRate?: string;
  billingType?: "fixed" | "hourly" | "non-billable";
  projectType?: string | null;
  estimatedDuration?: number | null;
  isDisabled?: boolean;
  fixedCost?: string;
  startDate?: string;
  endDate?: string;
  budget?: string;
  totalHours?: number;
  invoiceFileName?: string;
  description?: string;
  duration?: string;
  estimatedCost?: string;
  status: ProjectStatus;
  organizationId?: string | null;
}

export type TaskStatus = "Not Started" | "In Progress" | "Completed" | "On Hold";
export type TaskPriority = "Low" | "Medium" | "High" | "Critical";
export type TaskBillingType = "billable" | "non-billable";

export interface Task {
  id: number;
  projectId: number;
  projectName: string;
  name: string;
  code?: string | null;
  workedHours: number;
  estimatedHours?: number;
  assigneeIds: number[];
  date: string;
  dueDate?: string;
  reportedTo?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  taskType?: string | null;
  milestone?: string | null;
  completedPercent?: number | null;
  isCompleted?: boolean;
  estimatedCost?: number | null;
  actualCost?: number | null;
  billableHours?: number | null;
  nonBillableHours?: number | null;
  duration?: string | null;
  description?: string;
  workDescription?: string;
  attachmentFileNames?: string[];
  billingType: TaskBillingType;
  createdAt?: string;
  startDate?: string;
  organizationId?: string | null;
}

export interface Timesheet {
  id: number;
  employeeId: number;
  weekStart: string;
  status: string;
  rejectionComment?: string;
  organizationId?: string | null;
  timeliveId?: number | null;
}

export interface Notification {
  id: number;
  userId: number;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface TaskComment {
  id: number;
  taskId: number;
  authorId: number;
  authorName: string;
  content: string;
  attachmentFileNames: string[];
  createdAt: string;
  updatedAt: string;
  replyToId?: number | null;
  reactions?: { userId: number; userName: string; emoji: string }[];
  seenBy?: number[];
}
