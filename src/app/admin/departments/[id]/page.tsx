"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    fetchDepartmentByIdAction,
    fetchEmployeesAction,
    updateDepartmentAction,
} from "@/app/actions";
import { Department, Employee } from "@/types";
import { getHighestRole } from "@/lib/roles";
import {
    ArrowLeft,
    Building2,
    Users,
    Mail,
    BadgeCheck,
    IdCard,
    Loader2,
    Pencil,
    X,
} from "lucide-react";
import { toast } from "react-hot-toast";

export default function DepartmentDetailsPage() {
    const { id } = useParams();
    const router = useRouter();
    const [department, setDepartment] = useState<Department | null>(null);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);
    
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [deptName, setDeptName] = useState("");
    const [deptDesc, setDeptDesc] = useState("");
    const [savingDept, setSavingDept] = useState(false);

    const loadData = async () => {
        try {
            const dept = await fetchDepartmentByIdAction(Number(id));
            if (dept) {
                setDepartment(dept);
                setDeptName(dept.name);
                setDeptDesc(dept.description || "");
                const allEmps = await fetchEmployeesAction();
                // Filter employees by this department
                const deptEmps = allEmps.filter(emp => emp.departmentId === Number(id));
                setEmployees(deptEmps);
            }
        } catch (err) {
            console.error("Failed to load department details:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setLoading(true);
        loadData();
    }, [id]);

    const handleSaveDepartment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!deptName.trim()) return;
        setSavingDept(true);
        try {
            const result = await updateDepartmentAction(Number(id), { name: deptName, description: deptDesc });
            if ("error" in result) throw new Error(result.error as string);
            toast.success("Department updated successfully");
            setIsEditModalOpen(false);
            loadData();
        } catch (err: any) {
            toast.error(err.message || "Failed to update department");
        } finally {
            setSavingDept(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
            </div>
        );
    }

    if (!department) {
        return (
            <div className="text-center py-20 bg-card border border-border rounded-2xl">
                <h2 className="text-xl font-bold mb-2">Department not found</h2>
                <button
                    onClick={() => router.push("/admin/departments")}
                    className="text-emerald-500 font-semibold hover:underline"
                >
                    Back to list
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Back Button & Header */}
            <div className="flex flex-col gap-4">
                <button
                    onClick={() => router.push("/admin/departments")}
                    className="inline-flex items-center gap-2 text-sm text-muted hover:text-emerald-500 transition-colors group"
                >
                    <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                    Back to Departments
                </button>

                <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 shadow-inner">
                        <Building2 className="h-8 w-8 text-emerald-500" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                            <span>{department.name}</span>
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(true)}
                                className="inline-flex items-center justify-center p-1 rounded-lg hover:bg-muted text-muted hover:text-foreground transition-colors cursor-pointer"
                                title="Edit Department"
                            >
                                <Pencil className="h-5 w-5" />
                            </button>
                        </h1>
                        <p className="text-muted text-sm max-w-2xl">{department.description || "No description provided for this department."}</p>
                    </div>
                </div>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-border bg-card p-4">
                    <div className="flex items-center gap-3">
                        <Users className="h-5 w-5 text-emerald-500" />
                        <div>
                            <p className="text-xs text-muted font-medium">Headcount</p>
                            <h3 className="text-xl font-bold">{employees.length}</h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* Employees Section */}
            <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                    <BadgeCheck className="h-5 w-5 text-emerald-500" />
                    <h2 className="text-lg font-bold text-foreground">Assigned Employees</h2>
                </div>

                {employees.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {employees.map((emp) => (
                            <div
                                key={emp.id}
                                className="group relative rounded-2xl border border-border bg-card p-4 hover:border-emerald-500/40 hover:shadow-lg transition-all cursor-pointer"
                                onClick={() => router.push(`/admin/employees/${emp.id}`)}
                            >
                                <div className="flex items-start gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-muted/50 flex items-center justify-center border border-border shrink-0 group-hover:bg-emerald-500/10 group-hover:border-emerald-500/20 transition-colors">
                                        {emp.avatarUrl ? (
                                            <img src={emp.avatarUrl} alt={emp.firstName} className="h-full w-full rounded-xl object-cover" />
                                        ) : (
                                            <IdCard className="h-5 w-5 text-muted group-hover:text-emerald-500" />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-bold text-sm truncate group-hover:text-emerald-500 transition-colors">
                                            {emp.firstName} {emp.lastName}
                                        </h3>
                                        <p className="text-[10px] font-semibold text-emerald-500 uppercase tracking-wider mb-1">
                                            {getHighestRole(emp.role)}
                                        </p>
                                        <div className="flex items-center gap-1.5 text-xs text-muted truncate">
                                            <Mail className="h-3 w-3" />
                                            {emp.email}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-border bg-muted/30 py-12 text-center text-muted">
                        <Users className="h-10 w-10 mx-auto mb-3 opacity-20" />
                        <p className="text-sm font-medium">No employees currently assigned to this department.</p>
                    </div>
                )}
            </div>

            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
                    <div className="relative w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl animate-in zoom-in duration-200">
                        <div className="flex items-center justify-between border-b border-border p-6">
                            <h2 className="text-xl font-bold">Edit Department</h2>
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(false)}
                                className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveDepartment} className="p-6 space-y-4">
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
