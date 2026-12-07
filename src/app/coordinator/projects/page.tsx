"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchProjectsAction, fetchUsersAction } from "@/app/actions";
import type { Project, User } from "@/types";
import { FolderKanban, ChevronUp, ChevronDown } from "lucide-react";
import { useUser } from "@/components/UserProvider";

export default function CoordinatorProjectsPage() {
  const { user } = useUser();

  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Sorting state
  const [sortConfig, setSortConfig] = useState<{
    key: "name" | "code" | "clientName" | "status";
    direction: "asc" | "desc";
  } | null>(null);

  useEffect(() => {
    Promise.all([fetchProjectsAction(), fetchUsersAction()])
      .then(([p, u]) => {
        setProjects(p);
        setUsers(u);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load projects data", err);
        setIsLoading(false);
      });
  }, []);

  // Filter projects where project.coordinatorId == user.id
  const coordinatedProjects = useMemo(() => {
    if (!user) return [];
    return projects.filter((p) => p.coordinatorId === user.id);
  }, [projects, user]);

  const sortedProjects = useMemo(() => {
    if (!sortConfig) return coordinatedProjects;

    return [...coordinatedProjects].sort((a, b) => {
      const aValue = a[sortConfig.key] || "";
      const bValue = b[sortConfig.key] || "";

      if (aValue < bValue) {
        return sortConfig.direction === "asc" ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === "asc" ? 1 : -1;
      }
      return 0;
    });
  }, [coordinatedProjects, sortConfig]);

  const handleSort = (key: "name" | "code" | "clientName" | "status") => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        if (prev.direction === "asc") {
          return { key, direction: "desc" };
        }
        return null;
      }
      return { key, direction: "asc" };
    });
  };

  const getSortIcon = (key: string) => {
    if (sortConfig?.key !== key) return null;
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="h-3 w-3" />
    ) : (
      <ChevronDown className="h-3 w-3" />
    );
  };

  if (isLoading) {
    return (
      <main className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted">Loading coordinated projects...</p>
      </main>
    );
  }

  return (
    <div className="space-y-4">
      {/* Title block */}
      <div className="flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <FolderKanban className="h-4 w-4" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Coordinated Projects</h1>
          <p className="text-sm text-muted">
            Projects assigned to you for coordination and tracking.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card/60 overflow-hidden shadow-sm backdrop-blur-sm">
        {/* Summary header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs text-muted">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">
              {coordinatedProjects.length}
            </span>
            <span>Projects Coordinated</span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs sm:text-sm">
            <thead className="bg-background/80 text-muted border-b border-border">
              <tr>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Project {getSortIcon("name")}
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("code")}
                >
                  <div className="flex items-center gap-1">
                    Code {getSortIcon("code")}
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("clientName")}
                >
                  <div className="flex items-center gap-1">
                    Company Name {getSortIcon("clientName")}
                  </div>
                </th>
                <th
                  className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-1">
                    Status {getSortIcon("status")}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card/30">
              {sortedProjects.map((project) => (
                <tr key={project.id} className="hover:bg-background/40 transition-colors">
                  <td className="px-4 py-3 text-foreground font-medium">
                    {project.name}
                  </td>
                  <td className="px-4 py-3 text-muted">{project.code}</td>
                  <td className="px-4 py-3 text-muted">{project.clientName}</td>
                  <td className="px-4 py-3 text-muted">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        project.status === "Active"
                          ? "bg-emerald-500/10 text-emerald-500"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {project.status}
                    </span>
                  </td>
                </tr>
              ))}

              {coordinatedProjects.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-muted">
                    No coordinated projects found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
