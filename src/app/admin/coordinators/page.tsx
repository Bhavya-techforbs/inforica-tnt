"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminCoordinators() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin");
  }, [router]);
  return null;
}

// ==========================================
// COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
// ==========================================
// "use client";
// 
// import { useEffect, useState, useMemo, useRef } from "react";
// import { useRouter } from "next/navigation";
// import { Employee } from "@/lib/employees";
// import {
//   fetchAdminEmployeesAction,
//   createEmployeeAction,
//   deleteEmployeeAction,
//   updateEmployeeProfileAction,
//   fetchClientsAction,
// } from "@/app/actions";
// import { ChevronUp, ChevronDown, Filter } from "lucide-react";
// import CoordinatorModal from "@/components/CoordinatorModal";
// import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
// import ActionMenu from "@/components/ActionMenu";
// import { toast } from "react-hot-toast";
// import { SkeletonTableBody } from "@/components/Skeleton";
// 
// function AvatarCircle({ name }: { name: string }) {
//   const initials = name
//     .split(" ")
//     .map((n) => n[0])
//     .join("")
//     .toUpperCase()
//     .slice(0, 2);
// 
//   return (
//     <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500 text-xs font-semibold text-white">
//       {initials}
//     </div>
//   );
// }
// 
// function StatusBadge({ status }: { status: Employee["status"] }) {
//   const isActive = status === "Active";
//   return (
//     <span
//       className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border ${isActive
//         ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/40"
//         : "bg-muted text-muted-foreground border-border"
//         }`}
//     >
//       {status}
//     </span>
//   );
// }
// 
// export default function AdminCoordinators() {
//   const router = useRouter();
// 
//   const [employees, setEmployees] = useState<Employee[]>([]);
//   const [clients, setClients] = useState<any[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
//   const [openMenuId, setOpenMenuId] = useState<number | null>(null);
//   const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});
// 
//   useEffect(() => {
//     Promise.all([fetchAdminEmployeesAction(), fetchClientsAction()])
//       .then(([empData, clientData]) => {
//         setEmployees(empData);
//         setClients(clientData);
//         setIsLoading(false);
//       })
//       .catch((err) => {
//         console.error("Failed to load coordinators page data:", err);
//         setIsLoading(false);
//       });
//   }, []);
// 
//   const [isModalOpen, setIsModalOpen] = useState(false);
//   const [modalMode, setModalMode] = useState<"add" | "edit">("add");
//   const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
// 
//   const [searchTerm, setSearchTerm] = useState("");
//   const [sortConfig, setSortConfig] = useState<{
//     key: keyof Employee | "name";
//     direction: "asc" | "desc";
//   }>({ key: "name", direction: "asc" });
// 
//   // Filter states
//   const [activeFilterStatuses, setActiveFilterStatuses] = useState<Set<string> | null>(null);
//   const [activeFilterDepartments, setActiveFilterDepartments] = useState<Set<string> | null>(null);
//   const [activeFilterLocations, setActiveFilterLocations] = useState<Set<string> | null>(null);
//   const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
//   const statusFilterRef = useRef<HTMLButtonElement>(null);
//   const deptFilterRef = useRef<HTMLButtonElement>(null);
//   const locFilterRef = useRef<HTMLButtonElement>(null);
// 
//   const handleRowClick = (id: number) => {
//     router.push(`/admin/employees/${id}`);
//   };
// 
//   const toggleMenu = (id: number) => {
//     setOpenMenuId((prev) => (prev === id ? null : id));
//   };
// 
//   const handleRemove = async (id: number) => {
//     try {
//       await deleteEmployeeAction(id);
//       setEmployees((prev) => prev.filter((e) => e.id !== id));
//       setOpenMenuId(null);
//       toast.success("Coordinator removed successfully");
//     } catch (err: any) {
//       console.error("Failed to delete coordinator:", err);
//       toast.error(err.message || "Failed to delete coordinator. Please try again.");
//     }
//   };
// 
//   const handleView = (emp: Employee) => {
//     router.push(`/admin/employees/${emp.id}`);
//     setOpenMenuId(null);
//   };
// 
//   const handleEdit = (emp: Employee) => {
//     setSelectedEmployee(emp);
//     setModalMode("edit");
//     setIsModalOpen(true);
//     setOpenMenuId(null);
//   };
// 
//   const handleAddCoordinatorClick = () => {
//     setSelectedEmployee(null);
//     setModalMode("add");
//     setIsModalOpen(true);
//   };
// 
//   const handleSaveCoordinator = async (empData: any) => {
//     try {
//       // Force coordinator role and convert clientId
//       const payload = {
//         ...empData,
//         role: "coordinator",
//         clientId: empData.clientId ? parseInt(empData.clientId, 10) : null
//       };
// 
//       if (modalMode === "add") {
//         let created: any = await createEmployeeAction(payload);
//         if (created.error) {
//           toast.error(created.error);
//           return;
//         }
// 
//         if (!created.emailSent) {
//           const errorDetail = created.emailErrorMsg ? `\nError: ${created.emailErrorMsg}` : "";
//           toast.success(`Coordinator created successfully, but the setup email failed to send!${errorDetail}\n\nSetup Link: ${created.setupLink}`, { duration: 15000 });
//         } else {
//           toast.success(`Coordinator created successfully! A setup password email has been sent to ${created.email}.\n\nSetup Link: ${created.setupLink}`, { duration: 10000 });
//         }
// 
//         const summary: Employee = {
//           id: created.id,
//           name: `${created.firstName || ""} ${created.lastName || ""}`.trim() || "New Coordinator",
//           firstName: created.firstName || "",
//           middleName: created.middleName || "",
//           lastName: created.lastName || "",
//           email: created.email || "",
//           department: created.department || "",
//           location: created.location || "",
//           code: created.code || "",
//           status: "Active",
//           role: "coordinator",
//           shift: created.shift || "",
//           clientId: created.clientId || null,
//           address: created.address || "",
//           city: created.city || "",
//           stateRegion: created.stateRegion || "",
//           country: created.country || "",
//           zip: created.zip || "",
//           phone: created.phone || "",
//           hireDate: created.hireDate || "",
//           workType: created.workType || "",
//           billingType: created.billingType || "",
//           employeeRate: created.employeeRate || "",
//           employeeCurrency: created.employeeCurrency || "",
//           billingRateType: created.billingRateType || "",
//           billingCurrency: created.billingCurrency || "",
//           billingStart: created.billingStart || "",
//         };
//         setEmployees((prev) => [...prev, summary]);
//       } else {
//         if (!selectedEmployee) return;
//         let updated: any = await updateEmployeeProfileAction(selectedEmployee.id, payload);
//         if (updated.error) {
//           toast.error(updated.error);
//           return;
//         }
//         const summary: Employee = {
//           id: updated.id,
//           name: `${updated.firstName} ${updated.lastName}`,
//           firstName: updated.firstName,
//           middleName: updated.middleName || undefined,
//           lastName: updated.lastName,
//           email: updated.email,
//           department: updated.department,
//           location: updated.location,
//           code: updated.code,
//           status: "Active",
//           role: "coordinator",
//           shift: updated.shift,
//           clientId: updated.clientId || null,
//           address: updated.address,
//           city: updated.city,
//           stateRegion: updated.stateRegion,
//           country: updated.country,
//           zip: updated.zip,
//           phone: updated.phone,
//           hireDate: updated.hireDate,
//           terminationDate: updated.terminationDate || undefined,
//           workType: updated.workType,
//           billingType: updated.billingType,
//           employeeRate: updated.employeeRate,
//           employeeCurrency: updated.employeeCurrency,
//           billingRateType: updated.billingRateType,
//           billingCurrency: updated.billingCurrency,
//           billingStart: updated.billingStart,
//           billingEnd: updated.billingEnd || undefined,
//         };
//         setEmployees((prev) =>
//           prev.map((e) => (e.id === summary.id ? summary : e))
//         );
//       }
//       setIsModalOpen(false);
//       setSelectedEmployee(null);
//       if (modalMode === "edit") {
//         toast.success("Coordinator updated successfully");
//       }
//     } catch (err: any) {
//       console.error("Failed to save coordinator:", err);
//       toast.error(err.message || "Failed to save coordinator. Please try again.");
//     }
//   };
// 
//   const handleSort = (key: keyof Employee | "name") => {
//     setSortConfig((prev) => ({
//       key,
//       direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
//     }));
//   };
// 
//   const SortIcon = ({ column }: { column: string }) => {
//     if (sortConfig.key !== column) return null;
//     return sortConfig.direction === "asc" ? (
//       <ChevronUp className="h-3 w-3" />
//     ) : (
//       <ChevronDown className="h-3 w-3" />
//     );
//   };
// 
//   const coordinatorCount = employees.filter((emp) => (emp.role || "").toLowerCase() === "coordinator").length;
//   const nextCode = "COORD" + String(coordinatorCount + 1).padStart(2, "0");
// 
//   // Dropdown options
//   const statusOptions = useMemo(() => [
//     { id: "Active", name: "Active" },
//     { id: "Inactive", name: "Inactive" },
//   ], []);
// 
//   const departmentOptions = useMemo(() => {
//     const depts = new Set(
//       employees
//         .filter((emp) => (emp.role || "").toLowerCase() === "coordinator")
//         .map((emp) => emp.department)
//         .filter(Boolean)
//     );
//     return Array.from(depts).sort().map((d) => ({ id: d as string, name: d as string }));
//   }, [employees]);
// 
//   const locationOptions = useMemo(() => {
//     const locs = new Set(
//       employees
//         .filter((emp) => (emp.role || "").toLowerCase() === "coordinator")
//         .map((emp) => emp.location)
//         .filter(Boolean)
//     );
//     return Array.from(locs).sort().map((l) => ({ id: l as string, name: l as string }));
//   }, [employees]);
// 
//   const coordinators = useMemo(() => {
//     const term = searchTerm.trim().toLowerCase();
// 
//     let items = employees.filter((emp) => {
//       // Show only coordinators
//       const roleStr = (emp.role || "").toLowerCase();
//       if (roleStr !== "coordinator") return false;
// 
//       const matchesSearch =
//         !term ||
//         emp.name.toLowerCase().includes(term) ||
//         emp.email.toLowerCase().includes(term) ||
//         (emp.department || "").toLowerCase().includes(term) ||
//         emp.code.toLowerCase().includes(term);
// 
//       const matchesStatus = !activeFilterStatuses || activeFilterStatuses.has(emp.status || "");
//       const matchesDept = !activeFilterDepartments || activeFilterDepartments.has(emp.department || "");
//       const matchesLoc = !activeFilterLocations || activeFilterLocations.has(emp.location || "");
// 
//       return matchesSearch && matchesStatus && matchesDept && matchesLoc;
//     });
// 
//     if (sortConfig.key) {
//       items.sort((a, b) => {
//         const aVal = String((a as any)[sortConfig.key] ?? "");
//         const bVal = String((b as any)[sortConfig.key] ?? "");
//         if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
//         if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
//         return 0;
//       });
//     }
// 
//     return items;
//   }, [employees, searchTerm, sortConfig, activeFilterStatuses, activeFilterDepartments, activeFilterLocations]);
// 
//   return (
//     <div className="space-y-4">
//       {/* Header */}
//       <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
//         <div>
//           <h1 className="text-2xl font-semibold tracking-tight">Coordinators</h1>
//           <p className="text-sm text-muted">
//             All registered coordinators overseeing projects.
//           </p>
//         </div>
// 
//         <button
//           onClick={handleAddCoordinatorClick}
//           className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
//         >
//           + Add Coordinator
//         </button>
//       </div>
// 
//       {/* Container */}
//       <div className="rounded-2xl border border-border bg-card overflow-hidden">
//         {/* Toolbar */}
//         <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
//           <div className="flex items-center gap-2 text-xs text-muted">
//             <span className="font-medium text-foreground">
//               {coordinators.length}
//             </span>
//             <span>coordinators</span>
//           </div>
// 
//           <div className="flex gap-2">
//             <input
//               type="text"
//               value={searchTerm}
//               onChange={(e) => setSearchTerm(e.target.value)}
//               placeholder="Search by name, email, code..."
//               className="w-full sm:w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
//             />
//           </div>
//         </div>
// 
//         {/* Table */}
//         <div className="overflow-x-auto">
//           <table className="min-w-full text-left text-xs sm:text-sm">
//             <thead className="bg-background/80 text-muted border-b border-border">
//               <tr>
//                 <th
//                   className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("name")}
//                 >
//                   <div className="flex items-center gap-1">
//                     Coordinator <SortIcon column="name" />
//                   </div>
//                 </th>
//                 <th
//                   className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("status")}
//                 >
//                   <div className="flex items-center gap-2">
//                     <div className="flex items-center gap-1">
//                       Status <SortIcon column="status" />
//                     </div>
//                     <button
//                       ref={statusFilterRef}
//                       onClick={(e) => {
//                         e.stopPropagation();
//                         setOpenFilterColumn(openFilterColumn === "status" ? null : "status");
//                       }}
//                       className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
//                         activeFilterStatuses !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
//                       }`}
//                     >
//                       <Filter className="h-3.5 w-3.5" />
//                     </button>
//                   </div>
//                 </th>
//                 <th
//                   className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("code")}
//                 >
//                   <div className="flex items-center gap-1">
//                     Code <SortIcon column="code" />
//                   </div>
//                 </th>
//                 <th
//                   className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("email")}
//                 >
//                   <div className="flex items-center gap-1">
//                     Email <SortIcon column="email" />
//                   </div>
//                 </th>
//                 <th
//                   className="px-4 py-3 font-medium hidden lg:table-cell cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("department")}
//                 >
//                   <div className="flex items-center gap-2">
//                     <div className="flex items-center gap-1">
//                       Department <SortIcon column="department" />
//                     </div>
//                     <button
//                       ref={deptFilterRef}
//                       onClick={(e) => {
//                         e.stopPropagation();
//                         setOpenFilterColumn(openFilterColumn === "department" ? null : "department");
//                       }}
//                       className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
//                         activeFilterDepartments !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
//                       }`}
//                     >
//                       <Filter className="h-3.5 w-3.5" />
//                     </button>
//                   </div>
//                 </th>
//                 <th
//                   className="px-4 py-3 font-medium hidden lg:table-cell cursor-pointer hover:text-foreground transition-colors"
//                   onClick={() => handleSort("location")}
//                 >
//                   <div className="flex items-center gap-2">
//                     <div className="flex items-center gap-1">
//                       Location <SortIcon column="location" />
//                     </div>
//                     <button
//                       ref={locFilterRef}
//                       onClick={(e) => {
//                         e.stopPropagation();
//                         setOpenFilterColumn(openFilterColumn === "location" ? null : "location");
//                       }}
//                       className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
//                         activeFilterLocations !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
//                       }`}
//                     >
//                       <Filter className="h-3.5 w-3.5" />
//                     </button>
//                   </div>
//                 </th>
//                 <th className="px-4 py-3 font-medium text-right">Actions</th>
//               </tr>
//             </thead>
//             <tbody className="divide-y divide-border bg-card">
//               {isLoading ? (
//                 <SkeletonTableBody cols={7} />
//               ) : coordinators.length === 0 ? (
//                 <tr>
//                   <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
//                     No coordinators found.
//                   </td>
//                 </tr>
//               ) : (
//                 coordinators.map((emp) => (
//                   <tr
//                     key={emp.id}
//                     className="hover:bg-background/60 cursor-pointer"
//                     onClick={() => handleRowClick(emp.id)}
//                   >
//                     <td className="px-4 py-3">
//                       <div className="flex items-center gap-3">
//                         <AvatarCircle name={emp.name} />
//                         <div className="space-y-0.5">
//                           <p className="text-sm font-medium text-foreground">
//                             {emp.name}
//                           </p>
//                           <p className="text-[11px] text-muted lg:hidden">
//                             {emp.department}
//                           </p>
//                         </div>
//                       </div>
//                     </td>
//                     <td className="px-4 py-3">
//                       {emp.setupToken ? (
//                         <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border bg-amber-500/10 text-amber-500 border-amber-500/40">
//                           Pending Setup
//                         </span>
//                       ) : (
//                         <StatusBadge status={emp.status} />
//                       )}
//                     </td>
//                     <td className="px-4 py-3 text-muted text-xs">
//                       {emp.code}
//                     </td>
//                     <td className="px-4 py-3 text-muted">
//                       <span className="font-mono text-[11px] sm:text-xs">
//                         {emp.email}
//                       </span>
//                     </td>
//                     <td className="px-4 py-3 hidden lg:table-cell text-muted">
//                       {emp.department}
//                     </td>
//                     <td className="px-4 py-3 hidden lg:table-cell text-muted">
//                       {emp.location}
//                     </td>
//                     <td
//                       className="relative px-4 py-3 text-right"
//                       onClick={(e) => e.stopPropagation()}
//                     >
//                       <button
//                         ref={(el) => {
//                           actionButtonRefs.current[emp.id] = el;
//                         }}
//                         onClick={() => toggleMenu(emp.id)}
//                         className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card"
//                       >
//                         ⋮
//                       </button>
// 
//                       <ActionMenu
//                         isOpen={openMenuId === emp.id}
//                         onClose={() => setOpenMenuId(null)}
//                         triggerRef={{ current: actionButtonRefs.current[emp.id] ?? null }}
//                       >
//                         <button
//                           onClick={() => handleView(emp)}
//                           className="block w-full px-3 py-2 text-left hover:bg-background/70"
//                         >
//                           View details
//                         </button>
//                         <button
//                           onClick={() => handleEdit(emp)}
//                           className="block w-full px-3 py-2 text-left hover:bg-background/70"
//                         >
//                           Edit coordinator
//                         </button>
//                         <button
//                           onClick={() => handleRemove(emp.id)}
//                           className="block w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
//                         >
//                           Remove
//                         </button>
//                       </ActionMenu>
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>
// 
//       <CoordinatorModal
//         open={isModalOpen}
//         mode={modalMode}
//         onClose={() => setIsModalOpen(false)}
//         onSave={handleSaveCoordinator}
//         nextCode={nextCode}
//         coordinator={selectedEmployee}
//         clients={clients}
//         showClientField={true}
//       />
// 
//       {/* Column Filter Dropdowns */}
//       <ColumnFilterDropdown
//         title="Filter by Status"
//         options={statusOptions}
//         activeSelection={activeFilterStatuses}
//         onApply={(sel) => setActiveFilterStatuses(sel as Set<string> | null)}
//         triggerRef={statusFilterRef}
//         isOpen={openFilterColumn === "status"}
//         onClose={() => setOpenFilterColumn(null)}
//       />
// 
//       <ColumnFilterDropdown
//         title="Filter by Department"
//         options={departmentOptions}
//         activeSelection={activeFilterDepartments}
//         onApply={(sel) => setActiveFilterDepartments(sel as Set<string> | null)}
//         triggerRef={deptFilterRef}
//         isOpen={openFilterColumn === "department"}
//         onClose={() => setOpenFilterColumn(null)}
//       />
// 
//       <ColumnFilterDropdown
//         title="Filter by Location"
//         options={locationOptions}
//         activeSelection={activeFilterLocations}
//         onApply={(sel) => setActiveFilterLocations(sel as Set<string> | null)}
//         triggerRef={locFilterRef}
//         isOpen={openFilterColumn === "location"}
//         onClose={() => setOpenFilterColumn(null)}
//       />
//     </div>
//   );
// }
