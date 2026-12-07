"use client";
import React, { useEffect, useState, useRef, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  Clock4,
  Users,
  Briefcase,
  FolderKanban,
  ClipboardList,
  LogOut,
  Settings,
  User as UserIcon,
  Clock,
  CheckSquare,
  Trash2,
  BarChart3,
  Inbox,
  ChevronDown,
  ChevronRight,
  Circle,
  Plus,
  X,
  Loader2,
  Building2,
  ArrowRight,
  MapPin,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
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
  fetchOrganizationSubscriptionAction,
  type OrganizationSubscriptionInfo,
} from "@/app/actions";
import { toast } from "react-hot-toast";
import SubscriptionPlansForm from "@/components/settings/SubscriptionPlansForm";
import TaskModal from "@/components/TaskModal";
import ProjectModal from "@/components/ProjectModal";
import ClientModal from "@/components/ClientModal";
import AddEmployeeModal from "@/components/AddEmployeeModal";
import CoordinatorModal from "@/components/CoordinatorModal";
import { useUser } from "@/components/UserProvider";
import { useUnsavedChanges } from "@/components/UnsavedChangesProvider";
import symbolLight from "../../../public/tnt logos/symbol light theme.png";
import symbolDark from "../../../public/tnt logos/symbol darktheme.png";
import horizontalLight from "../../../public/tnt logos/Horizontal Light theme.png";
import horizontalDark from "../../../public/tnt logos/horizontal dark theme.png";
import inforicaLogo from "../../../public/tnt logos/inforica.png";
import { getHighestRole } from "@/lib/roles";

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

