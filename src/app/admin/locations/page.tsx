"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
    fetchLocationsAction,
    createLocationAction,
    updateLocationAction,
    deleteLocationAction,
    importLocationsAction
} from "@/app/actions";
import type { Location } from "@/types";
import {
    Plus,
    Search,
    MapPin,
    Users,
    Pencil,
    Trash2,
    Loader2,
    X,
    ChevronUp,
    ChevronDown,
    Upload
} from "lucide-react";
import { toast } from "react-hot-toast";
import ActionMenu from "@/components/ActionMenu";
import ImportModal from "@/components/ImportModal";

export default function LocationsPage() {
    const [locations, setLocations] = useState<Location[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [editingLoc, setEditingLoc] = useState<Location | null>(null);
    const [name, setName] = useState("");
    const [saving, setSaving] = useState(false);

    const [openMenuId, setOpenMenuId] = useState<number | null>(null);
    const actionButtonRefs = useRef<{ [key: number]: HTMLButtonElement | null }>({});

    // Sorting
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });

    const loadData = async () => {
        setLoading(true);
        const data = await fetchLocationsAction();
        setLocations(data);
        setLoading(false);
    };

    useEffect(() => {
        loadData();
    }, []);

    const filtered = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        let items = locations.filter((loc) => loc.name.toLowerCase().includes(term));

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
    }, [locations, searchTerm, sortConfig]);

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

    const handleOpenModal = (loc?: Location) => {
        if (loc) {
            setEditingLoc(loc);
            setName(loc.name);
        } else {
            setEditingLoc(null);
            setName("");
        }
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        setSaving(true);
        try {
            if (editingLoc) {
                const result = await updateLocationAction(editingLoc.id, { name });
                if ("error" in result) throw new Error(result.error as string);
                toast.success("Location updated successfully");
            } else {
                const result = await createLocationAction({ name });
                if ("error" in result) throw new Error(result.error as string);
                toast.success("Location created successfully");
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
        if (!confirm("Are you sure you want to delete this location? Employees with this location will be unlinked.")) return;

        try {
            const result = await deleteLocationAction(id);
            if ("error" in result) throw new Error(result.error as string);
            toast.success("Location removed");
            loadData();
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Locations</h1>
                    <p className="text-sm text-muted">Manage employee workplace locations (e.g. Remote, On Site, Hybrid).</p>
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
                        Add Location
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
                        <span>locations</span>
                    </div>

                    <div className="flex gap-2">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                            <input
                                type="text"
                                placeholder="Search locations..."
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
                                        Location <SortIcon column="name" />
                                    </div>
                                </th>
                                <th
                                    className="px-4 py-3 font-medium cursor-pointer hover:text-foreground transition-colors"
                                    onClick={() => handleSort("employeeCount")}
                                >
                                    <div className="flex items-center gap-1">
                                        Headcount <SortIcon column="employeeCount" />
                                    </div>
                                </th>
                                <th className="px-4 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-card">
                            {loading ? (
                                <tr>
                                    <td colSpan={3} className="px-4 py-12 text-center text-sm text-muted">
                                        <div className="flex items-center justify-center gap-2">
                                            <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
                                            Loading locations...
                                        </div>
                                    </td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                filtered.map((loc) => (
                                    <tr
                                        key={loc.id}
                                        className="hover:bg-background/60"
                                    >
                                        <td className="px-4 py-3 text-foreground font-semibold">
                                            <div className="flex items-center gap-2">
                                                <MapPin className="h-4 w-4 text-emerald-500" />
                                                <span>{loc.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted">
                                            <span className="font-semibold text-foreground">{loc.employeeCount || 0}</span> Employees
                                        </td>
                                        <td
                                            className="relative px-4 py-3 text-right"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <button
                                                ref={(el) => {
                                                    actionButtonRefs.current[loc.id] = el;
                                                }}
                                                onClick={() => setOpenMenuId(openMenuId === loc.id ? null : loc.id)}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-card cursor-pointer"
                                            >
                                                ⋮
                                            </button>

                                            <ActionMenu
                                                isOpen={openMenuId === loc.id}
                                                onClose={() => setOpenMenuId(null)}
                                                triggerRef={{ current: actionButtonRefs.current[loc.id] ?? null }}
                                            >
                                                <button
                                                    onClick={() => {
                                                        handleOpenModal(loc);
                                                        setOpenMenuId(null);
                                                    }}
                                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-foreground hover:bg-background/80 transition-colors"
                                                >
                                                    <Pencil className="h-3.5 w-3.5 text-muted" />
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        handleDelete(loc.id);
                                                        setOpenMenuId(null);
                                                    }}
                                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-500 hover:bg-red-500/10 transition-colors"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                    Delete
                                                </button>
                                            </ActionMenu>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-muted">
                                        No locations found.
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
                            <h2 className="text-xl font-bold">{editingLoc ? "Edit Location" : "Add Location"}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors cursor-pointer">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-sm font-semibold">Location Name</label>
                                <input
                                    required
                                    placeholder="e.g. Remote, On Site, Office..."
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 text-foreground"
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
                                    {editingLoc ? "Update" : "Save"} Location
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reusable Import Modal */}
            <ImportModal
                open={isImportModalOpen}
                title="Import Locations"
                entityName="Locations"
                description="Upload CSV or Excel (.xlsx/.xls) files. Supports raw Timelive locations reports directly."
                expectedColumns={["Location Id", "Location Name"]}
                sampleTemplateData={[
                    { "Location Id": 20400, "Location Name": "Default Location" },
                    { "Location Id": 20402, "Location Name": "Remote" },
                    { "Location Id": 20403, "Location Name": "Hybrid" },
                    { "Location Id": 20404, "Location Name": "On Site" }
                ]}
                onClose={() => setIsImportModalOpen(false)}
                onImport={importLocationsAction}
                onSuccess={loadData}
            />
        </div>
    );
}
