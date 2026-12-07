"use client";
import React, { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  ClipboardList,
  Clock,
  Settings,
  LogOut,
  User as UserIcon,
  Trash2,
  Plus,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useUser } from "@/components/UserProvider";
import { useTheme } from "next-themes";
import ProjectModal from "@/components/ProjectModal";
import CoordinatorModal from "@/components/CoordinatorModal";
import { createProjectAction, createEmployeeAction, fetchAdminEmployeesAction } from "@/app/actions";
import { toast } from "react-hot-toast";
import symbolLight from "../../../public/tnt logos/symbol light theme.png";
import symbolDark from "../../../public/tnt logos/symbol darktheme.png";
import horizontalLight from "../../../public/tnt logos/Horizontal Light theme.png";
import horizontalDark from "../../../public/tnt logos/horizontal dark theme.png";
import inforicaLogo from "../../../public/tnt logos/inforica.png";

const clientLinks = [
  { href: "/client", label: "Dashboard", icon: LayoutDashboard },
  // { href: "/client/coordinators", label: "Coordinators", icon: Users }, // COORDINATOR FEATURE COMMENTED OUT
  { href: "/client/projects", label: "Projects", icon: FolderKanban },
  { href: "/client/tasks", label: "Tasks", icon: ClipboardList },
  { href: "/client/timesheet", label: "Timesheet", icon: Clock },
  { href: "/client/trash", label: "Trash", icon: Trash2 },
  { href: "/client/settings", label: "Settings", icon: Settings },
];

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const { user: currentClient, isLoading, logout } = useUser();

  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const newMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAdminEmployeesAction().then((data) => {
      setEmployees(data || []);
    }).catch(err => console.error("Failed to load employees for coordinator code generation", err));
  }, []);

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
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create project");
    }
  };

  const handleCreateCoordinator = async (coordinatorPayload: any) => {
    try {
      const payload = {
        ...coordinatorPayload,
        role: "coordinator",
        clientId: currentClient?.clientId ? currentClient.clientId : null
      };
      const created = await createEmployeeAction(payload);
      if (created.error) {
        toast.error(created.error);
        return;
      }
      toast.success("Coordinator created successfully");
      setIsCoordinatorModalOpen(false);
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to create coordinator");
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem("admin_tasks_filters");
      localStorage.removeItem("employee_tasks_filters");
      localStorage.removeItem("coordinator_tasks_filters");
      localStorage.removeItem("client_tasks_filters");
    } catch (e) {
      console.error(e);
    }
    await logout();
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
            Please wait while your profile is loaded.
          </p>
        </div>
      </main>
    );
  }

  // Allow client role to access
  const roles = currentClient?.role ? currentClient.role.split(",") : [];
  if (!currentClient || (!roles.includes("client") && !roles.includes("admin"))) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 text-foreground">
        <div className="rounded-2xl border border-border bg-card px-6 py-5 text-center max-w-md">
          <h1 className="text-lg font-semibold mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-muted">
            Please log in with a client account to continue.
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
    if (href === "/client") return pathname === "/client";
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
              {/* <img src={currentHorizontal.src} alt="Logo" className="h-4 w-auto" /> */}
              <div className="flex flex-col">
                <span className="text-[10px] text-[#fdc52d] px-1.5 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 w-fit mb-0.5 font-bold uppercase tracking-wider">
                  Client Portal
                </span>
                <p className="text-[12px] text-muted flex items-center gap-1">
                  <UserIcon className="h-3.5 w-3.5 text-muted" />
                  <span className="text-foreground text-[12px]">{currentClient.name}</span>
                </p>
              </div>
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
                    setIsProjectModalOpen(true);
                    setIsNewMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Project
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

        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          {clientLinks.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => router.push(item.href)}
                className={`flex items-center gap-2 w-full text-left rounded-lg px-3 py-2 font-medium transition ${
                  active
                    ? "bg-emerald-500 text-white"
                    : "text-muted hover:bg-background/80 hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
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
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] text-emerald-500 px-1 rounded bg-emerald-500/10 font-bold uppercase tracking-wider">
                  Client
                </span>
                <span className="text-[12px] text-muted flex items-center gap-1">
                  <UserIcon className="h-3 w-3 text-muted" />
                  <span className="text-foreground text-[12px]">{currentClient.name}</span>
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
          {clientLinks.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => router.push(item.href)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                  active ? "bg-emerald-500 text-white" : "bg-background text-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background">
          {children}
        </main>
      </div>

      <ProjectModal
        open={isProjectModalOpen}
        mode="add"
        onClose={() => setIsProjectModalOpen(false)}
        onSave={handleCreateProject}
        nextId={0}
      />

      {/* COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
      <CoordinatorModal
        open={isCoordinatorModalOpen}
        mode="add"
        nextCode={"COORD" + String(employees.filter(e => e.role === "coordinator").length + 1).padStart(2, "0")}
        onClose={() => setIsCoordinatorModalOpen(false)}
        onSave={handleCreateCoordinator}
        clients={currentClient ? [currentClient] : []}
        showClientField={false}
      />
      */}
    </div>
  );
}
