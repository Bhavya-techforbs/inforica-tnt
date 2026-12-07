"use client";
import React, { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { fetchEmployeeAction, fetchUsersAction, getCurrentUserAction, logoutAction, createTaskAction, fetchTaskQueueCountAction } from "@/app/actions";
import type { User, Project } from "@/types";
import {
  LayoutDashboard,
  Clock,
  FolderKanban,
  ListTodo,
  LogOut,
  User as UserIcon,
  Settings,
  Trash2,
  Inbox,
  Plus,
  FileBarChart2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import TaskModal from "@/components/TaskModal";
import { ThemeToggle } from "@/components/theme-toggle";
import { useUser } from "@/components/UserProvider";
import { useUnsavedChanges } from "@/components/UnsavedChangesProvider";
import { useTheme } from "next-themes";
import symbolLight from "../../../public/tnt logos/symbol light theme.png";
import symbolDark from "../../../public/tnt logos/symbol darktheme.png";
import horizontalLight from "../../../public/tnt logos/Horizontal Light theme.png";
import horizontalDark from "../../../public/tnt logos/horizontal dark theme.png";
import inforicaLogo from "../../../public/tnt logos/inforica.png";
import { getHighestRole } from "@/lib/roles";

const employeeLinks = [
  { href: "/employee", label: "Dashboard", icon: LayoutDashboard },
  { href: "/employee/tasks", label: "My Tasks", icon: ListTodo },
  { href: "/employee/queue", label: "Task Queue", icon: Inbox },
  { href: "/employee/projects", label: "My Projects", icon: FolderKanban },
  { href: "/employee/timesheet", label: "Timesheet", icon: Clock },
  { href: "/employee/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/employee/settings", label: "Settings", icon: Settings },
  { href: "/employee/trash", label: "Trash", icon: Trash2 },
];

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const { user: currentEmployee, isLoading, logout } = useUser();
  const { confirmNavigation } = useUnsavedChanges();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const newMenuRef = useRef<HTMLDivElement>(null);

  const loadQueueCount = async () => {
    try {
      if (currentEmployee?.id) {
        const count = await fetchTaskQueueCountAction(currentEmployee.id);
        setQueueCount(count);
      }
    } catch (e) {
      console.error("Failed to load employee queue count:", e);
    }
  };

  useEffect(() => {
    if (currentEmployee?.id) {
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
  }, [currentEmployee?.id]);

  useEffect(() => {
    if (currentEmployee?.id) {
      loadQueueCount();
    }
  }, [pathname, currentEmployee?.id]);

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

  useEffect(() => {
    if (currentEmployee) {
      import("@/app/actions").then(({ fetchProjectsAction }) => {
        fetchProjectsAction().then((p) => {
          setProjects(p as Project[]);
        });
      });
    }
  }, [currentEmployee]);

  const projectFilter = (p: Project) => {
    if (!currentEmployee) return false;
    return (
      p.teamMemberIds?.includes(currentEmployee.id) ||
      p.teamLeadId === currentEmployee.id ||
      p.managerId === currentEmployee.id ||
      p.coordinatorId === currentEmployee.id
    );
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
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const currentSymbol = inforicaLogo;
  const currentHorizontal = inforicaLogo;

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <h1 className="text-lg font-semibold mb-2">
            Loading your profile...
          </h1>
          <p className="text-sm text-muted">
            Please wait while your employee profile is loaded.
          </p>
        </div>
      </main>
    );
  }

  const roles = currentEmployee?.role ? currentEmployee.role.split(",") : [];
  const hasAccess = roles.includes("employee") || roles.includes("admin") || roles.includes("teamLead") || roles.includes("coordinator");
  if (!currentEmployee || !hasAccess) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <h1 className="text-lg font-semibold mb-2">
            Select an employee to continue
          </h1>
          <p className="text-sm text-muted">
            Please go back to the login screen and choose an employee profile.
          </p>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
          >
            Go to login
          </button>
        </div>
      </main>
    );
  }

  const isActive = (href: string) => {
    if (href === "/employee") return pathname === "/employee";
    return pathname.startsWith(href);
  };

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
              <span className="text-[10px] text-[#fdc52d] px-1.5 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 w-fit mb-0.5 font-bold uppercase tracking-wider inline-block">
                {getHighestRole(currentEmployee.role)}
              </span>
              {/* <img src={currentHorizontal.src} alt="Logo" className="h-4 w-auto" /> */}
              <p className="text-[12px] text-muted flex items-center gap-1">
                <UserIcon className="h-3.5 w-3.5 text-muted" />
                <span className="text-foreground text-[12px]">{currentEmployee.name}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </div>

        {/* Universal '+ New' Button */}
        <div className="px-3 pt-3 pb-1" ref={newMenuRef}>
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
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          {employeeLinks.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;



            return (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavigate(item.href)}
                className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-2 font-medium transition ${active
                  ? "bg-emerald-500 text-white"
                  : "text-muted hover:bg-background/80 hover:text-foreground"
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.href === "/employee/queue" && queueCount > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-[#0078d4] text-white transition-colors"
                  >
                    {queueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-border">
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
              <span className="text-[12px] text-muted flex items-center gap-1">
                <UserIcon className="h-3.5 w-3.5 text-muted" />
                <span className="text-foreground text-[12px]">
                  {currentEmployee.name}
                </span>
              </span>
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
          {employeeLinks.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavigate(item.href)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${active
                  ? "bg-emerald-500 text-white"
                  : "bg-background text-muted"
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.href === "/employee/queue" && queueCount > 0 && (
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
          {React.isValidElement(children)
            ? React.cloneElement(children as React.ReactElement<any>, {
              currentEmployeeId: currentEmployee.id,
            })
            : children}
        </main>
      </div>

      {currentEmployee && (
        <TaskModal
          open={isAddModalOpen}
          mode="add"
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleCreateTask}
          nextId={0}
          projectFilter={projectFilter}
          defaultAssigneeIds={[currentEmployee.id]}
        />
      )}
    </div>
  );
}
