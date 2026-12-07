"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  LogOut,
  User as UserIcon,
  Loader2,
  ShieldAlert,
  Clock4,
  Briefcase,
  FolderKanban,
  ClipboardList,
  Settings,
  CheckSquare,
  Trash2,
  BarChart3,
  Inbox,
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  MapPin,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useUser } from "@/components/UserProvider";
import {
  logoutAction,
  createTaskAction,
  createProjectAction,
  createClientAction,
  createEmployeeAction,
  createDepartmentAction,
  fetchAdminEmployeesAction,
  fetchClientsAction,
  fetchTaskQueueCountAction,
} from "@/app/actions";
import { toast } from "react-hot-toast";
import inforicaLogo from "../../../public/tnt logos/inforica.png";
import TaskModal from "@/components/TaskModal";
import ProjectModal from "@/components/ProjectModal";
import ClientModal from "@/components/ClientModal";
import AddEmployeeModal from "@/components/AddEmployeeModal";

type NavItem =
  | { type: "link"; href: string; label: string; icon: React.ElementType }
  | {
      type: "group";
      label: string;
      icon: React.ElementType;
      basePath: string;
      children: {
        label: string;
        basePath: string;
        items: { href: string; label: string }[];
      }[];
    };

const superAdminNavLinks: NavItem[] = [
  { type: "link", href: "/superadmin", label: "Dashboard", icon: LayoutDashboard },
  { type: "link", href: "/superadmin/organizations", label: "Organizations", icon: Building2 },
  { type: "link", href: "/superadmin/users", label: "Platform Users", icon: Users },
  { type: "link", href: "/admin/timesheet", label: "Timesheet", icon: Clock4 },
  {
    type: "group",
    label: "Tasks",
    icon: ClipboardList,
    basePath: "/admin/tasks",
    children: [
      {
        label: "Status",
        basePath: "/admin/tasks/status",
        items: [
          { href: "/admin/tasks/status/in-progress", label: "In Progress" },
          { href: "/admin/tasks/status/not-started", label: "Not Started" },
          { href: "/admin/tasks/status/on-hold",     label: "On Hold" },
          { href: "/admin/tasks/status/completed",   label: "Completed" },
        ],
      },
      {
        label: "Priority",
        basePath: "/admin/tasks/priority",
        items: [
          { href: "/admin/tasks/priority/critical", label: "Critical" },
          { href: "/admin/tasks/priority/high",     label: "High" },
          { href: "/admin/tasks/priority/medium",   label: "Medium" },
          { href: "/admin/tasks/priority/low",      label: "Low" },
        ],
      },
    ],
  },
  { type: "link", href: "/admin/queue",        label: "Task Queue",   icon: Inbox },
  {
    type: "group",
    label: "Projects",
    icon: FolderKanban,
    basePath: "/admin/projects",
    children: [
      {
        label: "Status",
        basePath: "/admin/projects/status",
        items: [
          { href: "/admin/projects/status/active",    label: "Active" },
          { href: "/admin/projects/status/on-hold",   label: "On Hold" },
          { href: "/admin/projects/status/completed", label: "Completed" },
        ],
      },
    ],
  },
  { type: "link", href: "/admin/approvals",    label: "Approvals",    icon: CheckSquare },
  { type: "link", href: "/admin/employees",    label: "Employees",    icon: Users },
  {
    type: "group",
    label: "Clients",
    icon: Briefcase,
    basePath: "/admin/clients",
    children: [
      {
        label: "Status",
        basePath: "/admin/clients/status",
        items: [
          { href: "/admin/clients/status/active",   label: "Active" },
          { href: "/admin/clients/status/inactive", label: "Inactive" },
        ],
      },
    ],
  },
  { type: "link", href: "/admin/departments",  label: "Departments",  icon: Briefcase },
  { type: "link", href: "/admin/locations",    label: "Locations",    icon: MapPin },
  { type: "link", href: "/admin/reports",      label: "Reports",      icon: BarChart3 },
  { type: "link", href: "/admin/trash",        label: "Trash",        icon: Trash2 },
  { type: "link", href: "/admin/settings",     label: "Settings",     icon: Settings },
];

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user: currentSuperAdmin, isLoading, logout } = useUser();
  const [mounted, setMounted] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Modals state for + New quick actions
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isDepartmentModalOpen, setIsDepartmentModalOpen] = useState(false);

  // Datasets for modals
  const [employees, setEmployees] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  // Collapsible nav groups
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const newMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const roles = (currentSuperAdmin?.role || "").toLowerCase().split(",").map((r) => r.trim());
  const isSuperAdmin = roles.some((r) => r.includes("super_admin") || r.includes("superadmin"));

  // Check access permissions
  useEffect(() => {
    if (!isLoading && mounted) {
      if (!currentSuperAdmin) {
        router.replace("/");
      } else if (!isSuperAdmin) {
        toast.error("Access restricted: Super Admin privileges required.");
        if (roles.includes("admin") || roles.includes("teamlead")) {
          router.replace("/admin");
        } else if (roles.includes("client")) {
          router.replace("/client");
        } else {
          router.replace("/employee");
        }
      }
    }
  }, [currentSuperAdmin, isLoading, isSuperAdmin, roles, router, mounted]);

  // Click outside for + New menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (newMenuRef.current && !newMenuRef.current.contains(event.target as Node)) {
        setIsNewMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const loadQueueCount = async () => {
    try {
      const count = await fetchTaskQueueCountAction();
      setQueueCount(count);
    } catch (e) {
      console.error("Failed to load queue count:", e);
    }
  };

  const loadData = async () => {
    try {
      const [empData, clientData] = await Promise.all([
        fetchAdminEmployeesAction(),
        fetchClientsAction(),
      ]);
      setEmployees(empData || []);
      setClients(clientData || []);
    } catch (e) {
      console.error("Failed to load layout datasets:", e);
    }
  };

  useEffect(() => {
    if (mounted && isSuperAdmin) {
      loadData();
      loadQueueCount();

      const handleUpdate = () => {
        loadQueueCount();
      };
      window.addEventListener("tasks_updated", handleUpdate);
      window.addEventListener("task_queue_updated", handleUpdate);
      const interval = setInterval(loadQueueCount, 15000);
      return () => {
        window.removeEventListener("tasks_updated", handleUpdate);
        window.removeEventListener("task_queue_updated", handleUpdate);
        clearInterval(interval);
      };
    }
  }, [mounted, isSuperAdmin]);

  // Auto-open groups if on matching path
  useEffect(() => {
    superAdminNavLinks.forEach((item) => {
      if (item.type === "group" && pathname.startsWith(item.basePath)) {
        setOpenGroups((prev) => ({ ...prev, [item.label]: true }));
      }
    });
  }, [pathname]);

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const handleCreateTask = async (taskPayload: any) => {
    try {
      const { id, ...data } = taskPayload;
      await createTaskAction(data);
      toast.success("Task created successfully");
      setIsAddModalOpen(false);
      router.refresh();
    } catch (err: any) {
      console.error("Failed to create task:", err);
      toast.error(err.message || "Failed to create task. Please try again.");
    }
  };

  const handleCreateProject = async (projectPayload: any) => {
    try {
      const { id, ...data } = projectPayload;
      const cleanData = {
        ...data,
        description: data.description ?? undefined,
        defaultBillingRate: data.defaultBillingRate ?? undefined,
        fixedCost: data.fixedCost ?? undefined,
        budget: data.budget ?? undefined,
        estimatedCost: data.estimatedCost ?? undefined,
        billingType: data.billingType ?? undefined,
        startDate: data.startDate ?? undefined,
        endDate: data.endDate ?? undefined,
        invoiceFileName: data.invoiceFileName ?? undefined,
        duration: data.duration ?? undefined,
      };
      await createProjectAction(cleanData);
      toast.success("Project created successfully");
      setIsProjectModalOpen(false);
      loadData();
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create project");
    }
  };

  const handleCreateClient = async (clientPayload: any) => {
    try {
      const saved = await createClientAction(clientPayload);
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      toast.success("Client created successfully");
      setIsClientModalOpen(false);
      loadData();
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create client");
    }
  };

  const handleCreateEmployee = async (employeePayload: any) => {
    try {
      const created = await createEmployeeAction(employeePayload);
      if (created.error) {
        toast.error(created.error);
        return;
      }
      toast.success("Employee created successfully");
      setIsEmployeeModalOpen(false);
      loadData();
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create employee");
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    setSavingDept(true);
    try {
      const result = await createDepartmentAction({ name: deptName, description: deptDesc });
      if ("error" in result) throw new Error(result.error as string);
      toast.success("Department created successfully");
      setIsDepartmentModalOpen(false);
      setDeptName("");
      setDeptDesc("");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to create department");
    } finally {
      setSavingDept(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      if (logout) logout();
      await logoutAction();
      router.push("/?logout=true");
    } catch (err) {
      console.error("Logout error:", err);
      router.push("/?logout=true");
    }
  };

  const isActive = (href: string) => {
    if (href === "/superadmin") return pathname === "/superadmin";
    return pathname === href || pathname.startsWith(href + "/");
  };

  if (!mounted || isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mx-auto mb-2" />
          <h1 className="text-lg font-semibold mb-1">Loading profile...</h1>
          <p className="text-xs text-muted">Please wait while your workspace is loaded.</p>
        </div>
      </main>
    );
  }

  if (!currentSuperAdmin || !isSuperAdmin) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto mb-2" />
          <h1 className="text-lg font-semibold mb-1">Access Restricted</h1>
          <p className="text-xs text-muted">Please log in with a Super Administrator account to continue.</p>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400 cursor-pointer"
          >
            Go to login
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="h-screen bg-background text-foreground flex">
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-card/95 sticky top-0 h-screen overflow-y-auto">
        {/* Header with Inforica Logo & Profile */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="flex h-10.5 w-10.5 items-center justify-center rounded-xl bg-gradient-to-br from-[#fdc52d]/20 to-emerald-500/10 border border-[#fdc52d]/30 text-emerald-500 shadow-xs shadow-[#fdc52d]/15">
              <img src={inforicaLogo.src} alt="Logo" className="h-10 w-10 object-contain" />
            </div>
            <div>
              <div className="flex flex-col">
                <span className="text-[10px] text-[#fdc52d] px-1.5 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 w-fit mb-0.5 font-bold uppercase tracking-wider">
                  SUPER ADMIN
                </span>
                <p className="text-[12px] text-muted flex items-center gap-1">
                  {currentSuperAdmin.avatarUrl ? (
                    <img
                      src={currentSuperAdmin.avatarUrl}
                      alt="Avatar"
                      className="h-3.5 w-3.5 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-3.5 w-3.5 text-muted" />
                  )}
                  <span className="text-foreground text-[12px] font-medium truncate max-w-[110px]">
                    {currentSuperAdmin.name}
                  </span>
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </div>

        {/* Universal '+ New' Quick Action Button */}
        <div className="px-3 pt-2 pb-1" ref={newMenuRef}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
              className="flex items-center justify-center gap-1.5 w-full rounded-lg bg-emerald-500 py-1.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>

            {isNewMenuOpen && (
              <div className="absolute left-0 mt-2 z-50 w-full rounded-xl border border-border bg-card p-1.5 shadow-xl flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Task
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsProjectModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDepartmentModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Department
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsClientModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEmployeeModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Employee
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Items (Links & Groups) */}
        <nav className="flex-1 px-3 py-2 space-y-1 text-sm">
          {superAdminNavLinks.map((item) => {
            if (item.type === "link") {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => router.push(item.href)}
                  className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-2 font-medium transition cursor-pointer ${
                    active
                      ? "bg-emerald-500 text-white"
                      : "text-muted hover:bg-background/80 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.href === "/admin/queue" && queueCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-[#0078d4] text-white transition-colors">
                      {queueCount}
                    </span>
                  )}
                </button>
              );
            }

            // Group item
            const grp = item;
            const isGroupActive = pathname.startsWith(grp.basePath);
            const isOpen = openGroups[grp.label] ?? false;
            const Icon = grp.icon;

            return (
              <div key={grp.label}>
                <div
                  className={`flex items-center w-full rounded-lg transition ${
                    isGroupActive
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "text-muted hover:bg-background/80 hover:text-foreground"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => router.push(grp.basePath)}
                    className="flex-1 flex items-center gap-2 text-left pl-3 py-2 font-medium transition focus:outline-none cursor-pointer"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{grp.label}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleGroup(grp.label);
                    }}
                    className="h-8 w-8 flex items-center justify-center rounded-md mr-1 hover:bg-background transition focus:outline-none cursor-pointer"
                    title={isOpen ? "Collapse submenu" : "Expand submenu"}
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                    )}
                  </button>
                </div>

                {/* Sub-groups */}
                {isOpen && (
                  <div className="ml-3 mt-0.5 space-y-0.5">
                    {grp.children.map((sub) => {
                      const isSubOpen = openGroups[sub.label] ?? false;
                      return (
                        <div key={sub.label}>
                          <button
                            type="button"
                            onClick={() => toggleGroup(sub.label)}
                            className="flex items-center gap-2 w-full text-left rounded-lg px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground hover:bg-background/60 transition cursor-pointer"
                          >
                            <span className="flex-1">{sub.label}</span>
                            {isSubOpen ? (
                              <ChevronDown className="h-3 w-3 opacity-50" />
                            ) : (
                              <ChevronRight className="h-3 w-3 opacity-50" />
                            )}
                          </button>

                          {isSubOpen && (
                            <div className="ml-3 mt-0.5 space-y-0.5">
                              {sub.items.map((link) => {
                                const linkActive = pathname === link.href;
                                return (
                                  <button
                                    key={link.href}
                                    type="button"
                                    onClick={() => router.push(link.href)}
                                    className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-1 text-xs transition cursor-pointer ${
                                      linkActive
                                        ? "bg-emerald-500/15 text-emerald-600 font-semibold"
                                        : "text-muted hover:text-foreground hover:bg-background/40"
                                    }`}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-40 shrink-0" />
                                    <span>{link.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Bottom Logout */}
        <div className="px-4 py-2 border-t border-border">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-card cursor-pointer"
          >
            <LogOut className={`h-3.5 w-3.5 ${isLoggingOut ? "animate-spin" : ""}`} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Mobile Top Bar */}
        <header className="md:hidden h-14 flex items-center justify-between border-b border-border px-4 bg-card/95">
          <div className="flex items-center gap-2">
            <div className="flex h-10.5 w-10.5 items-center justify-center rounded-xl bg-gradient-to-br from-[#fdc52d]/20 to-emerald-500/10 border border-[#fdc52d]/30 text-emerald-500">
              <img src={inforicaLogo.src} alt="Logo" className="h-10 w-10 object-contain" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] text-[#fdc52d] px-1 rounded bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
                  SUPER ADMIN
                </span>
                <span className="text-[12px] text-muted flex items-center gap-1">
                  {currentSuperAdmin.avatarUrl ? (
                    <img
                      src={currentSuperAdmin.avatarUrl}
                      alt="Avatar"
                      className="h-3 w-3 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-3 w-3 text-muted" />
                  )}
                  <span className="text-foreground text-[12px] truncate max-w-[120px]">
                    {currentSuperAdmin.name}
                  </span>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:bg-card cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Nav */}
        <nav className="md:hidden flex gap-2 overflow-x-auto px-3 py-2 border-b border-border bg-card/95">
          {superAdminNavLinks.map((item) => {
            const href = item.type === "link" ? item.href : item.basePath;
            const active = isActive(href);
            const Icon = item.icon;
            return (
              <button
                key={href}
                type="button"
                onClick={() => router.push(href)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                  active ? "bg-emerald-500 text-white" : "bg-background text-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Scrollable View */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background">
          {children}
        </main>
      </div>

      {/* Creation Modals */}
      <TaskModal
        open={isAddModalOpen}
        mode="add"
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleCreateTask}
        nextId={0}
      />

      <ProjectModal
        open={isProjectModalOpen}
        mode="add"
        onClose={() => setIsProjectModalOpen(false)}
        onSave={handleCreateProject}
        nextId={0}
      />

      <ClientModal
        open={isClientModalOpen}
        mode="add"
        onClose={() => setIsClientModalOpen(false)}
        onSave={handleCreateClient}
        nextId={0}
      />

      <AddEmployeeModal
        open={isEmployeeModalOpen}
        mode="add"
        nextCode={String(employees.length + 1).padStart(3, "0")}
        onClose={() => setIsEmployeeModalOpen(false)}
        onSave={handleCreateEmployee}
      />

      {/* Department Modal */}
      {isDepartmentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-4 mb-4">
              <h2 className="text-base font-bold text-foreground">Add New Department</h2>
              <button
                onClick={() => setIsDepartmentModalOpen(false)}
                className="text-muted hover:text-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateDepartment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g. Engineering, Sales, Human Resources"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder="Brief description of the department's function..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsDepartmentModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-card-subtle cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDept}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {savingDept ? "Saving..." : "Create Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
