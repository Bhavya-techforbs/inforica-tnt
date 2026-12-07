"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
    fetchDepartmentsAction,
    createDepartmentAction,
    updateDepartmentAction,
    deleteDepartmentAction,
    importDepartmentsAction
} from "@/app/actions";
import { Department } from "@/types";
import {
    Plus,
    Search,
    Building2,
    Users,
    Pencil,
    Trash2,
    Eye,
    Loader2,
    X,
    ChevronUp,
    ChevronDown,
    Filter,
    Upload
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import ColumnFilterDropdown from "@/components/ColumnFilterDropdown";
import ActionMenu from "@/components/ActionMenu";
import ImportModal from "@/components/ImportModal";

export default function DepartmentsPage() {
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [editingDept, setEditingDept] = useState<Department | null>(null);
    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);
    const router = useRouter();

    const [openMenuId, setOpenMenuId] = useState<number | null>(null);
    const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

    // Sorting & Filtering
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });
    const [activeFilterHeadcounts, setActiveFilterHeadcounts] = useState<Set<string> | null>(null);
    const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
    const headcountFilterRef = useRef<HTMLButtonElement>(null);

    const loadData = async () => {
        setLoading(true);
        const data = await fetchDepartmentsAction();
        setDepartments(data);
        setLoading(false);
    };

    useEffect(() => {
        loadData();
    }, []);

    const headcountOptions = [
        { id: "has_employees", name: "Has Employees" },
        { id: "no_employees", name: "No Employees" },
    ];

    const filtered = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        let items = departments.filter((d) => {
            const matchesSearch = d.name.toLowerCase().includes(term) || (d.description || "").toLowerCase().includes(term);
            
            let matchesHeadcount = true;
            if (activeFilterHeadcounts) {
                const count = d.employeeCount || 0;
                const hasEmployees = count > 0;
                const matchesHas = activeFilterHeadcounts.has("has_employees") && hasEmployees;
                const matchesNo = activeFilterHeadcounts.has("no_employees") && !hasEmployees;
                matchesHeadcount = matchesHas || matchesNo;
            }
            
            return matchesSearch && matchesHeadcount;
        });

        if (sortConfig.key) {
            items.sort((a, b) => {
                let aVal = (a as any)[sortConfig.key];
                let bVal = (b as any)[sortConfig.key];
                
                if (sortConfig.key === "employeeCount") {
                    aVal = aVal || 0;
                    bVal = bVal || 0;
                } else {
                    aVal = String(aVal || "").toLowerCase();
                    bVal = String(bVal || "").toLowerCase();
                }

                if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
                return 0;
            });
        }
        return items;
    }, [departments, searchTerm, sortConfig, activeFilterHeadcounts]);

    const handleSort = (key: string) => {
        setSortConfig((prev) => ({
            key,
            direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
        }));
    };

    const SortIcon = ({ column }: { column: string }) => {
        if (sortConfig.key !== column) return null;
        return sortConfig.direction === "asc" ? (
            <ChevronUp className="h-3 w-3" />
        ) : (
            <ChevronDown className="h-3 w-3" />
        );
    };

    const handleOpenModal = (dept?: Department) => {
        if (dept) {
            setEditingDept(dept);
            setName(dept.name);
            setCode(dept.code || "");
            setDescription(dept.description || "");
        } else {
            setEditingDept(null);
            setName("");
            setCode("");
            setDescription("");
        }
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        setSaving(true);
        try {
            if (editingDept) {
                const result = await updateDepartmentAction(editingDept.id, { name, code, description });
                if ("error" in result) throw new Error(result.error as string);
                toast.success("Department updated successfully");
            } else {
                const result = await createDepartmentAction({ name, code, description });
                if ("error" in result) throw new Error(result.error as string);
                toast.success("Department created successfully");
            }
            setIsModalOpen(false);
            loadData();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this department? Employees in this department will be unlinked.")) return;

        try {
            const result = await deleteDepartmentAction(id);
            if ("error" in result) throw new Error(result.error as string);
            toast.success("Department removed");
            loadData();
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    const handleRowClick = (id: number) => {
        router.push(`/admin/departments/${id}`);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Departments</h1>
                    <p className="text-sm text-muted">Manage your organization&apos;s structure and teams.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setIsImportModalOpen(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/50 transition-all active:scale-95 cursor-pointer shadow-sm"
                    >
                        <Upload className="h-4 w-4 text-emerald-500" />
                        Import
                    </button>
                    <button
                        onClick={() => handleOpenModal()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition-all active:scale-95 cursor-pointer"
                    >
                        <Plus className="h-4 w-4" />
                        Add Department
                    </button>
                </div>
            </div>

            {/* Container */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
                {/* Toolbar */}
                <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-xs text-muted">
                        <span className="font-medium text-foreground">
                            {filtered.length}
                        </span>
                        <span>departments</span>
                    </div>

                    <div className="flex gap-2">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                            <input
                                type="text"
                                placeholder="Search departments..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full rounded-xl border border-border bg-background pl-10 pr-4 py-1.5 text-xs outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 text-foreground"
                            />
                        </div>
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
                                        Department <SortIcon column="name" />
                                    </div>
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    Description
                                </th>
                                <th
                                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                                    onClick={() => handleSort("employeeCount")}
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1">
                                            Headcount <SortIcon column="employeeCount" />
                                        </div>
                                        <button
                                            ref={headcountFilterRef}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setOpenFilterColumn(openFilterColumn === "headcount" ? null : "headcount");
                                            }}
                                            className={`p-1 rounded hover:bg-background/80 transition-colors cursor-pointer ${
                                                activeFilterHeadcounts !== null ? "text-emerald-500" : "text-muted-foreground/55 hover:text-foreground"
                                            }`}
                                        >
                                            <Filter className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </th>
                                <th className="px-4 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-card">
                            {loading ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-12 text-center text-sm text-muted">
                                        <div className="flex items-center justify-center gap-2">
                                            <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
                                            Loading departments...
                                        </div>
                                    </td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                filtered.map((dept) => (
                                    <tr
                                        key={dept.id}
                                        className="hover:bg-background/60 cursor-pointer"
                                        onClick={() => handleRowClick(dept.id)}
                                    >
                                        <td className="px-4 py-3 text-foreground font-semibold">
                                            <div className="flex items-center gap-2">
                                                <span>{dept.name}</span>
                                                {dept.code && (
                                                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground border border-border">
                                                        {dept.code}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted max-w-xs truncate">
                                            {dept.description || "-"}
                                        </td>
                                        <td className="px-4 py-3 text-muted">
                                            <span className="font-semibold text-foreground">{dept.employeeCount || 0}</span> Employees
                                        </td>
                                        <td
                                            className="relative px-4 py-3 text-right"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <button
                                                ref={(el) => {
                                                    actionButtonRefs.current[dept.id] = el;
                                                }}
                                                onClick={() => setOpenMenuId(openMenuId === dept.id ? null : dept.id)}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card cursor-pointer"
                                            >
                                                ⋮
                                            </button>

                                            <ActionMenu
                                                isOpen={openMenuId === dept.id}
                                                onClose={() => setOpenMenuId(null)}
                                                triggerRef={{ current: actionButtonRefs.current[dept.id] ?? null }}
                                            >
                                                <button
                                                    onClick={() => {
                                                        router.push(`/admin/departments/${dept.id}`);
                                                        setOpenMenuId(null);
                                                    }}
                                                    className="block w-full px-3 py-2 text-left hover:bg-background/70"
                                                >
                                                    View details
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        handleOpenModal(dept);
                                                        setOpenMenuId(null);
                                                    }}
                                                    className="block w-full px-3 py-2 text-left hover:bg-background/70"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        handleDelete(dept.id);
                                                        setOpenMenuId(null);
                                                    }}
                                                    className="block w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10"
                                                >
                                                    Remove
                                                </button>
                                            </ActionMenu>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-muted">
                                        No departments found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
                    <div className="relative w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl animate-in zoom-in duration-200">
                        <div className="flex items-center justify-between border-b border-border p-6">
                            <h2 className="text-xl font-bold">{editingDept ? "Edit Department" : "Add Department"}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors cursor-pointer">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-sm font-semibold">Department Name</label>
                                <input
                                    required
                                    placeholder="e.g. Engineering, Marketing..."
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 text-foreground"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-sm font-semibold">Department Code (Optional)</label>
                                <input
                                    placeholder="e.g. 001, ENG, MGMT..."
                                    value={code}
                                    onChange={e => setCode(e.target.value)}
                                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 text-foreground"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-sm font-semibold">Description (Optional)</label>
                                <textarea
                                    rows={3}
                                    placeholder="Brief description of the department..."
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 resize-none text-foreground"
                                />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 rounded-xl border border-border bg-background py-2.5 text-sm font-semibold hover:bg-muted transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-[2] rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                                    {editingDept ? "Update" : "Save"} Department
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Column Filter Dropdowns */}
            <ColumnFilterDropdown
                title="Filter by Headcount"
                options={headcountOptions}
                activeSelection={activeFilterHeadcounts}
                onApply={(sel) => setActiveFilterHeadcounts(sel as Set<string> | null)}
                triggerRef={headcountFilterRef}
                isOpen={openFilterColumn === "headcount"}
                onClose={() => setOpenFilterColumn(null)}
            />

            {/* Reusable Import Modal */}
            <ImportModal
                open={isImportModalOpen}
                title="Import Departments"
                entityName="Departments"
                description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive department reports directly."
                expectedColumns={["Department Id", "Department Code", "Department Name"]}
                sampleTemplateData={[
                    { "Department Id": 25165, "Department Code": "Default", "Department Name": "Default Department", "Description": "Main Department" },
                    { "Department Id": 25166, "Department Code": "001", "Department Name": "Management", "Description": "Leadership & Admin" },
                    { "Department Id": 25167, "Department Code": "002", "Department Name": "Web Developement", "Description": "Web Team" }
                ]}
                onClose={() => setIsImportModalOpen(false)}
                onImport={importDepartmentsAction}
                onSuccess={loadData}
            />
        </div>
    );
}
