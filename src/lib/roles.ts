export function getHighestRole(roleString?: string | null): string {
  if (!roleString) return "";
  const roles = roleString.split(",").map(r => r.trim().toLowerCase());
  if (roles.includes("super_admin") || roles.includes("superadmin")) return "super admin";
  if (roles.includes("admin")) return "admin";
  if (roles.includes("teamlead") || roles.includes("team lead")) return "team lead";
  // if (roles.includes("coordinator")) return "coordinator"; // COORDINATOR FEATURE COMMENTED OUT
  if (roles.includes("client")) return "client";
  if (roles.includes("employee")) return "employee";
  return roleString.split(",")[0]?.trim() || "";
}