const adminLinks: NavItem[] = [
  { type: "link", href: "/admin", label: "Dashboard", icon: LayoutDashboard },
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
  // { type: "link", href: "/admin/coordinators", label: "Coordinators", icon: Users }, // COORDINATOR FEATURE COMMENTED OUT
  { type: "link", href: "/admin/departments",  label: "Departments",  icon: Briefcase },
  { type: "link", href: "/admin/locations",    label: "Locations",    icon: MapPin },
  { type: "link", href: "/admin/reports",      label: "Reports",      icon: BarChart3 },
  { type: "link", href: "/admin/trash",        label: "Trash",        icon: Trash2 },
  { type: "link", href: "/admin/settings",        label: "Settings",        icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user: currentAdmin, isLoading, logout } = useUser();
  const { confirmNavigation } = useUnsavedChanges();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  // Modals state
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [isDepartmentModalOpen, setIsDepartmentModalOpen] = useState(false);

  // Data states
  const [employees, setEmployees] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [savingDept, setSavingDept] = useState(false);
  const [subscription, setSubscription] = useState<OrganizationSubscriptionInfo | null>(null);

  const newMenuRef = useRef<HTMLDivElement>(null);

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
        fetchClientsAction()
      ]);
      setEmployees(empData);
      setClients(clientData);
    } catch (e) {
      console.error("Failed to load layout datasets:", e);
    }
  };

  const loadSubscription = async () => {
    try {
      const res = await fetchOrganizationSubscriptionAction();
      if (res.success && res.subscription) {
        setSubscription(res.subscription);
      }
    } catch (e) {
      console.error("Failed to load subscription in layout:", e);
    }
  };

  useEffect(() => {
    if (mounted) {
      loadData();
      loadQueueCount();
      loadSubscription();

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
  }, [mounted]);

  useEffect(() => {
    if (mounted) {
      loadQueueCount();
    }
  }, [pathname, mounted]);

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

  const handleCreateCoordinator = async (coordinatorPayload: any) => {
    try {
      const payload = {
        ...coordinatorPayload,
        role: "coordinator",
        clientId: coordinatorPayload.clientId ? parseInt(coordinatorPayload.clientId, 10) : null
      };
      const created = await createEmployeeAction(payload);
      if (created.error) {
        toast.error(created.error);
        return;
      }
      toast.success("Coordinator created successfully");
      setIsCoordinatorModalOpen(false);
      loadData();
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create coordinator");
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

  const handleNavigate = (href: string) => {
    confirmNavigation(() => router.push(href));
  };

  const handleLogout = () => {
    confirmNavigation(async () => {
      try {
        localStorage.removeItem("admin_tasks_filters");
        localStorage.removeItem("employee_tasks_filters");
        localStorage.removeItem("coordinator_tasks_filters");
        localStorage.removeItem("client_tasks_filters");
      } catch (e) {
        console.error(e);
      }
      await logout();
    });
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const roles = useMemo(() => {
    return currentAdmin?.role ? currentAdmin.role.toLowerCase().split(",").map((r) => r.trim()) : [];
  }, [currentAdmin?.role]);

  const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
  const hasAccess = isSuperAdmin || roles.includes("admin") || roles.includes("teamlead") || roles.some((r) => r.includes("admin"));

  // Super Admin should operate in the dedicated /superadmin portal when visiting the base /admin dashboard
  useEffect(() => {
    if (!isLoading && isSuperAdmin && pathname === "/admin") {
      router.replace("/superadmin");
    }
  }, [isLoading, isSuperAdmin, pathname, router]);

  const effectiveNavLinks = useMemo(() => {
    if (!isSuperAdmin) return adminLinks;
    // For super admins, customize links to include the Super Admin dashboard and platform controls
    const superAdminAdditions: NavItem[] = [
      { type: "link", href: "/superadmin", label: "Super Admin Dashboard", icon: LayoutDashboard },
      { type: "link", href: "/superadmin/organizations", label: "Organizations", icon: Building2 },
      { type: "link", href: "/superadmin/users", label: "Platform Users", icon: Users },
    ];
    const remainingAdminLinks = adminLinks.filter(item => item.type === "link" ? item.href !== "/admin" : true);
    return [...superAdminAdditions, ...remainingAdminLinks];
  }, [isSuperAdmin]);

  // Auto-open Tasks group when on a sub-path
  useEffect(() => {
    effectiveNavLinks.forEach((item) => {
      if (item.type === "group" && pathname.startsWith(item.basePath)) {
        setOpenGroups((prev) => ({ ...prev, [item.label]: true }));
      }
    });
  }, [pathname, effectiveNavLinks]);

  const isDark = mounted && resolvedTheme === "dark";
  const currentSymbol = inforicaLogo;
  const currentHorizontal = inforicaLogo;

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const toggleGroup = (label: string) =>
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <h1 className="text-lg font-semibold mb-2">
            Loading admin profile...
          </h1>
          <p className="text-sm text-muted">
            Please wait while your profile is loaded.
          </p>
        </div>
      </main>
    );
  }

  if (!currentAdmin || !hasAccess) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <h1 className="text-lg font-semibold mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-muted">
            Please log in with an administrator or team lead account to continue.
          </p>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 font-medium"
          >
            Go to login
          </button>
        </div>
      </main>
    );
  }


  return (
    <div className="h-screen bg-background text-foreground flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-card/95 sticky top-0 h-screen overflow-y-auto">
        <div className="h-16 flex items-center justify-between px-6 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="flex h-10.5 w-10.5 items-center justify-center rounded-xl bg-gradient-to-br from-[#fdc52d]/20 to-emerald-500/10 border border-[#fdc52d]/30 text-emerald-500 shadow-xs shadow-[#fdc52d]/15">
              <img src={currentSymbol.src} alt="Inforica Logo" className="h-10 w-10 object-contain" />
            </div>
            <div>
              {/* <img src={currentHorizontal.src} alt="Logo" className="h-4 w-auto" /> */}
              <div className="flex flex-col">
                <span className="text-[10px] text-[#fdc52d] px-1.5 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 w-fit mb-0.5 font-bold uppercase tracking-wider">
                  {getHighestRole(currentAdmin.role)}
                </span>
                <p className="text-[12px] text-muted flex items-center gap-1">
                  {currentAdmin.avatarUrl ? (
                    <img
                      src={currentAdmin.avatarUrl}
                      alt="Avatar"
                      className="h-3.5 w-3.5 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-3.5 w-3.5 text-muted" />
                  )}
                  <span className="text-foreground text-[12px]">{currentAdmin.name}</span>
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </div>

        {/* Universal '+ New' Button */}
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
                {/* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
                <button
                  type="button"
                  onClick={() => {
                    setIsCoordinatorModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Coordinator
                </button>
                */}
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 text-sm">
          {effectiveNavLinks.map((item) => {
            if (item.type === "link") {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleNavigate(item.href)}
                  className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-2 font-medium transition ${
                    active
                      ? "bg-emerald-500 text-white"
                      : "text-muted hover:bg-background/80 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.href === "/admin/queue" && queueCount > 0 && (
                    <span
                      className="inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-[#0078d4] text-white transition-colors"
                    >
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
                {/* Group header */}
                <div
                  className={`flex items-center w-full rounded-lg transition ${
                    isGroupActive
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "text-muted hover:bg-background/80 hover:text-foreground"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleNavigate(grp.basePath)}
                    className="flex-1 flex items-center gap-2 text-left pl-3 py-2 font-medium transition focus:outline-none cursor-pointer"
                  >
                    <Icon className="h-4 w-4" />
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
                    {isOpen
                      ? <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                      : <ChevronRight className="h-3.5 w-3.5 opacity-60" />}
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
                            className="flex items-center gap-2 w-full text-left rounded-lg px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground hover:bg-background/60 transition"
                          >
                            <span className="flex-1">{sub.label}</span>
                            {isSubOpen
                              ? <ChevronDown className="h-3 w-3 opacity-50" />
                              : <ChevronRight className="h-3 w-3 opacity-50" />}
                          </button>

                          {isSubOpen && (
                            <div className="ml-3 mt-0.5 space-y-0.5">
                              {sub.items.map((link) => {
                                const linkActive = pathname === link.href;
                                return (
                                  <button
                                    key={link.href}
                                    type="button"
                                    onClick={() => handleNavigate(link.href)}
                                    className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-1.5 text-xs transition ${
                                      linkActive
                                        ? "bg-emerald-500 text-white font-semibold"
                                        : "text-muted hover:bg-background/80 hover:text-foreground"
                                    }`}
                                  >
                                    <Circle className="h-1.5 w-1.5 fill-current opacity-60" />
                                    {link.label}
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

        <div className="px-4 py-2 border-t border-border">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-card"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Right side */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden h-14 flex items-center justify-between border-b border-border px-4 bg-card/95">
          <div className="flex items-center gap-2">
            <div className="flex h-10.5 w-10.5 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
              <img src={currentSymbol.src} alt="Inforica Logo" className="h-10 w-10 object-contain" />
            </div>
            <div className="flex flex-col">
              {/* <img src={currentHorizontal.src} alt="Logo" className="h-4 w-auto" /> */}
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] text-emerald-500 px-1 rounded bg-emerald-500/10 font-bold uppercase tracking-wider">
                  {getHighestRole(currentAdmin.role)}
                </span>
                <span className="text-[12px] text-muted flex items-center gap-1">
                  {currentAdmin.avatarUrl ? (
                    <img
                      src={currentAdmin.avatarUrl}
                      alt="Avatar"
                      className="h-3 w-3 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-3 w-3 text-muted" />
                  )}
                  <span className="text-foreground text-[12px]">{currentAdmin.name}</span>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground hover:bg-card"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </header>

        {/* Mobile horizontal nav */}
        <nav className="md:hidden flex gap-2 overflow-x-auto px-3 py-2 border-b border-border bg-card/95">
          {effectiveNavLinks.map((item) => {
            if (item.type === "group") {
              const active = pathname.startsWith(item.basePath);
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavigate(item.basePath)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                    active ? "bg-emerald-500 text-white" : "bg-background text-muted"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            }
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavigate(item.href)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                  active ? "bg-emerald-500 text-white" : "bg-background text-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.href === "/admin/queue" && queueCount > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[18px] px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-[#0078d4] text-white transition-colors"
                  >
                    {queueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background">
          {subscription?.isTrial && !subscription.isExpired && (
            <div className="mb-4 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                <span>
                  <strong>14-Day Free Trial:</strong> {subscription.daysRemaining} {subscription.daysRemaining === 1 ? "day" : "days"} remaining. All features and team testing are active.
                </span>
              </div>
              <button
                type="button"
                onClick={() => router.push("/admin/settings?tab=subscription")}
                className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                <span>Choose a Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {subscription?.isExpired && !isSuperAdmin ? (
            <div className="max-w-4xl mx-auto py-4">
              <SubscriptionPlansForm
                isDeactivatedOverlay={true}
                onPlanSelected={() => {
                  loadSubscription();
                  router.refresh();
                }}
              />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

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

      {/* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
      <CoordinatorModal
        open={isCoordinatorModalOpen}
        mode="add"
        nextCode={"COORD" + String(employees.filter(e => e.role === "coordinator").length + 1).padStart(2, "0")}
        onClose={() => setIsCoordinatorModalOpen(false)}
        onSave={handleCreateCoordinator}
        clients={clients}
        showClientField={true}
      />
      */}

      {isDepartmentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="relative w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl animate-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-border p-6">
              <h2 className="text-xl font-bold">Add Department</h2>
              <button
                type="button"
                onClick={() => setIsDepartmentModalOpen(false)}
                className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Department Name</label>
                <input
                  type="text"
                  placeholder="e.g. Design, Development"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Description</label>
                <textarea
                  placeholder="Describe the department's focus..."
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500 min-h-[100px]"
                />
              </div>

              <button
                type="submit"
                disabled={savingDept}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition-all cursor-pointer disabled:opacity-50"
              >
                {savingDept ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Department"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
