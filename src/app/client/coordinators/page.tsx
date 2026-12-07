"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CoordinatorsPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/client");
  }, [router]);
  return null;
}

// ==========================================
// COORDINATOR FEATURE COMMENTED OUT - PRESERVED FOR FUTURE USE
// ==========================================
// "use client";
// 
// import React, { useEffect, useState } from "react";
// import { useUser } from "@/components/UserProvider";
// import {
//   fetchClientCoordinatorsAction,
//   createClientCoordinatorAction,
//   updateEmployeeProfileAction,
//   deleteEmployeeAction,
// } from "@/app/actions";
// import { Plus, Edit, Trash2, Mail, Phone, MapPin } from "lucide-react";
// import { toast } from "react-hot-toast";
// import CoordinatorModal from "@/components/CoordinatorModal";
// 
// export default function CoordinatorsPage() {
//   const { user } = useUser();
//   const [coordinators, setCoordinators] = useState<any[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
// 
//   const nextCode = "COORD" + String(coordinators.length + 1).padStart(2, "0");
// 
//   // Modal states
//   const [isModalOpen, setIsModalOpen] = useState(false);
//   const [modalMode, setModalMode] = useState<"add" | "edit">("add");
//   const [selectedCoordinator, setSelectedCoordinator] = useState<any>(null);
//   const [editingId, setEditingId] = useState<number | null>(null);
// 
//   const fetchCoordinators = async () => {
//     if (user?.clientId) {
//       setIsLoading(true);
//       try {
//         const data = await fetchClientCoordinatorsAction(user.clientId);
//         setCoordinators(data);
//       } catch (err) {
//         console.error("Failed to load coordinators:", err);
//         toast.error("Failed to load coordinators");
//       } finally {
//         setIsLoading(false);
//       }
//     }
//   };
// 
//   useEffect(() => {
//     fetchCoordinators();
//   }, [user]);
// 
//   const handleOpenAdd = () => {
//     setSelectedCoordinator(null);
//     setEditingId(null);
//     setModalMode("add");
//     setIsModalOpen(true);
//   };
// 
//   const handleOpenEdit = (coord: any) => {
//     setSelectedCoordinator(coord);
//     setEditingId(coord.id);
//     setModalMode("edit");
//     setIsModalOpen(true);
//   };
// 
//   const handleSave = async (data: any) => {
//     if (!user?.clientId) return;
// 
//     try {
//       const payload = {
//         ...data,
//         shift: (data.shift || "day") as any
//       };
//       if (modalMode === "add") {
//         await createClientCoordinatorAction(user.clientId, payload);
//         toast.success("Coordinator added successfully");
//       } else if (modalMode === "edit" && editingId !== null) {
//         await updateEmployeeProfileAction(editingId, payload);
//         toast.success("Coordinator updated successfully");
//       }
//       setIsModalOpen(false);
//       fetchCoordinators();
//     } catch (err: any) {
//       console.error("Failed to save coordinator:", err);
//       toast.error(err.message || "Failed to save coordinator");
//     }
//   };
// 
//   const handleDelete = async (id: number) => {
//     if (confirm("Are you sure you want to delete this coordinator?")) {
//       try {
//         await deleteEmployeeAction(id);
//         toast.success("Coordinator deleted successfully");
//         fetchCoordinators();
//       } catch (err: any) {
//         console.error("Failed to delete coordinator:", err);
//         toast.error(err.message || "Failed to delete coordinator");
//       }
//     }
//   };
// 
//   return (
//     <div className="space-y-6">
//       {/* Header */}
//       <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
//         <div>
//           <h1 className="text-2xl font-bold tracking-tight">Coordinators</h1>
//           <p className="text-sm text-muted">
//             Manage your coordinators who oversee and coordinate project efforts.
//           </p>
//         </div>
//         <button
//           onClick={handleOpenAdd}
//           className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400"
//         >
//           <Plus className="h-4 w-4" /> Add Coordinator
//         </button>
//       </div>
// 
//       {/* Coordinators Grid */}
//       {isLoading ? (
//         <div className="flex items-center justify-center min-h-[300px]">
//           <p className="text-muted text-sm">Loading coordinators...</p>
//         </div>
//       ) : coordinators.length === 0 ? (
//         <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center max-w-md mx-auto mt-8">
//           <p className="text-sm font-medium text-foreground mb-1">No coordinators yet</p>
//           <p className="text-xs text-muted mb-4">
//             Get started by adding a coordinator to assist in coordinating your projects.
//           </p>
//           <button
//             onClick={handleOpenAdd}
//             className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-emerald-500 hover:text-emerald-400"
//           >
//             Add your first coordinator
//           </button>
//         </div>
//       ) : (
//         <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
//           {coordinators.map((coord) => (
//             <div
//               key={coord.id}
//               className="relative overflow-hidden rounded-2xl border border-border bg-card/60 p-5 backdrop-blur-xl transition hover:border-emerald-500/30 flex flex-col justify-between"
//             >
//               <div className="space-y-3">
//                 <div className="flex items-start justify-between">
//                   <div>
//                     <h3 className="text-base font-semibold tracking-tight text-foreground">
//                       {coord.firstName} {coord.lastName}
//                     </h3>
//                     <p className="text-xs text-muted">{coord.code || "No Code"}</p>
//                   </div>
//                   <div className="flex gap-1.5">
//                     <button
//                       onClick={() => handleOpenEdit(coord)}
//                       className="p-1 rounded border border-border bg-background text-muted hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
//                       title="Edit"
//                     >
//                       <Edit className="h-3.5 w-3.5" />
//                     </button>
//                     <button
//                       onClick={() => handleDelete(coord.id)}
//                       className="p-1 rounded border border-border bg-background text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
//                       title="Delete"
//                     >
//                       <Trash2 className="h-3.5 w-3.5" />
//                     </button>
//                   </div>
//                 </div>
// 
//                 <div className="space-y-2 text-xs text-muted pt-2 border-t border-border">
//                   <div className="flex items-center gap-2">
//                     <Mail className="h-3.5 w-3.5" />
//                     <span className="truncate">{coord.email}</span>
//                   </div>
//                   {coord.phone && (
//                     <div className="flex items-center gap-2">
//                       <Phone className="h-3.5 w-3.5" />
//                       <span>{coord.phone}</span>
//                     </div>
//                   )}
//                   {coord.location && (
//                     <div className="flex items-center gap-2">
//                       <MapPin className="h-3.5 w-3.5" />
//                       <span>{coord.location}</span>
//                     </div>
//                   )}
//                 </div>
//               </div>
// 
//               {(coord.department || coord.shift) && (
//                 <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/60">
//                   {coord.department && (
//                     <span className="text-[10px] bg-background border border-border px-2 py-0.5 rounded text-muted font-medium">
//                       {coord.department}
//                     </span>
//                   )}
//                   {coord.shift && (
//                     <span className="text-[10px] bg-background border border-border px-2 py-0.5 rounded text-muted font-medium">
//                       {coord.shift}
//                     </span>
//                   )}
//                 </div>
//               )}
//             </div>
//           ))}
//         </div>
//       )}
// 
//       {/* CRUD Modal */}
//       <CoordinatorModal
//         open={isModalOpen}
//         mode={modalMode}
//         onClose={() => setIsModalOpen(false)}
//         onSave={handleSave}
//         nextCode={nextCode}
//         coordinator={selectedCoordinator}
//       />
//     </div>
//   );
// }
